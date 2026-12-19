import { logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { createRolloutItem, createSubitem, findItemByDomain, itemFields, subitemFields } from "@/lib/mondayActions.server";

// [task, days from today, role that owns it]. The site survey goes to the SE; everything else to the CSM.
const TEMPLATE = [["Kickoff call and install plan", 7, "csm"], ["Credit check and account setup", 14, "csm"], ["Site survey", 30, "se"], ["Install and commission equipment", 45, "csm"], ["Operator training and first reorder", 60, "csm"]];
const ownerFor = (account, role) =>
  (account[`${role}_email`] || account.csm_email || account.ae_email || null)?.toLowerCase() ?? null;
export const ROLLOUT_REQUIRES_CLOSED_WON = "Rollouts start once the deal is Closed Won";
const CLAIM_TTL_MS = 10 * 60 * 1000;
const plusDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

// Takes the rollout claim in one conditional write, so two calls at the same time can't both create an item.
// A claim older than CLAIM_TTL_MS is treated as abandoned.
async function claimRollout(db, id) {
  const stale = new Date(Date.now() - CLAIM_TTL_MS).toISOString();
  const res = await db.Account.updateMany(
    { id, has_rollout: { $ne: true }, $or: [{ rollout_status: { $ne: "creating" } }, { rollout_claimed_at: { $lt: stale } }] },
    { $set: { rollout_status: "creating", rollout_claimed_at: new Date().toISOString() } },
  );
  return res.updated === 1;
}

// Start a rollout on Monday.com (first), then save it locally. `actor` is the user, or the automation.
// Reuses an item already on the board for this domain and only adds missing template subitems.
export async function startRolloutCore(base44, account, actor) {
  if (account.deal_is_closed_won !== true) return { error: ROLLOUT_REQUIRES_CLOSED_WON };
  const db = base44.asServiceRole.entities;
  if (!(await claimRollout(db, account.id))) return { error: "A rollout is already being started for this account." };

  const res = await upstream("monday", async () => {
    const item = (await findItemByDomain(account.domain)) ?? (await createRolloutItem({ name: account.account_name, domain: account.domain, kickoff: plusDays(0), golive: plusDays(60) }));
    // Store the item id right away, before the subitems, so a retry never makes a second item.
    await db.Account.update(account.id, { monday_item_id: String(item.id) });
    const subitems = (item.subitems ?? []).map(subitemFields);
    const have = new Set(subitems.map((s) => s.title));
    for (const [name, days, role] of TEMPLATE) {
      if (!have.has(name)) subitems.push(await createSubitem(item.id, name, plusDays(days), ownerFor(account, role)));
    }
    return { item: itemFields(item), subitems };
  });
  if (res.error) {
    await db.Account.update(account.id, { rollout_status: null, rollout_claimed_at: null });
    return { error: res.error };
  }

  const { item, subitems } = res.value;
  await db.Account.update(account.id, { ...item, has_rollout: true, rollout_status: "started" });
  const existing = (await db.OnboardingTask.filter({ monday_item_id: { $in: subitems.map((s) => s.monday_item_id) } }, { limit: 100 })).items;
  const known = new Set(existing.map((t) => t.monday_item_id));
  const fresh = subitems.filter((s) => !known.has(s.monday_item_id));
  if (fresh.length) await db.OnboardingTask.bulkCreate(fresh.map((s) => ({ ...s, account_monday_item_id: item.monday_item_id, is_archived: false, ...ownerFields(account) })));
  await logChange(db, actor, { account, record: { ...account, monday_item_id: item.monday_item_id }, field: "Rollout", old_value: "None", new_value: `Started (Monday.com item ${item.monday_item_id})`, target: "monday" });
  await db.Activity.create({ account_id: account.id, kind: "system", body: `Rollout started on Monday.com with ${subitems.length} tasks`, author_email: actor.email, target: "monday", created_at: new Date().toISOString(), ...ownerFields(account) });
  return { ok: true, monday_item_id: item.monday_item_id, subitem_ids: subitems.map((s) => s.monday_item_id) };
}