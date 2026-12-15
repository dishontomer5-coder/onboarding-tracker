import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canEditRecord } from "@/lib/permissions";
import { fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { createRolloutItem, createSubitem, findItemByDomain, itemFields, subitemFields, updateItemDates } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const TEMPLATE = [["Kickoff call", 7], ["Workspace setup", 14], ["Configure SSO", 30], ["Build first app", 45], ["Go-live review", 60]];
const plusDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

async function loadAccount(base44, id, { needsRollout = true } = {}) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", id);
  if (!canEditRecord(user, account)) fail(403, "You can't edit this account");
  if (needsRollout && (!account.has_rollout || !account.monday_item_id)) fail(400, "This account has no rollout on Monday.com");
  return { user, account };
}

export const updateRolloutDates = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64), kickoff_date: DATE.optional(), target_go_live: DATE.optional() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, account } = await loadAccount(base44, data.id);
    const changes = {};
    if (data.kickoff_date && data.kickoff_date !== account.kickoff_date) changes.kickoff_date = data.kickoff_date;
    if (data.target_go_live && data.target_go_live !== account.target_go_live) changes.target_go_live = data.target_go_live;
    if (!Object.keys(changes).length) return { ok: true };
    const res = await upstream("monday", () => updateItemDates(account.monday_item_id, changes));
    if (res.error) return { error: res.error };
    const db = base44.asServiceRole.entities;
    const saved = { kickoff_date: res.value.kickoff_date, target_go_live: res.value.target_go_live };
    await db.Account.update(account.id, saved);
    for (const [field, label] of [["kickoff_date", "Kickoff date"], ["target_go_live", "Target go-live"]]) {
      if (field in changes) await logChange(db, user, { account, field: label, old_value: account[field], new_value: saved[field], target: "monday" });
    }
    return { ok: true };
  });

// Safe to repeat: reuses an item already on the board for this domain and only adds missing template subitems.
export const startRollout = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, account } = await loadAccount(base44, data.id, { needsRollout: false });
    if (account.has_rollout && account.monday_item_id) return { ok: true, already: true };
    if (!account.domain) fail(400, "This account has no domain");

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
    await logChange(db, user, { account, field: "Rollout", old_value: "None", new_value: `Started (Monday.com item ${item.monday_item_id})`, target: "monday" });
    await db.Activity.create({ account_id: account.id, kind: "system", body: `Rollout started on Monday.com with ${subitems.length} tasks`, author_email: user.email, target: "monday", created_at: new Date().toISOString(), ...ownerFields(account) });
    await computeAttention(db);
    return { ok: true, monday_item_id: item.monday_item_id, subitem_ids: subitems.map((s) => s.monday_item_id) };
  });

export const addTask = createServerFn({ method: "POST" })
  .validator(z.object({ account_id: z.string().max(64), title: z.string().trim().min(1).max(200), due_date: DATE }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, account } = await loadAccount(base44, data.account_id);
    const res = await upstream("monday", () => createSubitem(account.monday_item_id, data.title, data.due_date));
    if (res.error) return { error: res.error };
    const db = base44.asServiceRole.entities;
    const task = await db.OnboardingTask.create({ ...res.value, account_monday_item_id: account.monday_item_id, is_archived: false, ...ownerFields(account) });
    await logChange(db, user, { account, record: task, record_type: "OnboardingTask", field: "Task added", old_value: "", new_value: `${task.title} (due ${task.due_date})`, target: "monday" });
    return { ok: true, monday_item_id: res.value.monday_item_id };
  });