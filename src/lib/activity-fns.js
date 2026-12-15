import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { canEditRecord } from "@/lib/permissions";
import { escapeHtml, fail, getCaller, loadAsCaller, logChange, ownerFields, upstream } from "@/lib/actionCore.server";
import { hubspotWriter } from "@/lib/hubspot.server";
import { createCompanyNote } from "@/lib/hubspotActions.server";
import { postItemUpdate } from "@/lib/mondayActions.server";

// HubSpot note on the company first, then (if there is a rollout) a Monday.com update on its item.
export const logNote = createServerFn({ method: "POST" })
  .validator(z.object({ account_id: z.string().max(64), body: z.string().trim().min(1).max(5000) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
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
    await db.Activity.create({ account_id: account.id, kind: "note", body: data.body, author_email: user.email, target, created_at: new Date().toISOString(), ...ownerFields(account) });
    await logChange(db, user, { account, field: "Note", old_value: "", new_value: data.body.slice(0, 200), target });
    return { ok: true, warning, ...ids };
  });

// Activity and ChangeLog for one account, newest first. Access is decided by reading the account as the caller.
export const getAccountTimeline = createServerFn({ method: "GET" })
  .validator(z.object({ account_id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await getCaller(base44);
    const account = await loadAsCaller(base44, "Account", data.account_id);
    const db = base44.asServiceRole.entities;
    const [activities, changes, runs, rules] = await Promise.all([
      db.Activity.filter({ account_id: account.id }, { sort: "-created_at", limit: 50 }),
      db.ChangeLog.filter({ $or: [{ account_id: account.id }, { record_type: "Account", record_id: account.id }] }, { sort: "-changed_at", limit: 50 }),
      db.AutomationRun.filter({ account_id: account.id }, { sort: "-created_at", limit: 30 }),
      db.AutomationRule.filter({}, { limit: 20 }),
    ]);
    const ruleName = new Map(rules.items.map((r) => [r.key, r.name]));
    const items = [
      ...runs.items.map((r) => ({ id: r.id, type: "automation", at: r.created_at, who: "Automation", rule: ruleName.get(r.rule_key) ?? r.rule_key, status: r.status, text: r.detail })),
      ...activities.items.map((a) => ({ id: a.id, type: a.kind, at: a.created_at, who: a.author_email, target: a.target, text: a.body })),
      // A note's ChangeLog row duplicates its Activity entry, so it is left out here.
      ...changes.items.filter((c) => c.field !== "Note").map((c) => ({
        id: c.id, type: "change", at: c.changed_at, who: c.changed_by_name || c.changed_by_email, target: c.target_system ?? "monday",
        field: c.field, record: c.record_type === "OnboardingTask" ? c.record_name : null, from: c.old_value, to: c.new_value,
      })),
    ];
    return items.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).slice(0, 60);
  });