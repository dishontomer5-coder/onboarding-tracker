import { logChange } from "@/lib/actionCore.server";
import { SyncError, listAll, normDomain, normEmail, recordSyncRun, text, upsertAccounts } from "@/lib/syncUtils.server";
import { hubspotClient } from "@/lib/hubspot.server";
import { computeAttention, copyOwnersToAccountRows, copyOwnersToTasks } from "@/lib/sharedSteps.server";
import { onClosedWon } from "@/lib/closedWon.server";
import { fetchContactLinks, fetchContacts, upsertContacts } from "@/lib/hubspotContacts.server";
import { syncActivities } from "@/lib/hubspotActivities.server";

// hubspotSync: HubSpot companies (+ their deals) -> Account, matched by domain. Never touches Monday.com fields.
const BASE = "https://api.hubapi.com";
const MAX_RETRIES = 3;
const PROPERTY_LABELS = {
  csm_email: ["AM owner"],
  ae_email: ["AE owner"],
  se_email: ["SE owner"],
  territory: ["Territory", "CS team"],
  base44_workspace_id: ["Workspace ID"],
  customer_status: ["Account Status"],
};
export const DEAL_PROPS = ["dealname", "amount", "closedate", "dealstage", "dealtype", "hs_is_closed", "hs_is_closed_won", "hs_v2_date_entered_current_stage"];

export const OWNER_FIELDS = ["csm_email", "ae_email", "se_email"];

export const HUBSPOT_ACTOR = { email: "hubspot-sync", full_name: "HubSpot (changed in HubSpot)" };
const SYNC_LOGGED = [["deal_stage", "Deal stage"], ["deal_amount", "Deal amount"], ["deal_close_date", "Close date"], ["csm_email", "CSM"], ["ae_email", "AE"], ["se_email", "SE"]];

export async function resolveProperties(hubspot) {
  const { results } = await hubspot("/crm/v3/properties/companies");
  const byLabel = new Map(results.map((p) => [p.label?.trim().toLowerCase(), p.name]));
  const map = {};
  const missing = [];
  for (const [field, labels] of Object.entries(PROPERTY_LABELS)) {
    const name = labels.map((l) => byLabel.get(l.toLowerCase())).find(Boolean);
    if (name) map[field] = name;
    else missing.push(labels.map((l) => `"${l}"`).join(" or "));
  }
  if (missing.length) throw new SyncError(`Missing HubSpot company properties: ${missing.join(", ")}`);
  return map;
}

export const companyProps = (propMap) => ["name", "domain", ...Object.values(propMap)].join(",");

async function fetchCompanies(hubspot, propMap) {
  const properties = companyProps(propMap);
  const out = [];
  let after;
  do {
    const q = new URLSearchParams({ limit: "100", properties, associations: "deals" });
    if (after) q.set("after", after);
    const page = await hubspot(`/crm/v3/objects/companies?${q}`);
    out.push(...page.results);
    after = page.paging?.next?.after;
  } while (after);
  return out;
}

export async function fetchDeals(hubspot, ids) {
  const deals = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const body = { properties: DEAL_PROPS, inputs: ids.slice(i, i + 100).map((id) => ({ id })) };
    const { results } = await hubspot("/crm/v3/objects/deals/batch/read", { method: "POST", body });
    for (const d of results) deals.set(d.id, { ...d.properties, id: d.id });
  }
  return deals;
}

export async function fetchStageLabels(hubspot) {
  const { results } = await hubspot("/crm/v3/pipelines/deals");
  return new Map(results.flatMap((p) => p.stages.map((s) => [s.id, s.label])));
}

export const dealIdsOf = (c) => [...new Set((c.associations?.deals?.results ?? []).map((r) => r.id))];
const closeTime = (d, fallback) => (d.closedate ? Date.parse(d.closedate) : fallback);

// The open deal with the nearest close date; if none is open, the most recently closed one.
function pickDeal(deals) {
  const open = deals.filter((d) => d.hs_is_closed !== "true");
  if (open.length) return open.sort((a, b) => closeTime(a, 8.64e15) - closeTime(b, 8.64e15))[0];
  return deals.sort((a, b) => closeTime(b, -8.64e15) - closeTime(a, -8.64e15))[0] ?? null;
}

export function dealFields(deal, stages) {
  const amount = Number(deal?.amount);
  return {
    hubspot_deal_id: deal?.id ?? null,
    deal_name: text(deal?.dealname),
    deal_amount: deal?.amount && Number.isFinite(amount) ? amount : null,
    deal_close_date: deal?.closedate ? deal.closedate.slice(0, 10) : null,
    deal_stage: deal ? stages.get(deal.dealstage) ?? text(deal.dealstage) : null,
    deal_stage_entered_at: text(deal?.hs_v2_date_entered_current_stage),
    deal_type: text(deal?.dealtype),
    deal_is_closed: deal ? deal.hs_is_closed === "true" : null,
    deal_is_closed_won: deal ? deal.hs_is_closed_won === "true" : null,
  };
}

// One HubSpot company (and its picked deal) as an Account row for upsertAccounts; null without a domain.
export function companyRow(c, propMap, deals, stages) {
  const p = c.properties ?? {};
  const domain = normDomain(p.domain);
  if (!domain) return null;
  const deal = pickDeal(dealIdsOf(c).map((id) => deals.get(id)).filter(Boolean));
  const patch = {
    hubspot_record_id: c.id,
    account_name: text(p.name) ?? domain,
    customer_status: text(p[propMap.customer_status]),
    territory: text(p[propMap.territory]),
    csm_email: normEmail(p[propMap.csm_email]),
    ae_email: normEmail(p[propMap.ae_email]),
    se_email: normEmail(p[propMap.se_email]),
    base44_workspace_id: text(p[propMap.base44_workspace_id]),
    ...dealFields(deal, stages),
    in_hubspot: true,
  };
  return { domain, patch, create: { has_rollout: false } };
}

// Changes made in HubSpot itself (not through the app) go into the account's history.
// App-made changes already updated the account, so they show no difference here.
export async function logHubspotChanges(db, old, account) {
  for (const [field, label] of SYNC_LOGGED) {
    if ((old[field] ?? null) !== (account[field] ?? null)) {
      await logChange(db, HUBSPOT_ACTOR, { account, field: label, old_value: old[field] ?? "", new_value: account[field] ?? "", target: "hubspot" });
    }
  }
}

export async function runHubspotSync(base44) {
  return recordSyncRun(base44, "hubspot", async (db, stats) => {
    const client = await hubspotClient(base44);
    // Counts this run's HubSpot requests (saved on the SyncRun).
    stats.api_calls = 0;
    const hubspot = (path, opts) => {
      stats.api_calls++;
      return client(path, opts);
    };
    const propMap = await resolveProperties(hubspot);
    const companies = await fetchCompanies(hubspot, propMap);
    const [deals, stages] = await Promise.all([fetchDeals(hubspot, [...new Set(companies.flatMap(dealIdsOf))]), fetchStageLabels(hubspot)]);
    stats.rows_read = companies.length + deals.size;

    const rows = companies.map((c) => companyRow(c, propMap, deals, stages)).filter(Boolean);

    const before = await listAll(db.Account);
    const wonBefore = new Map(before.map((a) => [a.id, !!a.deal_is_closed_won]));
    stats.rows_written += await upsertAccounts(db, rows, {
      stamp: { hubspot_synced_at: new Date().toISOString() },
      markMissing: (r) => (r.in_hubspot !== false ? { in_hubspot: false } : null),
    });
    // Contacts are a separate read so a missing contacts scope can't stop the account sync; the panel says when they're missing.
    try {
      const links = await fetchContactLinks(hubspot, companies.map((c) => String(c.id)));
      const props = await fetchContacts(hubspot, [...new Set(links.map((l) => l.contact_id))]);
      stats.rows_read += props.size;
      stats.rows_written += await upsertContacts(db, links, props);
    } catch {
      stats.contacts_failed = true;
    }
    // Calls, meetings and notes on each company: a read-only copy, so a failure here never stops the account sync.
    try {
      stats.rows_written += await syncActivities(db, hubspot, stats);
    } catch {
      stats.activities_failed = true;
    }
    const prev = new Map(before.map((a) => [a.id, a]));
    for (const a of await listAll(db.Account)) {
      const old = prev.get(a.id);
      if (old && a.in_hubspot) await logHubspotChanges(db, old, a);
    }
    stats.rows_written += await copyOwnersToTasks(db);
    stats.rows_written += await copyOwnersToAccountRows(db);
    stats.rows_written += await computeAttention(db, base44);
    // R1: existing accounts whose deal became Closed Won in HubSpot since the last sync.
    for (const a of await listAll(db.Account)) {
      if (a.deal_is_closed_won && wonBefore.get(a.id) === false && !a.has_rollout) await onClosedWon(base44, a);
    }
  });
}