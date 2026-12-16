import { canEditRecord } from "@/lib/permissions";
import { fail, getCaller, loadAsCaller, logChange, upstream } from "@/lib/actionCore.server";
import { updateSubitem } from "@/lib/mondayActions.server";
import { runCustomRules } from "@/lib/sharedSteps.server";

// Task actions shared by the app's server functions and the assistant's tools.

// Caller from their own token, record read as the caller (security rules apply), then edit rights.
export async function loadEditable(base44, entity, id) {
  const user = await getCaller(base44);
  const record = await loadAsCaller(base44, entity, id);
  if (!canEditRecord(user, record)) fail(403, "You can't edit this record");
  if (!record.monday_item_id || record.has_rollout === false) fail(400, "This record has no rollout on Monday.com");
  return { user, record };
}

export const accountOfTask = async (db, task) =>
  (await db.Account.filter({ monday_item_id: task.account_monday_item_id }, { limit: 1 })).items[0] ?? { id: "" };

// Due date and/or status of a task: written to the Monday.com subitem, then saved from its response.
export async function updateTaskAction(base44, data) {
  const { user, record } = await loadEditable(base44, "OnboardingTask", data.id);
  const changes = {};
  if (data.due_date && data.due_date !== record.due_date) changes.due_date = data.due_date;
  if (data.status && data.status !== record.status) changes.status = data.status;
  const db = base44.asServiceRole.entities;
  const account = await accountOfTask(db, record);
  if (data.owner_email && data.owner_email !== (record.owner_email ?? "").toLowerCase()) {
    // A task can only go to someone on the account team.
    const team = [account.csm_email, account.ae_email, account.se_email].filter(Boolean).map((e) => e.toLowerCase());
    if (!team.includes(data.owner_email)) fail(400, "Tasks can only be assigned to the account's CSM, AE or SE");
    changes.owner_email = data.owner_email;
  }
  if (!Object.keys(changes).length) return { ok: true };
  const res = await upstream("monday", () => updateSubitem(record.monday_item_id, changes));
  if (res.error) return { error: res.error };
  const saved = { status: res.value.status, due_date: res.value.due_date, owner_email: res.value.owner_email ?? record.owner_email ?? null };
  await db.OnboardingTask.update(record.id, saved);
  for (const [field, label] of [["due_date", "Due date"], ["status", "Status"], ["owner_email", "Owner"]]) {
    if (field in changes) await logChange(db, user, { account, record, record_type: "OnboardingTask", field: label, old_value: record[field], new_value: saved[field], target: "monday" });
  }
  await runCustomRules(db, base44);
  return { ok: true, ...saved };
}