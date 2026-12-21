// Shared helpers for the HubSpot and Monday.com syncs.

// Messages we write ourselves; a provider's own error text is never stored or returned.
export class SyncError extends Error {}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// History author for changes HubSpot itself made (the sync writes them, not a person).
export const HUBSPOT_ACTOR = { email: "hubspot-sync", full_name: "HubSpot (changed in HubSpot)" };
export const text = (v) => (typeof v === "string" && v.trim()) || null;
export const normDomain = (v) => text(v)?.toLowerCase() ?? null;
export const normEmail = normDomain;

export async function listAll(entity) {
  const all = [];
  let cursor;
  do {
    const page = await entity.filter({}, { limit: 500, cursor });
    all.push(...page.items);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return all;
}

const chunks = (arr) => Array.from({ length: Math.ceil(arr.length / 500) }, (_, i) => arr.slice(i * 500, i * 500 + 500));
export const changed = (record, patch) => Object.entries(patch).some(([k, v]) => (record[k] ?? null) !== (v ?? null));

export async function writeAll(entity, creates, updates) {
  for (const c of chunks(creates)) await entity.bulkCreate(c);
  for (const u of chunks(updates)) await entity.bulkUpdate(u);
  return creates.length + updates.length;
}

// Upsert Accounts by domain. rows: [{ domain, patch, create }]. `stamp` is added only to records written;
// `markMissing(record)` returns a patch for existing Accounts not in rows (or null). Returns rows written.
export async function upsertAccounts(db, rows, { stamp = {}, markMissing }) {
  const existing = await listAll(db.Account);
  const byDomain = new Map();
  for (const r of existing) {
    const d = normDomain(r.domain);
    if (d && !byDomain.has(d)) byDomain.set(d, r);
  }
  const matched = new Set();
  const seen = new Set();
  const creates = [];
  const updates = [];
  for (const { domain, patch, create } of rows) {
    if (seen.has(domain)) continue;
    seen.add(domain);
    const record = byDomain.get(domain);
    if (!record) creates.push({ domain, ...create, ...patch, ...stamp });
    else {
      matched.add(record.id);
      if (changed(record, { domain, ...patch })) updates.push({ id: record.id, domain, ...patch, ...stamp });
    }
  }
  for (const r of existing) {
    const p = !matched.has(r.id) && markMissing(r);
    if (p) updates.push({ id: r.id, ...p });
  }
  return writeAll(db.Account, creates, updates);
}

// Runs one sync and records exactly one SyncRun. work(db, stats) fills stats.rows_read / rows_written.
export async function recordSyncRun(base44, source, work) {
  const db = base44.asServiceRole.entities;
  const started_at = new Date().toISOString();
  const stats = { rows_read: 0, rows_written: 0 };
  let error = null;
  try {
    await work(db, stats);
  } catch (err) {
    error = err instanceof SyncError ? err.message : "Unexpected error while saving records";
  }
  const partial = [stats.contacts_failed && "contacts", stats.activities_failed && "activities"].filter(Boolean);
  // What went wrong without failing the run: a read we couldn't complete, and activity deletions we couldn't check.
  const notes = [
    partial.length ? `Accounts synced; ${partial.join(" and ")} couldn't be read from HubSpot` : null,
    stats.activities_removal_error ? `HubSpot activity checks failed (${stats.activities_removal_error}); no activities were removed` : null,
  ].filter(Boolean);
  const run = await db.SyncRun.create({
    source,
    started_at,
    finished_at: new Date().toISOString(),
    status: error ? "failed" : "success",
    rows_read: stats.rows_read,
    rows_written: stats.rows_written,
    api_calls: stats.api_calls ?? null,
    activities_removed: stats.activities_removed ?? null,
    error: error ?? (notes.length ? notes.join(". ") : null),
  });
  return { ok: !error, run };
}