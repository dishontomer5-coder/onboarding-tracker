import { logChange } from "@/lib/actionCore.server";
import { HUBSPOT_ACTOR, SyncError, changed, listAll, text, writeAll } from "@/lib/syncUtils.server";

// HubSpot calls, meetings and notes linked to each company -> Activity rows with source "hubspot".
// A read-only copy matched by hubspot_id. App notes sent to HubSpot store their note id, so the sync links them
// to their own row instead of adding a second one. Plain bulk writes: no rule, automation or notification fires.
export const ACTIVITY_TYPES = {
  calls: { kind: "call", title: "hs_call_title", body: "hs_call_body" },
  meetings: { kind: "meeting", title: "hs_meeting_title", body: "hs_meeting_body" },
  notes: { kind: "note", body: "hs_note_body" },
  // Off until the HubSpot connection can read emails (crm.objects.emails.read or sales-email-read); then remove enabled: false.
  emails: { kind: "email", title: "hs_email_subject", body: "hs_email_text", direction: "hs_email_direction", enabled: false },
};
const ENABLED = Object.entries(ACTIVITY_TYPES).filter(([, t]) => t.enabled !== false);
const DIRECTION = { EMAIL: "Outgoing", INCOMING_EMAIL: "Incoming", FORWARDED_EMAIL: "Forwarded" };
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

// HubSpot stores bodies as HTML; the app keeps plain text.
export function toText(html) {
  const s = text(html)
    ?.replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e])
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s ? s.slice(0, 5000) : null;
}

// [[fromId, toId]] for every association, 100 inputs per request. Follows each input's paging,
// so a company with many activities is read in full.
async function fetchLinks(hubspot, from, to, ids) {
  const links = [];
  let inputs = ids.map((id) => ({ id }));
  while (inputs.length) {
    const next = [];
    for (let i = 0; i < inputs.length; i += 100) {
      const { results } = await hubspot(`/crm/v4/associations/${from}/${to}/batch/read`, { method: "POST", body: { inputs: inputs.slice(i, i + 100) } });
      for (const r of results ?? []) {
        const id = String(r.from?.id);
        for (const t of r.to ?? []) links.push([id, String(t.toObjectId)]);
        if (r.paging?.next?.after) next.push({ id, after: r.paging.next.after });
      }
    }
    inputs = next;
  }
  return links;
}

async function fetchObjects(hubspot, type, properties, ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { results } = await hubspot(`/crm/v3/objects/${type}/batch/read`, { method: "POST", body: { properties, inputs: ids.slice(i, i + 100).map((id) => ({ id })) } });
    out.push(...(results ?? []));
  }
  return out;
}

const owners = (a) => ({ csm_email: a.csm_email ?? null, ae_email: a.ae_email ?? null, se_email: a.se_email ?? null, territory: a.territory ?? null });
const iso = (v) => {
  const t = Date.parse(v ?? "");
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

// Per enabled type: company links (1 request per 100 companies), then a batch read and a contact-link read
// (1 request each per 100 activities). Returns [hubspot_id, patch] pairs.
async function readActivities(db, hubspot, stats) {
  const accounts = (await listAll(db.Account)).filter((a) => a.hubspot_record_id && a.in_hubspot);
  const byCompany = new Map(accounts.map((a) => [String(a.hubspot_record_id), a]));
  const contactName = new Map((await listAll(db.Contact)).map((c) => [String(c.hubspot_contact_id), [c.first_name, c.last_name].filter(Boolean).join(" ") || null]));
  const rows = [];
  stats.activities = {};
  for (const [type, t] of ENABLED) {
    const accountOf = new Map();
    for (const [companyId, id] of await fetchLinks(hubspot, "companies", type, [...byCompany.keys()])) {
      if (!accountOf.has(id)) accountOf.set(id, byCompany.get(companyId));
    }
    const ids = [...accountOf.keys()];
    stats.activities[type] = ids.length;
    if (!ids.length) continue;
    const properties = ["hs_timestamp", t.title, t.body, t.direction].filter(Boolean);
    const [objects, contactLinks] = await Promise.all([fetchObjects(hubspot, type, properties, ids), fetchLinks(hubspot, type, "contacts", ids)]);
    const contactOf = new Map();
    for (const [id, contactId] of contactLinks) if (!contactOf.has(id)) contactOf.set(id, contactId);
    stats.rows_read += objects.length;
    for (const o of objects) {
      const id = String(o.id);
      const p = o.properties ?? {};
      const account = accountOf.get(id);
      const contact = contactOf.get(id) ?? null;
      rows.push([id, {
        account_id: account.id,
        kind: t.kind,
        source: "hubspot",
        created_at: iso(p.hs_timestamp) ?? iso(p.hs_createdate),
        title: t.title ? text(p[t.title]) : null,
        body: toText(p[t.body]),
        email_direction: t.direction ? DIRECTION[p[t.direction]] ?? null : null,
        contact_hubspot_id: contact,
        contact_name: contact ? contactName.get(contact) ?? null : null,
        ...owners(account),
      }]);
    }
  }
  return rows;
}

// Account.last_activity_at = the newest call, meeting, email or note on the account (app or HubSpot).
async function setLastActivity(db) {
  const newest = new Map();
  for (const r of await listAll(db.Activity)) {
    if (r.kind === "system" || !r.account_id || !r.created_at) continue;
    if ((newest.get(r.account_id) ?? "") < r.created_at) newest.set(r.account_id, r.created_at);
  }
  const updates = (await listAll(db.Account)).flatMap((a) => {
    const patch = { last_activity_at: newest.get(a.id) ?? null };
    return changed(a, patch) ? [{ id: a.id, ...patch }] : [];
  });
  return writeAll(db.Account, [], updates);
}

// Activity kinds the sync checks in HubSpot, and the object type each one lives in. Email rows are never
// checked: the connection can't read HubSpot emails yet, so a refused read must not look like a deletion.
const CHECKED_KINDS = { call: "calls", meeting: "meetings", note: "notes" };
const KIND_LABEL = { call: "Call", meeting: "Meeting", note: "Note", email: "Email" };

// The account a removed activity belonged to; its own copied owners if the account is already gone.
const accountOf = (row, accounts) =>
  accounts.get(row.account_id) ?? {
    id: row.account_id ?? row.id,
    account_name: "",
    csm_email: row.csm_email ?? null,
    ae_email: row.ae_email ?? null,
    se_email: row.se_email ?? null,
    territory: row.territory ?? null,
  };

// Every local Activity with a HubSpot id (the sync's copies, and app notes and calls sent to HubSpot) is
// checked in HubSpot, 100 ids per request per type. A batch read returns the objects it found and names in
// its errors the ids it couldn't return (deleted or archived there). Only those named ids have their local
// copy removed, with a history row. Every check runs before anything is removed. If one fails, nothing is
// removed that run and the reason goes on the SyncRun. Nothing is ever deleted in HubSpot, and a row without
// a HubSpot id, or an id HubSpot didn't mention, is never touched.
async function removeDeletedActivities(db, hubspot, stats) {
  stats.activities_removed = 0;
  const rows = (await listAll(db.Activity)).filter((r) => r.hubspot_id && CHECKED_KINDS[r.kind]);
  if (!rows.length) return 0;
  const found = new Set();
  const reported = new Set();
  try {
    for (const [kind, type] of Object.entries(CHECKED_KINDS)) {
      const ids = [...new Set(rows.filter((r) => r.kind === kind).map((r) => String(r.hubspot_id)))];
      for (let i = 0; i < ids.length; i += 100) {
        const body = { inputs: ids.slice(i, i + 100).map((id) => ({ id })) };
        const { results, errors } = await hubspot(`/crm/v3/objects/${type}/batch/read`, { method: "POST", body });
        for (const o of results ?? []) found.add(`${kind}:${o.id}`);
        for (const e of errors ?? []) for (const id of e.context?.ids ?? []) reported.add(`${kind}:${id}`);
      }
    }
  } catch (error) {
    stats.activities_removal_error = error instanceof SyncError ? error.message : "Activity check failed";
    return 0;
  }
  const accounts = new Map((await listAll(db.Account)).map((a) => [a.id, a]));
  let removed = 0;
  for (const row of rows) {
    const key = `${row.kind}:${row.hubspot_id}`;
    if (found.has(key) || !reported.has(key)) continue;
    const account = accountOf(row, accounts);
    await logChange(db, HUBSPOT_ACTOR, {
      account,
      record: { id: account.id, account_name: account.account_name ?? "", monday_item_id: null },
      field: `${KIND_LABEL[row.kind]} removed`,
      old_value: row.title ?? row.body ?? "",
      new_value: "deleted in HubSpot",
      target: "hubspot",
    });
    await db.Activity.delete(row.id);
    removed++;
  }
  stats.activities_removed = removed;
  return removed;
}

export async function syncActivities(db, hubspot, stats) {
  const rows = await readActivities(db, hubspot, stats);
  const existing = await listAll(db.Activity);
  // A note logged in the app keeps its own row and text; the sync only adds the HubSpot contact to it.
  const appRows = new Map(existing.filter((r) => r.source !== "hubspot" && r.hubspot_id).map((r) => [String(r.hubspot_id), r]));
  const mirror = new Map();
  const extra = []; // a second copy of the same HubSpot id (two syncs at once), or a copy of an app row
  for (const r of existing.filter((r) => r.source === "hubspot")) {
    const id = String(r.hubspot_id);
    if (mirror.has(id) || appRows.has(id)) extra.push(r.id);
    else mirror.set(id, r);
  }
  const creates = [];
  const updates = [];
  const seen = new Set();
  for (const [id, patch] of rows) {
    if (seen.has(id)) continue;
    seen.add(id);
    const app = appRows.get(id);
    if (app) {
      const link = { contact_hubspot_id: patch.contact_hubspot_id, contact_name: patch.contact_name };
      if (changed(app, link)) updates.push({ id: app.id, ...link });
      continue;
    }
    const row = mirror.get(id);
    if (!row) creates.push({ hubspot_id: id, ...patch });
    else if (changed(row, patch)) updates.push({ id: row.id, ...patch });
  }
  const written = await writeAll(db.Activity, creates, updates);
  // A second copy of the same HubSpot id (two syncs at once) is a duplicate, not a deletion.
  for (const id of extra) await db.Activity.delete(id);
  // Removals follow HubSpot alone: a copy leaves the app when HubSpot reports its activity deleted or archived.
  const removed = await removeDeletedActivities(db, hubspot, stats);
  return written + extra.length + removed + (await setLastActivity(db));
}