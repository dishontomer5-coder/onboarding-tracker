import { changed, listAll, recordSyncRun, text, writeAll } from "@/lib/syncUtils.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { fetchErpRows } from "@/lib/supabaseErp.server";
import { fail } from "@/lib/actionCore.server";

// ERP sync (read only): Supabase erp_accounts -> ErpAccount (one per customer number) -> ERP fields on the matched Account.
// A row matches an account it was linked to by hand, otherwise the account with the same domain.

export const erpDomain = (v) => text(v)?.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") || null;
const num = (v) => (v == null || v === "" ? null : Number(v));
const day = (v) => text(v)?.slice(0, 10) ?? null;

const ERP_EMPTY = {
  erp_customer_number: null, erp_credit_limit: null, erp_open_balance: null, erp_overdue_amount: null,
  erp_oldest_overdue_due_date: null, erp_credit_hold: null, erp_last_payment_date: null,
};

const erpValues = (e) => ({
  erp_customer_number: e.customer_number,
  erp_credit_limit: e.credit_limit ?? null,
  erp_open_balance: e.open_balance ?? null,
  erp_overdue_amount: e.overdue_amount ?? null,
  erp_oldest_overdue_due_date: e.oldest_overdue_due_date ?? null,
  erp_credit_hold: e.credit_hold ?? null,
  erp_last_payment_date: e.last_payment_date ?? null,
});

// Upsert fetched rows by customer number. Match fields are left to applyErp.
async function saveErpRows(db, existing, rows) {
  const byNum = new Map(existing.map((r) => [r.customer_number, r]));
  const latest = new Map();
  for (const r of rows) if (text(r.customer_number)) latest.set(text(r.customer_number), r);
  const creates = [];
  const updates = [];
  for (const [customer_number, r] of latest) {
    const patch = {
      company_name: text(r.company_name), domain: erpDomain(r.domain),
      credit_limit: num(r.credit_limit), open_balance: num(r.open_balance), overdue_amount: num(r.overdue_amount),
      oldest_overdue_due_date: day(r.oldest_overdue_due_date), credit_hold: r.credit_hold == null ? null : r.credit_hold === true,
      last_payment_date: day(r.last_payment_date), erp_updated_at: text(r.updated_at),
    };
    const rec = byNum.get(customer_number);
    if (!rec) creates.push({ customer_number, ...patch, match_type: "none", needs_matching: true });
    else if (changed(rec, patch)) updates.push({ id: rec.id, ...patch });
  }
  return writeAll(db.ErpAccount, creates, updates);
}

// Matches every ErpAccount to an account and copies its values there (local only, no Supabase call).
// Manual links win over domain matches; an account gets at most one ERP row. Accounts with no row are cleared.
export async function applyErp(db, base44, syncedAt) {
  const [accounts, erpRows] = await Promise.all([listAll(db.Account), listAll(db.ErpAccount)]);
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const byDomain = new Map();
  for (const a of accounts) {
    const d = erpDomain(a.domain);
    if (d && !byDomain.has(d)) byDomain.set(d, a);
  }
  const claimed = new Map();
  const erpUpdates = [];
  const ordered = [...erpRows].sort((x, y) => Number(!!y.linked_account_id) - Number(!!x.linked_account_id));
  for (const e of ordered) {
    let account = e.linked_account_id ? byId.get(e.linked_account_id) : null;
    let match_type = account ? "manual" : "domain";
    if (!account && e.domain) account = byDomain.get(e.domain);
    if (!account || claimed.has(account.id)) [account, match_type] = [null, "none"];
    if (account) claimed.set(account.id, e);
    const patch = { matched_account_id: account?.id ?? null, match_type, needs_matching: !account };
    if (changed(e, patch)) erpUpdates.push({ id: e.id, ...patch });
  }
  let valuesChanged = false;
  const accountUpdates = accounts.flatMap((a) => {
    const e = claimed.get(a.id);
    const values = e ? erpValues(e) : ERP_EMPTY;
    if (changed(a, values)) valuesChanged = true;
    const patch = { ...values, erp_synced_at: e ? syncedAt ?? a.erp_synced_at ?? null : null };
    return changed(a, patch) ? [{ id: a.id, ...patch }] : [];
  });
  let written = await writeAll(db.ErpAccount, [], erpUpdates);
  written += await writeAll(db.Account, [], accountUpdates);
  // Credit hold and overdue amounts feed the attention flag.
  if (valuesChanged) written += await computeAttention(db, base44);
  return { written, matched: claimed.size, unmatched: erpRows.length - claimed.size };
}

export async function runErpSync(base44) {
  return recordSyncRun(base44, "erp", async (db, stats) => {
    stats.api_calls = 0;
    const existing = await listAll(db.ErpAccount);
    // After the first full read, only rows newer than the newest updated_at already saved.
    const since = existing.reduce((max, r) => (r.erp_updated_at && r.erp_updated_at > max ? r.erp_updated_at : max), "") || null;
    // A failed read throws before anything is written, so the last values stay.
    const rows = await fetchErpRows(since, stats);
    const syncedAt = new Date().toISOString();
    stats.rows_read = rows.length;
    stats.rows_written += await saveErpRows(db, existing, rows);
    stats.rows_written += (await applyErp(db, base44, syncedAt)).written;
  });
}

// Admin links an ERP row to an account by hand (accountId null removes the link). Kept on later syncs.
export async function linkErpAction(base44, erpId, accountId) {
  const db = base44.asServiceRole.entities;
  const erp = await db.ErpAccount.get(erpId).catch(() => fail(404, "ERP record not found"));
  if (accountId) {
    await db.Account.get(accountId).catch(() => fail(404, "Account not found"));
    const taken = await db.ErpAccount.filter({ linked_account_id: accountId }, { limit: 2 });
    if (taken.items.some((r) => r.id !== erp.id)) return { error: "That account is already linked to another ERP record" };
  }
  await db.ErpAccount.update(erp.id, { linked_account_id: accountId ?? null });
  const last = (await db.SyncRun.filter({ source: "erp", status: "success" }, { sort: "-finished_at", limit: 1 })).items[0];
  await applyErp(db, base44, last?.finished_at ?? null);
  return { ok: true };
}