# User stories: Onboarding Tracker

The app replaces HubSpot and Monday.com for account teams: everything about an enterprise account is visible here, and every routine action can be done here. These stories are the test. A screen passes when the person in the story can finish the job **without opening HubSpot or Monday.com and without guessing what to click next**.

How to walk a story: sign in (or "Act as") the named user, start from the dashboard, and do the job. Write down every moment of "now what?", every number you can't click, every dead end, every place you'd need to leave the app, and every action with no visible result. Those are the bugs.

Test users: CSM1 `tomerdi+csm1@base44.com` (7 accounts), AE1 `tomerdi+ae1@base44.com` (10), SE1 `tomerdi+11@base44.com` (9), admin `tomerdi@base44.com` (all 16).

---

## 1. CSM, Monday 9:00: "What do I need to deal with today?"

**Who:** CSM1. **Starts:** dashboard, cold, no context.

1. Sees at a glance how many of *their* accounts need attention, have missed go-live, or have overdue tasks.
2. Clicks "Need attention" and gets the list, each row saying *why* (renewal in N days + rollout Off track, signed but no rollout…).
3. Opens the worst one (Bluepeak). On the account page, sees in one screen: renewal date and deal value, rollout stage and health, go-live date and how late it is, open and overdue tasks with owners, and what happened recently.
4. Acts: reassigns or re-dates an overdue task, adds a new task for themselves, logs a note about the call they're about to make.
5. Goes back to the list and moves to the next account without losing their place.

**Done when:** every action in step 4 is written to Monday.com/HubSpot, shows up on the account's timeline immediately, and the flag/number updates if the cause was fixed. CSM1 never sees an account they don't own.

## 2. CSM, mid-week: "A customer just told me their go-live slips two weeks."

**Who:** CSM1, on Ironbridge.

1. Finds the account fast (search by name from anywhere).
2. Changes the target go-live date and the health to At risk.
3. Sees what that does: is the account now flagged? Did the renewal risk change? Was anyone notified?
4. Leaves a note saying why, so the AE knows without a meeting.

**Done when:** the change lands on Monday.com, the attention flag recomputes, the AE gets a notification they can click through, and the timeline shows who changed what and when.

## 3. AE, before a renewal call: "Is this account safe to renew, and what do I say?"

**Who:** AE1, on Marlowe Travel (renewal in about 75 days, past go-live).

1. From the dashboard or the bell, gets to Marlowe in one or two clicks.
2. Reads the commercial side (deal stage, amount, close date) next to the delivery side (stage, health, overdue tasks) without switching tools.
3. Asks the assistant "Summarise Marlowe for my renewal call: risks and what's overdue." Gets an answer built only from data AE1 can see.
4. Updates the deal stage or close date from the app if the call changes it.

**Done when:** AE1 never needs HubSpot for this, the assistant cites real tasks/dates, and a deal edit writes back to HubSpot.

## 4. AE, deal closes: "We won Brightwater. Kick off onboarding."

**Who:** AE1.

1. Moves the deal to Closed Won in the app.
2. Sees, without asking anyone, that a rollout was created on Monday.com with its template tasks and owners, and that the CSM was notified.
3. Opens the new rollout and sees the tasks, the go-live date to set, and who owns what.

**Done when:** one action in the app produces the whole kickoff (automation R1), the result is visible on the account within seconds, and nothing has to be set up on Monday.com by hand.

## 5. SE: "Which of my accounts are blocked on technical work?"

**Who:** SE1.

1. Sees their overdue technical tasks (SSO, Okta, groups and roles, workspace merge) across all their accounts in one list.
2. Opens one, marks it Done or Stuck with a note on why.
3. Tries something outside their role (e.g. change a deal amount) and gets a clear, polite "you can't do that", not an error or silent failure.

**Done when:** task status writes to Monday.com, the overdue count drops, and permission refusals are explained in plain words.

## 6. Team lead / manager: "Where is my team at risk this month?"

**Who:** an admin (or a lead, if one exists).

1. Sees risk across the whole team: flagged accounts, missed go-lives, overdue tasks, grouped by owner.
2. Clicks an owner to see their accounts.
3. Sees what the automations did this week (alerts sent, rollouts started, digests) and whether any failed.

**Done when:** a manager can answer "who needs help and on what" in under a minute, from the app alone.

## 7. Anyone, on the move: "Ask about my accounts on WhatsApp."

**Who:** CSM1 on WhatsApp.

1. Asks "Which of my accounts are at risk?" and gets their flagged accounts with reasons.
2. Asks about an account they don't own and is told it can't be found.
3. Asks for a change; the assistant asks to confirm, then does it through the same permission-checked path as the app.

**Done when:** answers match the dashboard, and access is identical to the web app.

## 8. Admin, before and after a demo: "Is everything healthy and can I reset?"

**Who:** admin.

1. Sees when each sync last ran and whether it succeeded, and what failed and why.
2. Runs Demo reset after a rehearsal and sees exactly what was undone.

**Done when:** a failing sync is obvious on the dashboard (not hidden in a log), and reset returns HubSpot, Monday.com and the app to the baseline.

---

## Cross-cutting checks (apply to every story)

- **Every number clicks through** to the records behind it, and every record leads to an action.
- **Every action gives feedback**: a confirmation, the record updating in place, and a timeline entry. Failures say what happened and that nothing was changed.
- **No reason to leave the app** for routine work. The app replaces HubSpot and Monday.com for account teams; any routine job that needs either tool is a bug, not a limitation.
- **Access is the same everywhere**: dashboard, lists, account page, assistant, WhatsApp, notifications.
- **Back and navigation are predictable**: filters and search survive going into an account and back.
- **Empty, loading and error states** say what's going on and what to do next.
