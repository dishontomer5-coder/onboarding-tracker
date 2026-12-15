import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PLAN_HEALTH, STAGES, TASK_STATUSES } from "@/lib/constants";
import { canEditRecord } from "@/lib/permissions";
import { ACCOUNT_COLUMN, TASK_STATUS_COLUMN, moveToGroup, setColumn } from "@/lib/mondayWrite.server";
import { fail, getCaller, loadAsCaller, logChange, upstream } from "@/lib/actionCore.server";
import { updateSubitem } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
const LABEL = { stage: "Stage", plan_health: "Plan health", status: "Status", monday_group: "Group" };

// Caller from their own token, record read as the caller (security rules apply), then edit rights.
async function loadEditable(base44, entity, id) {
  const user = await getCaller(base44);
  const record = await loadAsCaller(base44, entity, id);
  if (!canEditRecord(user, record)) fail(403, "You can't edit this record");
  if (!record.monday_item_id || record.has_rollout === false) fail(400, "This record has no rollout on Monday.com");
  return { user, record };
}

const accountOfTask = async (db, task) =>
  (await db.Account.filter({ monday_item_id: task.account_monday_item_id }, { limit: 1 })).items[0] ?? { id: "" };

// Push to monday.com first; only save locally and log once monday.com accepted the change.
async function apply(base44, { user, entity, record, field, value, push }) {
  const who = user.full_name || user.email;
  const res = await upstream("monday", () => push(who));
  if (res.error) return { error: res.error };
  const db = base44.asServiceRole.entities;
  const patch = typeof value === "object" ? value : { [field]: value };
  await db[entity].update(record.id, patch);
  const account = entity === "Account" ? record : await accountOfTask(db, record);
  await logChange(db, user, { account, record, record_type: entity, field: LABEL[field], old_value: record[field], new_value: patch[field], target: "monday" });
  if (entity === "Account") await computeAttention(db, base44);
  return { ok: true };
}

export const updateAccountField = createServerFn({ method: "POST" })
  .validator(
    z.discriminatedUnion("field", [
      z.object({ id: z.string().max(64), field: z.literal("stage"), value: z.enum(STAGES) }),
      z.object({ id: z.string().max(64), field: z.literal("plan_health"), value: z.enum(PLAN_HEALTH) }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, record } = await loadEditable(base44, "Account", data.id);
    return apply(base44, {
      user, entity: "Account", record, field: data.field, value: data.value,
      push: (who) => setColumn({ itemId: record.monday_item_id, column: ACCOUNT_COLUMN[data.field], label: LABEL[data.field], value: data.value, who }),
    });
  });

export const moveAccountGroup = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64), group_id: z.string().max(100) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, record } = await loadEditable(base44, "Account", data.id);
    const page = await base44.entities.MondayGroup.filter({ monday_item_id: data.group_id, is_archived: { $ne: true } }, { limit: 1 });
    const group = page.items[0];
    if (!group) fail(400, "Unknown group");
    return apply(base44, {
      user, entity: "Account", record, field: "monday_group", value: { monday_group_id: group.monday_item_id, monday_group: group.title },
      push: (who) => moveToGroup({ itemId: record.monday_item_id, groupId: group.monday_item_id, groupTitle: group.title, who }),
    });
  });

export const updateTaskStatus = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64), status: z.enum(TASK_STATUSES) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, record } = await loadEditable(base44, "OnboardingTask", data.id);
    return apply(base44, {
      user, entity: "OnboardingTask", record, field: "status", value: data.status,
      push: (who) => setColumn({ itemId: record.monday_item_id, column: TASK_STATUS_COLUMN, label: "Status", value: data.status, who, isSubitem: true }),
    });
  });

// Due date (and optionally status) of a task: written to the Monday.com subitem, then saved from its response.
export const updateTask = createServerFn({ method: "POST" })
  .validator(z.object({
    id: z.string().max(64),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    status: z.enum(TASK_STATUSES).optional(),
  }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const { user, record } = await loadEditable(base44, "OnboardingTask", data.id);
    const changes = {};
    if (data.due_date && data.due_date !== record.due_date) changes.due_date = data.due_date;
    if (data.status && data.status !== record.status) changes.status = data.status;
    if (!Object.keys(changes).length) return { ok: true };
    const res = await upstream("monday", () => updateSubitem(record.monday_item_id, changes));
    if (res.error) return { error: res.error };
    const db = base44.asServiceRole.entities;
    const saved = { status: res.value.status, due_date: res.value.due_date };
    await db.OnboardingTask.update(record.id, saved);
    const account = await accountOfTask(db, record);
    for (const [field, label] of [["due_date", "Due date"], ["status", "Status"]]) {
      if (field in changes) await logChange(db, user, { account, record, record_type: "OnboardingTask", field: label, old_value: record[field], new_value: saved[field], target: "monday" });
    }
    return { ok: true };
  });