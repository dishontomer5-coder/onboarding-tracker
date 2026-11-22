import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { PLAN_HEALTH, STAGES, TASK_STATUSES } from "@/lib/constants";
import { canEditRecord } from "@/lib/permissions";
import { ACCOUNT_COLUMN, SyncError, TASK_STATUS_COLUMN, moveToGroup, setColumn } from "@/lib/mondayWrite.server";
const LABEL = { stage: "Stage", plan_health: "Plan health", status: "Status", monday_group: "Group" };

const fail = (status, message) => {
  setResponseStatus(status);
  throw Object.assign(new Error(message), { status });
};

// Loads the record as the caller (row-level security applies), then checks edit rights.
async function loadEditable(context, entity, id) {
  const record = await context.getBase44().entities[entity].get(id).catch((e) => {
    if (e.status === 404) fail(404, "Record not found");
    throw e;
  });
  if (!canEditRecord(context.user, record)) fail(403, "You can't edit this record");
  return record;
}

// Push to monday.com first; only save locally and log once monday.com accepted the change.
async function apply(context, { entity, record, field, value, push }) {
  const who = context.user.full_name || context.user.email;
  try {
    await push(who);
  } catch (err) {
    if (err instanceof SyncError) return { error: `Monday.com didn't accept the change: ${err.message}` };
    throw err;
  }
  const db = context.getBase44().asServiceRole.entities;
  const patch = typeof value === "object" ? value : { [field]: value };
  await db[entity].update(record.id, patch);
  await db.ChangeLog.create({
    record_type: entity,
    record_id: record.id,
    record_name: record.account_name ?? record.title,
    monday_item_id: record.monday_item_id,
    field: LABEL[field],
    old_value: record[field] ?? "",
    new_value: patch[field],
    changed_by_email: context.user.email,
    changed_by_name: context.user.full_name ?? "",
    changed_at: new Date().toISOString(),
  });
  return { ok: true };
}

export const updateAccountField = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.discriminatedUnion("field", [
      z.object({ id: z.string().max(64), field: z.literal("stage"), value: z.enum(STAGES) }),
      z.object({ id: z.string().max(64), field: z.literal("plan_health"), value: z.enum(PLAN_HEALTH) }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const record = await loadEditable(context, "Account", data.id);
    return apply(context, {
      entity: "Account", record, field: data.field, value: data.value,
      push: (who) => setColumn({ itemId: record.monday_item_id, column: ACCOUNT_COLUMN[data.field], label: LABEL[data.field], value: data.value, who }),
    });
  });

export const moveAccountGroup = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64), group_id: z.string().max(100) }))
  .handler(async ({ data, context }) => {
    const record = await loadEditable(context, "Account", data.id);
    const page = await context.getBase44().entities.MondayGroup.filter({ monday_item_id: data.group_id, is_archived: { $ne: true } }, { limit: 1 });
    const group = page.items[0];
    if (!group) fail(400, "Unknown group");
    return apply(context, {
      entity: "Account", record, field: "monday_group", value: { monday_group_id: group.monday_item_id, monday_group: group.title },
      push: (who) => moveToGroup({ itemId: record.monday_item_id, groupId: group.monday_item_id, groupTitle: group.title, who }),
    });
  });

export const updateTaskStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().max(64), status: z.enum(TASK_STATUSES) }))
  .handler(async ({ data, context }) => {
    const record = await loadEditable(context, "OnboardingTask", data.id);
    return apply(context, {
      entity: "OnboardingTask", record, field: "status", value: data.status,
      push: (who) => setColumn({ itemId: record.monday_item_id, column: TASK_STATUS_COLUMN, label: "Status", value: data.status, who, isSubitem: true }),
    });
  });