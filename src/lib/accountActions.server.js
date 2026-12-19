import { canEditRecord, leadsTerritory } from "@/lib/permissions";
import { escapeHtml, fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { createCompanyCall, createCompanyNote } from "@/lib/hubspotActions.server";
import { createSubitem, postItemUpdate } from "@/lib/mondayActions.server";
import { computeAttention, copyOwnersToAccountRows, copyOwnersToTasks } from "@/lib/sharedSteps.server";
import { OWNER_FIELDS, resolveProperties } from "@/lib/hubspotSync.server";
import { ROLLOUT_REQUIRES_CLOSED_WON, startRolloutCore } from "@/lib/rolloutCore.server";

// Account actions shared by the app's server functions and the assistant's tools.

export async function loadAccount(base44, id, { needsRollout = true } = {}) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", id);
  if (!canEditRecord(user, account)) fail(403, "You can't edit this account");
  if (needsRollout && (!account.has_rollout || !account.monday_item_id)) fail(400, "This account has no rollout on Monday.com");
  return { user, account };
}

// HubSpot note or call on the company first, then (if there is a rollout) a Monday.com update on its item.
export async function logNoteAction(base44, data) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", data.account_id);
  if (!canEditRecord(user, account)) fail(403, "You can't add notes to this account");
  const toHubspot = !!account.hubspot_record_id && account.in_hubspot !== false;
  const toMonday = !!account.has_rollout && !!account.monday_item_id;
  if (data.require_hubspot && !toHubspot) fail(400, "This account isn't linked to a HubSpot company, so the note can't be logged in HubSpot");
  if (!toHubspot && !toMonday) fail(400, "This account is not in HubSpot or Monday.com");

  const who = user.full_name || user.email;
  const isCall = data.kind === "call";
  if (isCall && !data.outcome) return { error: 'Choose a call outcome.' };
  let contact;
  if (isCall && data.contact_id) {
    contact = await loadAsCaller(base44, 'Contact', data.contact_id);
    if (contact.is_archived || contact.account_id !== account.id || (toHubspot && (!contact.hubspot_contact_id || (contact.company_hubspot_id && contact.company_hubspot_id !== account.hubspot_record_id)))) {
      return { error: 'Choose an active contact linked to this account.' };
    }
  }
  const name = contact && [contact.first_name, contact.last_name].filter(Boolean).join(' ');
  const callLabel = `Call${name ? ` with ${name}` : ''}`;
  const header = isCall ? `<b>${escapeHtml(callLabel)} · ${escapeHtml(data.outcome)}</b><br>` : '';
  const html = `${header}${escapeHtml(data.body).replace(/\n/g, "<br>")}<br><br>— ${escapeHtml(who)} via Ridgeline CRM`;
  const ids = {};
  if (toHubspot) {
    const res = await upstream('hubspot', async () => {
      const hs = await hubspotWriter(base44);
      return isCall ? createCompanyCall(hs, account.hubspot_record_id, contact?.hubspot_contact_id, data.outcome, html)
        : createCompanyNote(hs, account.hubspot_record_id, html);
    });
    if (res.error) return { error: res.error };
    ids[isCall ? 'hubspot_call_id' : 'hubspot_note_id'] = res.value;
  }
  let warning;
  if (toMonday) {
    const res = await upstream("monday", () => postItemUpdate(account.monday_item_id, html));
    if (res.error && !toHubspot) return { error: res.error };
    if (res.error) warning = `Saved to HubSpot, but Monday.com didn't accept the ${isCall ? 'call update' : 'note'}.`;
    else ids.monday_update_id = res.value;
  }

  const hubspot_id = ids.hubspot_call_id ?? ids.hubspot_note_id ?? null;
  const target = hubspot_id && ids.monday_update_id ? 'both' : hubspot_id ? 'hubspot' : 'monday';
  const db = base44.asServiceRole.entities;
  const body = isCall ? `${callLabel} (${data.outcome}): ${data.body}` : data.body;
  const activity = await db.Activity.create({
    account_id: account.id, kind: isCall ? 'call' : 'note', source: 'app', hubspot_id,
    ...(contact && { contact_hubspot_id: contact.hubspot_contact_id, contact_name: name || null }),
    body, author_email: user.email, target, created_at: new Date().toISOString(), ...ownerFields(account),
  });
  await logChange(db, user, { account, field: isCall ? "Call" : "Note", old_value: "", new_value: body.slice(0, 200), target });
  return { ok: true, warning, activity_id: activity.id, ...ids };
}

// Safe to repeat: reuses an item already on the board for this domain and only adds missing template subitems.
export async function startRolloutAction(base44, data) {
  const { user, account } = await loadAccount(base44, data.id, { needsRollout: false });
  if (account.deal_is_closed_won !== true) return { error: ROLLOUT_REQUIRES_CLOSED_WON };
  if (account.has_rollout && account.monday_item_id) return { ok: true, already: true };
  if (!account.domain) fail(400, "This account has no domain");
  const res = await startRolloutCore(base44, account, user);
  if (res.error) return { error: res.error };
  await computeAttention(base44.asServiceRole.entities, base44);
  return res;
}

export async function addTaskAction(base44, data) {
  const { user, account } = await loadAccount(base44, data.account_id);
  // New tasks belong to whoever adds them if they're on the account team (or asked via the assistant), otherwise to the CSM.
  const me = user.email?.toLowerCase();
  const team = [account.csm_email, account.ae_email, account.se_email].filter(Boolean).map((e) => e.toLowerCase());
  const owner = data.assign_to_me || team.includes(me) ? me : account.csm_email?.toLowerCase() ?? null;
  const res = await upstream("monday", () => createSubitem(account.monday_item_id, data.title, data.due_date, owner));
  if (res.error) return { error: res.error };
  const db = base44.asServiceRole.entities;
  const task = await db.OnboardingTask.create({ ...res.value, account_monday_item_id: account.monday_item_id, is_archived: false, ...ownerFields(account) });
  await logChange(db, user, { account, record: task, record_type: "OnboardingTask", field: "Task added", old_value: "", new_value: `${task.title} (due ${task.due_date})`, target: "monday" });
  return { ok: true, monday_item_id: res.value.monday_item_id };
}
// Account team: only admins or a lead of the account's territory. HubSpot first (it is the source of owners),
// then the account and every owner-stamped copy (tasks, contacts, history) so access changes right away.
export async function updateOwnersAction(base44, data) {
  const user = await getCaller(base44);
  const account = await loadAsCaller(base44, "Account", data.id);
  if (user.role !== "admin" && !leadsTerritory(user, account.territory)) fail(403, "Only an admin, an executive or the territory lead can change the account team");
  if (!account.hubspot_record_id || account.in_hubspot === false) fail(400, "This account is not in HubSpot");
  const changes = {};
  for (const f of OWNER_FIELDS) {
    if (data[f] === undefined) continue;
    const next = data[f] ? data[f].toLowerCase() : null;
    if (next !== (account[f]?.toLowerCase() ?? null)) changes[f] = next;
  }
  if (!Object.keys(changes).length) return { ok: true };

  const res = await upstream("hubspot", async () => {
    const hs = await hubspotWriter(base44);
    const propMap = await resolveProperties(hs);
    const properties = Object.fromEntries(Object.entries(changes).map(([f, v]) => [propMap[f], v ?? ""]));
    await hs(`/crm/v3/objects/companies/${encodeURIComponent(account.hubspot_record_id)}`, { method: "PATCH", body: { properties } });
  });
  if (res.error) return { error: res.error };

  const db = base44.asServiceRole.entities;
  await db.Account.update(account.id, changes);
  await copyOwnersToTasks(db);
  await copyOwnersToAccountRows(db);
  const label = { csm_email: "CSM", ae_email: "AE", se_email: "SE" };
  for (const [f, v] of Object.entries(changes)) {
    await logChange(db, user, { account: { ...account, ...changes }, field: label[f], old_value: account[f] ?? "", new_value: v ?? "", target: "hubspot" });
  }
  return { ok: true };
}