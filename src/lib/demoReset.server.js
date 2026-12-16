import { listAll } from "@/lib/syncUtils.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { ROLLOUT_BOARD_ID, SUBITEM_BOARD_ID, deleteMondayItem, deleteMondayUpdate, restoreItem, restoreSubitem } from "@/lib/demoMonday.server";
import { deleteCompany, deleteContact, deleteDeal, deleteNote, restoreContact, restoreDeal, restoreOwners } from "@/lib/demoHubspot.server";
import { APP_TABLES, buildPlan, captureSnapshot, snapshotCounts } from "@/lib/demoPlan.server";
import { runMondaySync } from "@/lib/mondaySync.server";
import { runHubspotSync } from "@/lib/hubspotSync.server";
import { computeAttention } from "@/lib/sharedSteps.server";

const PREVIEW_TTL_MS = 10 * 60 * 1000;
const MAX_UPSTREAM_DELETES = 40;
const plusMin = (m) => new Date(Date.now() + m * 60000).toISOString();

export const latestBaseline = async (db) => (await db.DemoBaseline.filter({}, { sort: "-captured_at", limit: 1 })).items[0] ?? null;

export async function demoStatus(base44) {
  const b = await latestBaseline(base44.asServiceRole.entities);
  return b ? { captured_at: b.captured_at, captured_by: b.captured_by, last_preview_at: b.last_preview_at ?? null, last_reset_at: b.last_reset_at ?? null, counts: snapshotCounts(b.payload) } : null;
}

// Replaces the baseline with a fresh live snapshot (new one saved first, then older ones removed).
export async function saveBaseline(base44, user) {
  const db = base44.asServiceRole.entities;
  const payload = await captureSnapshot(base44);
  const old = await listAll(db.DemoBaseline);
  const record = await db.DemoBaseline.create({ captured_at: new Date().toISOString(), captured_by: user.email, payload });
  for (const o of old) await db.DemoBaseline.delete(o.id);
  return { captured_at: record.captured_at, counts: snapshotCounts(payload) };
}

const summary = (plan) => ({ lines: plan.lines, upstream_deletes: plan.upstreamDeletes, captured_at: plan.captured_at, app: plan.app });

export async function previewReset(base44) {
  const db = base44.asServiceRole.entities;
  const baseline = await latestBaseline(db);
  if (!baseline) return { error: "Save a baseline first." };
  const plan = await buildPlan(base44, baseline);
  await db.DemoBaseline.update(baseline.id, { last_preview_at: new Date().toISOString() });
  return { ...summary(plan), too_many: plan.upstreamDeletes > MAX_UPSTREAM_DELETES };
}

// Runs one upstream step; a failure is recorded with a generic message and the reset continues.
async function step(log, label, fn) {
  try {
    await fn();
    log.done.push(label);
  } catch {
    log.failed.push(label);
  }
}

export async function applyReset(base44, user) {
  const db = base44.asServiceRole.entities;
  const baseline = await latestBaseline(db);
  if (!baseline) return { error: "Save a baseline first." };
  if (!baseline.last_preview_at || Date.now() - Date.parse(baseline.last_preview_at) > PREVIEW_TTL_MS) return { error: "Run Preview reset first (within the last 10 minutes)." };
  const plan = await buildPlan(base44, baseline);
  if (plan.upstreamDeletes > MAX_UPSTREAM_DELETES) return { error: `The reset would delete ${plan.upstreamDeletes} objects on Monday.com and HubSpot (limit ${MAX_UPSTREAM_DELETES}). Nothing was changed.` };

  // Live-update deliveries caused by the reset are ignored while this window is open.
  await db.DemoBaseline.update(baseline.id, { reset_until: plusMin(15), last_preview_at: null });
  const log = { done: [], failed: [] };

  for (const i of plan.deleteItems) await step(log, `Deleted Monday.com item "${i.name}"`, () => deleteMondayItem(i.id, ROLLOUT_BOARD_ID));
  for (const s of plan.deleteSubitems) await step(log, `Deleted Monday.com subitem "${s.name}"`, () => deleteMondayItem(s.id, SUBITEM_BOARD_ID));
  for (const u of plan.deleteUpdates ?? []) await step(log, `Deleted a Monday.com update on "${u.name}"`, () => deleteMondayUpdate(u.id, u.item_id));
  for (const r of plan.restoreItems) await step(log, `Restored "${r.name}" on Monday.com`, () => restoreItem(r.id, r.base, r.changes.map((c) => c.key ?? c.field)));
  for (const r of plan.restoreSubitems) await step(log, `Restored task "${r.name}" on Monday.com`, () => restoreSubitem(r.id, r.base, r.changes.map((c) => c.field)));
  const newAccounts = plan.deleteAccounts ?? [];
  if (newAccounts.some((a) => a.company_id) || plan.deleteNotes.length || plan.restoreDeals.length || plan.deleteContacts.length || plan.restoreContacts.length || plan.restoreOwners.length) {
    let hs = null;
    await step(log, "Connected to HubSpot", async () => { hs = await hubspotWriter(base44); });
    if (hs) {
      for (const n of plan.deleteNotes) await step(log, `Deleted HubSpot note ${n.id} on ${n.company}`, () => deleteNote(hs, n.id));
      for (const d of plan.restoreDeals) await step(log, `Restored the ${d.company} deal on HubSpot`, () => restoreDeal(hs, d.base));
      for (const r of plan.restoreOwners) await step(log, `Restored the account team on ${r.company} in HubSpot`, () => restoreOwners(hs, r.company_id, r.base, r.changes.map((c) => c.key)));
      for (const c of plan.deleteContacts) await step(log, `Deleted HubSpot contact "${c.name}" on ${c.company}`, () => deleteContact(hs, c.id));
      for (const r of plan.restoreContacts) await step(log, `Restored contact "${r.name}" on HubSpot`, () => restoreContact(hs, r.base, r.changes.map((c) => c.key)));
      for (const a of newAccounts) {
        if (a.deal_id) await step(log, `Deleted the HubSpot deal of "${a.name}"`, () => deleteDeal(hs, a.deal_id));
        if (a.company_id) await step(log, `Deleted HubSpot company "${a.name}"`, () => deleteCompany(hs, a.company_id));
      }
    }
  }

  // App: only after the upstream steps.
  const since = { created_date: { $gt: baseline.captured_at } };
  const deleted = {};
  for (const t of APP_TABLES) {
    deleted[t] = await db[t].count(since);
    for (let i = 0; i < 20 && (await db[t].count(since)); i++) await db[t].deleteMany(since);
  }
  for (const a of newAccounts) {
    if (a.monday_item_id) for (const t of (await db.OnboardingTask.filter({ account_monday_item_id: a.monday_item_id }, { limit: 500 })).items) await db.OnboardingTask.delete(t.id);
    for (const c of (await db.Contact.filter({ account_id: a.id }, { limit: 500 })).items) await db.Contact.delete(c.id);
    await db.Account.delete(a.id);
  }
  for (const a of plan.clearRollouts) await db.Account.update(a.id, { monday_item_id: null, monday_group_id: null, monday_group: null, rollout_status: null, rollout_claimed_at: null });

  const counts = `Monday items ${plan.deleteItems.length}, subitems ${plan.deleteSubitems.length}, updates ${(plan.deleteUpdates ?? []).length}, restored items ${plan.restoreItems.length}, restored tasks ${plan.restoreSubitems.length}; HubSpot notes ${plan.deleteNotes.length}, deals ${plan.restoreDeals.length}, contacts ${plan.deleteContacts.length + plan.restoreContacts.length}, new accounts ${newAccounts.length}; app rows ${Object.values(deleted).reduce((a, b) => a + b, 0)}; failed ${log.failed.length}`;
  await db.ChangeLog.create({
    record_type: "System", record_id: baseline.id, record_name: "Demo reset", field: "Demo reset", old_value: `Baseline ${baseline.captured_at}`, new_value: counts,
    target_system: "both", changed_by_email: user.email, changed_by_name: user.full_name ?? "", changed_at: new Date().toISOString(),
  });

  const monday = await runMondaySync(base44);
  const hubspot = await runHubspotSync(base44);
  // Rules record the reset values without firing, so a reset never triggers them.
  await computeAttention(db, base44, { seedRules: true });
  await db.DemoBaseline.update(baseline.id, { reset_until: plusMin(3), last_reset_at: new Date().toISOString() });
  return { done: log.done, failed: log.failed, app_deleted: deleted, syncs: { monday: monday.ok ? "success" : "failed", hubspot: hubspot.ok ? "success" : "failed" } };
}