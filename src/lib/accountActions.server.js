import { canEditRecord } from "@/lib/permissions";
import { escapeHtml, fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { createCompanyNote } from "@/lib/hubspotActions.server";
import { createSubitem, postItemUpdate } from "@/lib/mondayActions.server";
import { computeAttention } from "@/lib/sharedSteps.server";
import { startRolloutCore } from "@/lib/rolloutCore.server";

// Account actions shared by the app's server functions and the assistant's tools.

export async function loadAccount(base44, id, { needsRollout = true } = {}) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", id);
  if (!canEditRecord(user, account)) fail(403, "You can't edit this account");
  if (needsRollout && (!account.has_rollout || !account.monday_item_id)) fail(400, "This account has no rollout on Monday.com");
  return { user, account };
}

// HubSpot note on the company first, then (if there is a rollout) a Monday.com update on its item.
export async function logNoteAction(base44, data) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", data.account_id);
  if (!canEditRecord(user, account)) fail(403, "You can't add notes to this account");
  const toHubspot = !!account.hubspot_record_id && account.in_hubspot !== false;
  const toMonday = !!account.has_rollout && !!account.monday_item_id;
  if (!toHubspot && !toMonday) fail(400, "This account is not in HubSpot or Monday.com");

  const who = user.full_name || user.email;
  const html = `${escapeHtml(data.body).replace(/\n/g, "<br>")}<br><br>— ${escapeHtml(who)} via Onboarding Tracker`;
  const ids = {};
  if (toHubspot) {
    const res = await upstream("hubspot", async () => createCompanyNote(await hubspotWriter(base44), account.hubspot_record_id, html));
    if (res.error) return { error: res.error };
    ids.hubspot_note_id = res.value;
  }
  let warning;
  if (toMonday) {
    const res = await upstream("monday", () => postItemUpdate(account.monday_item_id, html));
    if (res.error && !toHubspot) return { error: res.error };
    if (res.error) warning = "Saved to HubSpot, but Monday.com didn't accept the note.";
    else ids.monday_update_id = res.value;
  }

  const target = ids.hubspot_note_id && ids.monday_update_id ? "both" : ids.hubspot_note_id ? "hubspot" : "monday";
  const db = base44.asServiceRole.entities;
  const activity = await db.Activity.create({ account_id: account.id, kind: "note", body: data.body, author_email: user.email, target, created_at: new Date().toISOString(), ...ownerFields(account) });
  await logChange(db, user, { account, field: "Note", old_value: "", new_value: data.body.slice(0, 200), target });
  return { ok: true, warning, activity_id: activity.id, ...ids };
}

// Safe to repeat: reuses an item already on the board for this domain and only adds missing template subitems.
export async function startRolloutAction(base44, data) {
  const { user, account } = await loadAccount(base44, data.id, { needsRollout: false });
  if (account.has_rollout && account.monday_item_id) return { ok: true, already: true };
  if (!account.domain) fail(400, "This account has no domain");
  const res = await startRolloutCore(base44, account, user);
  if (res.error) return { error: res.error };
  await computeAttention(base44.asServiceRole.entities, base44);
  return res;
}

export async function addTaskAction(base44, data) {
  const { user, account } = await loadAccount(base44, data.account_id);
  // New tasks belong to whoever adds them if they're on the account team, otherwise to the CSM.
  const me = user.email?.toLowerCase();
  const team = [account.csm_email, account.ae_email, account.se_email].filter(Boolean).map((e) => e.toLowerCase());
  const owner = team.includes(me) ? me : account.csm_email?.toLowerCase() ?? null;
  const res = await upstream("monday", () => createSubitem(account.monday_item_id, data.title, data.due_date, owner));
  if (res.error) return { error: res.error };
  const db = base44.asServiceRole.entities;
  const task = await db.OnboardingTask.create({ ...res.value, account_monday_item_id: account.monday_item_id, is_archived: false, ...ownerFields(account) });
  await logChange(db, user, { account, record: task, record_type: "OnboardingTask", field: "Task added", old_value: "", new_value: `${task.title} (due ${task.due_date})`, target: "monday" });
  return { ok: true, monday_item_id: res.value.monday_item_id };
}