import { changed, listAll, writeAll } from "@/lib/syncUtils.server";
import { fireAttentionAlerts, notifyLeads, normReason } from "@/lib/attentionAlerts.server";
import { NO_CSM, attentionFields, flagKey, forLead, overdueLabel, reasons, visibleFlags } from '@/lib/attentionFlags';

// Steps run at the end of both syncs.

// Tasks take csm_email, ae_email, se_email and territory from their Account.
export async function copyOwnersToTasks(db) {
  const accounts = await listAll(db.Account);
  const byItem = new Map(accounts.filter((a) => a.monday_item_id && a.has_rollout).map((a) => [a.monday_item_id, a]));
  const tasks = await listAll(db.OnboardingTask);
  const updates = tasks.flatMap((t) => {
    const a = byItem.get(t.account_monday_item_id);
    const patch = { csm_email: a?.csm_email ?? null, ae_email: a?.ae_email ?? null, se_email: a?.se_email ?? null, territory: a?.territory ?? null };
    return changed(t, patch) ? [{ id: t.id, ...patch }] : [];
  });
  return writeAll(db.OnboardingTask, [], updates);
}

// Activity, AutomationRun, ChangeLog and Contact rows copy owners and territory from their Account (by account_id), so access follows the account.
export async function copyOwnersToAccountRows(db) {
  const byId = new Map((await listAll(db.Account)).map((a) => [a.id, a]));
  let written = 0;
  for (const entity of [db.Activity, db.AutomationRun, db.ChangeLog, db.Contact]) {
    const updates = (await listAll(entity)).flatMap((r) => {
      const a = r.account_id && byId.get(r.account_id);
      if (!a) return [];
      const patch = { csm_email: a.csm_email ?? null, ae_email: a.ae_email ?? null, se_email: a.se_email ?? null, territory: a.territory ?? null };
      return changed(r, patch) ? [{ id: r.id, ...patch }] : [];
    });
    written += await writeAll(entity, [], updates);
  }
  return written;
}

const DAY = 86400000;

function attentionReason(a, today) {
  const days = a.deal_close_date ? Math.round((Date.parse(a.deal_close_date) - Date.parse(today)) / DAY) : null;
  const closesSoon = a.has_rollout && a.deal_is_closed === false && days !== null && days >= 0 && days <= 90;
  // Only HubSpot's deal type makes a deal a renewal.
  const when = /renewal/i.test(a.deal_type ?? "") ? `Renewal in ${days} days` : `Deal closes in ${days} days`;
  if (closesSoon && (a.plan_health === "At risk" || a.plan_health === "Off track")) return `${when}, rollout ${a.plan_health}`;
  if (closesSoon && a.target_go_live && a.target_go_live < today && a.stage !== "Live") return `${when}, past go-live`;
  if (a.customer_status === "Current Customer" && !a.has_rollout) return "Signed, no rollout started";
  return null;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

// From the ERP sync: credit hold and any overdue amount.
function erpReason(a) {
  const parts = [];
  if (a.erp_credit_hold) parts.push("On credit hold");
  if (a.erp_overdue_amount > 0) parts.push(`${usd.format(a.erp_overdue_amount)} overdue`);
  return parts;
}

export async function computeAttention(db, base44, { seedRules = false } = {}) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const [accounts, overdue] = await Promise.all([
    listAll(db.Account),
    db.OnboardingTask.aggregate({ groupBy: 'account_monday_item_id', query: {
      is_archived: { $ne: true }, status: { $ne: 'Done' }, due_date: { $gt: '', $lt: today },
    } }),
  ]);
  const counts = new Map((overdue?.rows ?? []).map(r => [r.account_monday_item_id, r.count]));
  const alerts = [], leadAlerts = [];
  const updates = accounts.flatMap(a => {
    const flags = [attentionReason(a, today), ...erpReason(a)].filter(Boolean);
    if (a.deal_is_closed_won && !a.csm_email?.trim()) flags.push(NO_CSM);
    const n = a.monday_item_id && counts.get(a.monday_item_id);
    if (a.has_rollout && a.plan_health === 'On track' && n) flags.push(overdueLabel(n));
    const visible = visibleFlags(a, flags, now);
    const patch = attentionFields(visible);
    if (!changed(a, patch)) return [];
    const previous = a.attention_flag ? reasons(a.attention_reason) : [];
    const oldKeys = new Set(previous.map(flagKey));
    const added = visible.filter(f => forLead(f) && !oldKeys.has(flagKey(f)));
    if (added.length) leadAlerts.push({ account: a, flags: added });
    // Keep the existing owner alert independent of lead-only reasons.
    const ownerFlags = visible.filter(f => !forLead(f));
    const oldOwner = previous.filter(f => !forLead(f)).join('; ');
    if (ownerFlags.length && normReason(oldOwner) !== normReason(ownerFlags.join('; '))) {
      alerts.push({ ...a, ...attentionFields(ownerFlags) });
    }
    return [{ id: a.id, ...patch }];
  });
  const written = await writeAll(db.Account, [], updates);
  if (base44 && leadAlerts.length) await notifyLeads(base44, leadAlerts);
  if (base44 && alerts.length) await fireAttentionAlerts(base44, alerts);
  if (base44) await runCustomRules(db, base44, { seedOnly: seedRules });
  return written;
}

// Rule-builder rules run after every account change. Loaded lazily (it imports the Monday.com and
// HubSpot writers, which import this file), and a failing rule never breaks the change that triggered it.
export async function runCustomRules(db, base44, opts) {
  try {
    const { evaluateCustomRules } = await import("@/lib/customRules.server");
    await evaluateCustomRules(db, base44, opts);
  } catch (e) {
    console.error("custom rules failed", e?.message);
  }
}