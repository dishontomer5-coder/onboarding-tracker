import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canEditRecord } from "@/lib/permissions";
import { fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { createSubitem, updateItemDates } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { startRolloutCore } from "@/lib/rolloutCore.server";

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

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
    await computeAttention(db, base44);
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
    const res = await startRolloutCore(base44, account, user);
    if (res.error) return { error: res.error };
    await computeAttention(base44.asServiceRole.entities, base44);
    return res;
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