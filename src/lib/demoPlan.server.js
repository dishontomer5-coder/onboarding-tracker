import { listAll } from "@/lib/syncUtils.server";
import { ITEM_FIELDS, SUBITEM_FIELDS, mondaySnapshot } from "@/lib/demoMonday.server";
import { contactDiff, dealDiff, hubspotSnapshot, ownerDiff } from "@/lib/demoHubspot.server";

export const APP_TABLES = ["Activity", "AutomationRun", "Notification", "WebhookEvent"];

// What saveDemoBaseline stores: every board item and subitem, and for each HubSpot company that matches
// an Account, its deal and note ids.
export async function captureSnapshot(base44) {
  const db = base44.asServiceRole.entities;
  const accounts = (await listAll(db.Account)).filter((a) => a.in_hubspot && a.hubspot_record_id);
  const [monday, hubspot] = await Promise.all([
    mondaySnapshot(),
    hubspotSnapshot(base44, accounts.map((a) => ({ company_id: a.hubspot_record_id, name: a.account_name, deal_id: a.hubspot_deal_id }))),
  ]);
  return { monday, hubspot: { companies: hubspot.companies } };
}

export const snapshotCounts = (p) => ({
  items: p.monday.items.length,
  subitems: p.monday.subitems.length,
  companies: p.hubspot.companies.length,
  deals: p.hubspot.companies.filter((c) => c.deal_id).length,
  notes: p.hubspot.companies.reduce((n, c) => n + c.note_ids.length, 0),
  contacts: p.hubspot.companies.reduce((n, c) => n + (c.contacts?.length ?? 0), 0),
});

const show = (v) => (v == null || v === "" ? "empty" : `"${v}"`);
// Fields missing from an older baseline are left alone rather than cleared.
const diff = (base, live, fields) =>
  fields.filter((f) => f in base && (base[f] ?? null) !== (live[f] ?? null)).map((f) => ({ field: f, from: live[f] ?? null, to: base[f] ?? null }));

// Compares live upstream with the baseline. Changes nothing.
export async function buildPlan(base44, baseline) {
  const db = base44.asServiceRole.entities;
  const B = baseline.payload;
  const live = await mondaySnapshot();
  const hub = await hubspotSnapshot(base44, B.hubspot.companies);

  const bItems = new Map(B.monday.items.map((i) => [i.id, i]));
  const bSubs = new Map(B.monday.subitems.map((s) => [s.id, s]));
  const liveItemIds = new Set(live.items.map((i) => i.id));
  const liveSubIds = new Set(live.subitems.map((s) => s.id));

  const deleteItems = live.items.filter((i) => !bItems.has(i.id))
    .map((i) => ({ id: i.id, name: i.name, subitems: live.subitems.filter((s) => s.parent_id === i.id).length }));
  const gone = new Set(deleteItems.map((i) => i.id));
  const deleteSubitems = live.subitems.filter((s) => !bSubs.has(s.id) && !gone.has(s.parent_id)).map((s) => ({ id: s.id, name: s.name, parent_id: s.parent_id }));
  const restoreItems = live.items.filter((i) => bItems.has(i.id))
    .map((i) => ({ id: i.id, name: i.name, base: bItems.get(i.id), changes: diff(bItems.get(i.id), i, ITEM_FIELDS).map((c) => (c.field === "group_id" ? { field: "group", from: i.group, to: bItems.get(i.id).group, key: "group_id" } : c)) }))
    .filter((r) => r.changes.length);
  const restoreSubitems = live.subitems.filter((s) => bSubs.has(s.id))
    .map((s) => ({ id: s.id, name: s.name, base: bSubs.get(s.id), changes: diff(bSubs.get(s.id), s, SUBITEM_FIELDS) }))
    .filter((r) => r.changes.length);
  // Updates posted after the baseline on items that stay (deleted items take their updates with them).
  const itemName = new Map(live.items.map((i) => [i.id, i.name]));
  const deleteUpdates = (live.updates ?? [])
    .filter((u) => bItems.has(u.item_id) && u.created_at && new Date(u.created_at) > new Date(baseline.captured_at))
    .map((u) => ({ id: u.id, item_id: u.item_id, name: itemName.get(u.item_id) }));
  const missing = [
    ...B.monday.items.filter((i) => !liveItemIds.has(i.id)).map((i) => `Monday.com item "${i.name}" no longer exists and can't be restored`),
    ...B.monday.subitems.filter((s) => !liveSubIds.has(s.id) && liveItemIds.has(s.parent_id)).map((s) => `Monday.com subitem "${s.name}" no longer exists and can't be restored`),
  ];

  const liveCo = new Map(hub.companies.map((c) => [c.company_id, c]));
  const deleteNotes = [];
  const restoreDeals = [];
  const deleteContacts = [];
  const restoreContacts = [];
  const restoreOwners = [];
  for (const base of B.hubspot.companies) {
    const now = liveCo.get(base.company_id);
    if (!now) continue;
    const keep = new Set(base.note_ids);
    for (const n of now.note_ids) if (!keep.has(n)) deleteNotes.push({ id: n, company: base.name });
    // Contacts: only when the baseline recorded them (older baselines didn't).
    if (base.contacts) {
      const baseContacts = new Map(base.contacts.map((c) => [c.id, c]));
      for (const c of now.contacts ?? []) {
        const b = baseContacts.get(c.id);
        if (!b) deleteContacts.push({ id: c.id, company: base.name, name: c.name });
        else {
          const changes = contactDiff(b, c);
          if (changes.length) restoreContacts.push({ id: c.id, company: base.name, name: c.name, base: b, changes });
        }
      }
    }
    const ownerChanges = ownerDiff(base, now);
    if (ownerChanges.length) restoreOwners.push({ company_id: base.company_id, company: base.name, base, changes: ownerChanges });
    if (base.deal_id) {
      const changes = dealDiff(base, now);
      if (changes.length) restoreDeals.push({ deal_id: base.deal_id, company: base.name, base, changes });
    }
  }

  const since = { created_date: { $gt: baseline.captured_at } };
  const app = Object.fromEntries(await Promise.all(APP_TABLES.map(async (t) => [t, await db[t].count(since)])));
  // Accounts created after the baseline (New account): delete their HubSpot company and deal, and the app records.
  const baseCompanies = new Set(B.hubspot.companies.map((c) => String(c.company_id)));
  const allAccounts = await listAll(db.Account);
  const deleteAccounts = allAccounts
    .filter((a) => a.created_date && new Date(a.created_date) > new Date(baseline.captured_at) && !(a.hubspot_record_id && baseCompanies.has(String(a.hubspot_record_id))))
    .map((a) => ({ id: a.id, name: a.account_name, company_id: a.in_hubspot !== false ? a.hubspot_record_id ?? null : null, deal_id: a.hubspot_deal_id ?? null, monday_item_id: a.monday_item_id ?? null }));
  const clearRollouts = allAccounts.filter((a) => a.monday_item_id && gone.has(a.monday_item_id) && !deleteAccounts.some((d) => d.id === a.id)).map((a) => ({ id: a.id, name: a.account_name }));

  const upstreamDeletes = deleteItems.reduce((n, i) => n + 1 + i.subitems, 0) + deleteSubitems.length + deleteUpdates.length + deleteNotes.length + deleteContacts.length + deleteAccounts.reduce((n, a) => n + (a.company_id ? 1 : 0) + (a.deal_id ? 1 : 0), 0);
  const lines = [
    ...deleteItems.map((i) => `Monday.com: delete item "${i.name}" and its ${i.subitems} subitem(s)`),
    ...deleteSubitems.map((s) => `Monday.com: delete subitem "${s.name}"`),
    ...restoreItems.flatMap((r) => r.changes.map((c) => `Monday.com: "${r.name}" ${c.field} ${show(c.from)} → ${show(c.to)}`)),
    ...restoreSubitems.flatMap((r) => r.changes.map((c) => `Monday.com: task "${r.name}" ${c.field.replace("_", " ")} ${show(c.from)} → ${show(c.to)}`)),
    ...Object.entries(deleteUpdates.reduce((g, u) => ((g[u.name] ??= []).push(u), g), {})).map(([name, us]) => `Monday.com: delete ${us.length} update(s) posted on "${name}" after the baseline`),
    ...deleteNotes.map((n) => `HubSpot: delete note ${n.id} on ${n.company}`),
    ...restoreDeals.flatMap((d) => d.changes.map((c) => `HubSpot: ${d.company} ${c.field} ${show(c.from)} → ${show(c.to)}`)),
    ...restoreOwners.flatMap((r) => r.changes.map((c) => `HubSpot: ${r.company} ${c.field} ${show(c.from)} → ${show(c.to)}`)),
    ...deleteContacts.map((c) => `HubSpot: delete contact "${c.name}" added to ${c.company}`),
    ...restoreContacts.flatMap((r) => r.changes.map((c) => `HubSpot: contact "${r.name}" (${r.company}) ${c.field} ${show(c.from)} → ${show(c.to)}`)),
    ...deleteAccounts.map((a) => `HubSpot + app: delete account "${a.name}" created after the baseline${a.deal_id ? " and its deal" : ""}`),
    ...clearRollouts.map((a) => `App: clear the rollout link on ${a.name}`),
    ...APP_TABLES.filter((t) => app[t]).map((t) => `App: delete ${app[t]} ${t} row(s) created after the baseline`),
    "App: add one 'Demo reset' change log entry, then run both syncs and recompute attention",
    ...missing.map((m) => `Note: ${m}`),
  ];
  return { captured_at: baseline.captured_at, deleteItems, deleteSubitems, deleteUpdates, restoreItems, restoreSubitems, deleteNotes, restoreDeals, deleteContacts, restoreContacts, restoreOwners, deleteAccounts, app, clearRollouts, missing, upstreamDeletes, lines };
}