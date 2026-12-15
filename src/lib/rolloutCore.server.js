import { logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { createRolloutItem, createSubitem, findItemByDomain, itemFields, subitemFields } from "@/lib/mondayActions.server";

const TEMPLATE = [["Kickoff call", 7], ["Workspace setup", 14], ["Configure SSO", 30], ["Build first app", 45], ["Go-live review", 60]];
const plusDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

// Start a rollout on Monday.com (first), then save it locally. `actor` is the user, or the automation.
// Safe to repeat: reuses an item already on the board for this domain and only adds missing template subitems.
export async function startRolloutCore(base44, account, actor) {
  const res = await upstream("monday", async () => {
    const item = (await findItemByDomain(account.domain)) ?? (await createRolloutItem({ name: account.account_name, domain: account.domain, kickoff: plusDays(0), golive: plusDays(60) }));
    const subitems = (item.subitems ?? []).map(subitemFields);
    const have = new Set(subitems.map((s) => s.title));
    for (const [name, days] of TEMPLATE) {
      if (!have.has(name)) subitems.push(await createSubitem(item.id, name, plusDays(days)));
    }
    return { item: itemFields(item), subitems };
  });
  if (res.error) return { error: res.error };

  const db = base44.asServiceRole.entities;
  const { item, subitems } = res.value;
  await db.Account.update(account.id, { ...item, has_rollout: true });
  const existing = (await db.OnboardingTask.filter({ monday_item_id: { $in: subitems.map((s) => s.monday_item_id) } }, { limit: 100 })).items;
  const known = new Set(existing.map((t) => t.monday_item_id));
  const fresh = subitems.filter((s) => !known.has(s.monday_item_id));
  if (fresh.length) await db.OnboardingTask.bulkCreate(fresh.map((s) => ({ ...s, account_monday_item_id: item.monday_item_id, is_archived: false, ...ownerFields(account) })));
  await logChange(db, actor, { account, record: { ...account, monday_item_id: item.monday_item_id }, field: "Rollout", old_value: "None", new_value: `Started (Monday.com item ${item.monday_item_id})`, target: "monday" });
  await db.Activity.create({ account_id: account.id, kind: "system", body: `Rollout started on Monday.com with ${subitems.length} tasks`, author_email: actor.email, target: "monday", created_at: new Date().toISOString(), ...ownerFields(account) });
  return { ok: true, monday_item_id: item.monday_item_id, subitem_ids: subitems.map((s) => s.monday_item_id) };
}