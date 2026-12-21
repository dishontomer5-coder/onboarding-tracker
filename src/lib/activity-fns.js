import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCaller, loadAsCaller } from "@/lib/actionCore.server";
import { readsAll } from "@/lib/permissions";
import { logNoteAction, updateOwnersAction } from "@/lib/accountActions.server";

// HubSpot note or call on the company first, then (if there is a rollout) a Monday.com update on its item.
export const logNote = createServerFn({ method: "POST" })
  .validator(z.object({
    account_id: z.string().max(64),
    body: z.string().trim().min(1).max(5000),
    kind: z.enum(["note", "call"]).optional(),
    contact_id: z.string().trim().min(1).max(64).optional(),
    outcome: z.enum(["Connected", "Left voicemail", "No answer", "Meeting booked"]).optional(),
  }))
  .handler(({ data, context }) => logNoteAction(context.getBase44(), data));

const ownerEmail = z.union([z.literal(""), z.string().trim().toLowerCase().email().max(200)]).optional();
// Account team (CSM/AE/SE): admins and team leads only; written to HubSpot.
export const updateOwners = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(64), csm_email: ownerEmail, ae_email: ownerEmail, se_email: ownerEmail }))
  .handler(({ data, context }) => updateOwnersAction(context.getBase44(), data));

// Activity and ChangeLog for one account, newest first. Access is decided by reading the account as the caller.
export const getAccountTimeline = createServerFn({ method: "GET" })
  .validator(z.object({ account_id: z.string().max(64) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const caller = await getCaller(base44);
    const account = await loadAsCaller(base44, "Account", data.account_id);
    // History rows are read as the caller, so their own read rules (which follow the account's owners) apply.
    const mine = base44.entities;

    const [activities, changes, runs, rules] = await Promise.all([
      mine.Activity.filter({ account_id: account.id }, { sort: "-created_at", limit: 100 }),
      mine.ChangeLog.filter({ field: { $nin: ["Note removed", "Call removed", "Meeting removed", "Email removed"] }, $or: [{ account_id: account.id }, { record_type: "Account", record_id: account.id }] }, { sort: "-changed_at", limit: 50 }),
      mine.AutomationRun.filter({ account_id: account.id }, { sort: "-created_at", limit: 30 }),
      mine.AutomationRule.filter({}, { limit: 20 }),
    ]);
    const ruleName = new Map(rules.items.map((r) => [r.key, r.name]));
    // Only admins and executives see email addresses; everyone else sees a name or the person's role on this account.
    const isAdmin = readsAll(caller);
    const lc = (v) => (v ?? "").toLowerCase();
    const roleOf = (email) => {
      const e = lc(email);
      if (!e) return "A teammate";
      if (e === lc(caller.email)) return "You";
      if (e === lc(account.csm_email)) return "The CSM";
      if (e === lc(account.ae_email)) return "The AE";
      if (e === lc(account.se_email)) return "The SE";
      return "A teammate";
    };
    const person = (name, email) => (isAdmin ? name || email : name || roleOf(email));
    const items = [
      ...runs.items.map((r) => ({ id: r.id, type: "automation", at: r.created_at, who: "Automation", rule: ruleName.get(r.rule_key) ?? r.rule_key, status: r.status, text: r.detail })),
      // HubSpot copies show the linked contact's name instead of an author.
      ...activities.items.map((a) => ({
        id: a.id, type: a.kind, at: a.created_at, source: a.source ?? "app", title: a.title, direction: a.email_direction, target: a.target, text: a.body,
        who: a.source === "hubspot" ? (a.contact_name ? `with ${a.contact_name}` : null) : person(null, a.author_email),
      })),
      // A note's ChangeLog row duplicates its Activity entry, so it is left out here.
      ...changes.items.filter((c) => c.field !== "Note" && c.field !== "Call").map((c) => ({
        id: c.id, type: "change", at: c.changed_at, who: person(c.changed_by_name, c.changed_by_email), target: c.target_system ?? "monday",
        field: c.field, record: c.record_type === "OnboardingTask" ? c.record_name : null, from: c.old_value, to: c.new_value,
      })),
    ];
    return items.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).slice(0, 100);
  });