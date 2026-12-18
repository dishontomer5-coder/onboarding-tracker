import { hubspotClient } from "@/lib/hubspot.server";
import { companyProps, companyRow, dealIdsOf, fetchDeals, fetchStageLabels, logHubspotChanges, resolveProperties } from "@/lib/hubspotSync.server";
import { computeAttention, copyOwnersToAccountRows, copyOwnersToTasks } from "@/lib/sharedSteps.server";
import { onClosedWon } from "@/lib/closedWon.server";
import { AutomationError, runRule } from "@/lib/automationCore.server";
import { ownerFields } from "@/lib/actionCore.server";
import { changed } from "@/lib/syncUtils.server";

// HubSpot live updates. The platform verifies HubSpot's signature and hands over one event at a time.
// The payload is never trusted: only its object id is used to re-read the company and its deals from HubSpot.
// New companies are left to the HubSpot sync, which stays the safety net for anything missed.

const KEY = "hubspot_live_update";

// A read that answers null when HubSpot has no such record (deleted).
const readOrNull = (hs, path) => hs(path).catch((e) => {
  if (e.status === 404) return null;
  throw e;
});

// The companies an event touches: the company itself, or the deal's companies plus any account showing that deal.
async function companyIdsFor(db, hs, object, objectId) {
  if (object === "company") return [objectId];
  const deal = await readOrNull(hs, `/crm/v3/objects/deals/${objectId}?associations=companies`);
  const linked = (deal?.associations?.companies?.results ?? []).map((r) => String(r.id));
  const showing = (await db.Account.filter({ hubspot_deal_id: objectId }, { limit: 10 })).items.map((a) => a.hubspot_record_id).filter(Boolean);
  return [...new Set([...linked, ...showing])];
}

async function refreshCompany(base44, db, hs, { propMap, stages }, companyId) {
  const q = new URLSearchParams({ properties: companyProps(propMap), associations: "deals" });
  const company = await readOrNull(hs, `/crm/v3/objects/companies/${companyId}?${q}`);
  if (!company) {
    // Deleted in HubSpot: like the sync, the account stays and is marked as no longer in HubSpot.
    const gone = (await db.Account.filter({ hubspot_record_id: companyId }, { limit: 1 })).items[0];
    if (!gone) return "no_match";
    if (gone.in_hubspot === false) return "no_change";
    const run = await runRule(db, { key: KEY, account: gone }, async () => {
      await db.Account.update(gone.id, { in_hubspot: false });
      return `${gone.account_name}: company removed in HubSpot`;
    });
    return run.status === "success" ? "processed" : run.status;
  }

  const row = companyRow(company, propMap, await fetchDeals(hs, dealIdsOf(company)), stages);
  const old = row && (await db.Account.filter({ domain: row.domain }, { limit: 1 })).items[0];
  if (!old) {
    await runRule(db, { key: KEY, owners: {} }, async () => "No matching account yet; the next sync will add it");
    return "no_match";
  }
  // App-made changes already updated the account, so they arrive here as no change.
  if (!changed(old, row.patch)) return "no_change";

  const account = { ...old, ...row.patch };
  const run = await runRule(db, { key: KEY, account }, async () => {
    await db.Account.update(old.id, { ...row.patch, hubspot_synced_at: new Date().toISOString() });
    await logHubspotChanges(db, old, account);
    if (changed(ownerFields(old), ownerFields(account))) {
      await copyOwnersToTasks(db);
      await copyOwnersToAccountRows(db);
    }
    await computeAttention(db, base44);
    return `${account.account_name} updated from HubSpot`;
  });
  if (run.status !== "success") return run.status;
  // R1: the deal just became Closed Won.
  if (account.deal_is_closed_won && !old.deal_is_closed_won && !account.has_rollout) await onClosedWon(base44, account);
  return "processed";
}

// Returns the WebhookEvent status.
export async function processHubspotEvent(base44, event) {
  const db = base44.asServiceRole.entities;
  const object = String(event?.subscriptionType ?? "").split(".")[0];
  const objectId = String(event?.objectId ?? "");
  if (!["company", "deal"].includes(object) || !/^\d+$/.test(objectId)) return "ignored";
  // A demo reset in progress (or just finished) causes these deliveries itself.
  if (await db.DemoBaseline.count({ reset_until: { $gt: new Date().toISOString() } })) return "ignored_own_change";

  const statuses = [];
  try {
    const hs = await hubspotClient(base44);
    const ids = await companyIdsFor(db, hs, object, objectId);
    if (!ids.length) return "ignored";
    const [propMap, stages] = await Promise.all([resolveProperties(hs), fetchStageLabels(hs)]);
    for (const id of ids) statuses.push(await refreshCompany(base44, db, hs, { propMap, stages }, id));
  } catch {
    await runRule(db, { key: KEY, owners: {} }, async () => { throw new AutomationError("Couldn't read the record from HubSpot"); });
    return "failed";
  }
  return ["failed", "processed", "skipped", "no_match"].find((s) => statuses.includes(s)) ?? "no_change";
}

// One event from the HubSpot Live Updates workflow: logged once, repeats skipped, then processed.
export async function handleHubspotEvent(base44, event) {
  if (!event || typeof event !== "object") return Response.json({ ok: false }, { status: 400 });
  // HubSpot's eventId alone isn't unique; a retry repeats all of these.
  const deliveryId = [event.subscriptionId, event.eventId, event.objectId, event.occurredAt].map((v) => String(v ?? "")).join("-").slice(0, 100);
  if (!event.eventId) return Response.json({ ok: true, status: "ignored" });

  const db = base44.asServiceRole.entities;
  if (await db.WebhookEvent.count({ provider: "hubspot", delivery_id: deliveryId })) return Response.json({ ok: true, duplicate: true });
  const record = await db.WebhookEvent.create({
    provider: "hubspot", delivery_id: deliveryId, event_type: String(event.subscriptionType ?? "unknown").slice(0, 60), status: "received", received_at: new Date().toISOString(),
  });
  const status = await processHubspotEvent(base44, event).catch(() => "failed");
  await db.WebhookEvent.update(record.id, { status });
  return Response.json({ ok: true, status });
}