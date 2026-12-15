import { changed, listAll, writeAll } from "@/lib/syncUtils.server";

// Steps run at the end of both syncs.

// Tasks take csm_email, ae_email, se_email and team from their Account.
export async function copyOwnersToTasks(db) {
  const accounts = await listAll(db.Account);
  const byItem = new Map(accounts.filter((a) => a.monday_item_id && a.has_rollout).map((a) => [a.monday_item_id, a]));
  const tasks = await listAll(db.OnboardingTask);
  const updates = tasks.flatMap((t) => {
    const a = byItem.get(t.account_monday_item_id);
    const patch = { csm_email: a?.csm_email ?? null, ae_email: a?.ae_email ?? null, se_email: a?.se_email ?? null, team: a?.team ?? null };
    return changed(t, patch) ? [{ id: t.id, ...patch }] : [];
  });
  return writeAll(db.OnboardingTask, [], updates);
}

const DAY = 86400000;

function attentionReason(a, today) {
  const days = a.deal_close_date ? Math.round((Date.parse(a.deal_close_date) - Date.parse(today)) / DAY) : null;
  const renewalSoon = a.has_rollout && a.deal_is_closed === false && days !== null && days >= 0 && days <= 90;
  if (renewalSoon && (a.plan_health === "At risk" || a.plan_health === "Off track")) return `Renewal in ${days} days, rollout ${a.plan_health}`;
  if (renewalSoon && a.target_go_live && a.target_go_live < today && a.stage !== "Live") return `Renewal in ${days} days, past go-live`;
  if (a.customer_status === "Current Customer" && !a.has_rollout) return "Signed, no rollout started";
  return null;
}

export async function computeAttention(db) {
  const today = new Date().toISOString().slice(0, 10);
  const accounts = await listAll(db.Account);
  const updates = accounts.flatMap((a) => {
    const reason = attentionReason(a, today);
    const patch = { attention_flag: !!reason, attention_reason: reason ?? "" };
    return changed(a, patch) ? [{ id: a.id, ...patch }] : [];
  });
  return writeAll(db.Account, [], updates);
}