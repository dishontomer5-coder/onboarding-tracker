# Ridgeline CRM — Architecture

_Last reviewed: 2026-12-15. Update this file using [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md) on every release._

## 1. System overview

An internal command center for the customer success team that **replaces HubSpot and Monday.com for daily work**. Every routine action happens in the app and is written back to the system that owns the data:

- **HubSpot (portal 149994121)** owns companies, owners and deals.
- **Monday.com (board 18441069410 + subitems board 18441070156)** owns rollout milestones and tasks.

```
HubSpot ──(sync every 5 min)───┐                       ┌──▶ Dashboard / Accounts / Automations / Admin
Monday ──(sync + live webhook)─┼──▶ Base44 entities ───┼──▶ AI assistant (in-app + WhatsApp)
          ▲          ▲         │                       │
          └── write-back (upstream first, then local) ◀┘  + ChangeLog / Activity / automations
```

Stack: TanStack Start (React) on Cloudflare Workers, hosted by Base44 (auth, database, workflows, agents). All upstream calls run server-side only.

## 2. Authentication and roles

- The app is **private**: only invited users, signing in through workspace SSO (Okta). `/register` redirects to `/login`; there is no self-registration.
- Pages under `src/routes/_authed/` are gated by `requireSignedIn`.
- Roles: `admin`, `lead`, `executive`, `user`. Lead access is scoped by the user's `territory` field (West or East, set manually on the user). The user's `team` is their job team (Sales, Solutions Engineering, Onboarding, IT). Role, team and territory are editable by app editors only. Executives read every record in both territories like admins, write like a lead of both territories, and can't open the Admin page or change settings, users or roles (those server functions stay admin-only).

## 3. Data model and RLS

| Entity | Purpose | Read | Write (clients) |
|---|---|---|---|
| Account | One company per domain; HubSpot fields, selected deal, Monday rollout fields, attention flag | CSM/AE/SE email = user, or lead of same territory, or executive, or admin | none (server only) |
| OnboardingTask | Monday subitems; owners/territory copied from the account | same as Account | none |
| Activity | Notes, calls, meetings and system events per account; HubSpot calls/meetings/notes are read-only copies (`source = hubspot`, matched by `hubspot_id`); owners copied | same as Account | none |
| AutomationRun | One row per rule run; owners copied | same as Account | none |
| Notification | In-app notifications | recipient, executive or admin | recipient may change `read` only |
| AutomationRule | R1–R4 definitions + on/off | any signed-in role | admin may update |
| ChangeLog | Audit of every write-back (who, field, old, new, target system) and demo resets | same as Account | admin |
| SyncRun, WebhookEvent, Release, MondayBoardConfig, MondayWebhook, RuleWatch | Operational records | admin or executive | admin |
| MondayGroup | Board groups | all roles | admin |
| DemoBaseline | Latest demo snapshot (Monday + HubSpot) | admin or executive | none (server only) |
| ErpAccount | Copy of each ERP row (by customer number) with its match: `linked_account_id` (set by an admin, kept on every sync), `matched_account_id`, `needs_matching` | admin or executive | none (server only) |

Server code reads records **as the caller** (so RLS decides access) before it switches to the service role for the write. Owner copies on tasks, activities and runs are refreshed by every HubSpot sync, so access follows ownership changes.

## 4. Sync (upstream → app)

- **HubSpot** (`src/lib/hubspotSync.server.js`): companies + deals → Account by domain. Required company properties are resolved **by label at run time** (AM owner, AE owner, SE owner, Territory (falling back to CS team), Workspace ID, Account Status); a missing label fails the run and names it. Picks one deal per company and stores `hubspot_deal_id`. Calls, meetings and notes linked to each company become Activity rows (`src/lib/hubspotActivities.server.js`, batched reads, no automations fire); app notes sent to HubSpot store their note id so they are never copied twice. Emails are wired but off until the connection has an email read permission. Sets `Account.last_activity_at` from the newest activity and saves the request count on the `SyncRun` (`api_calls`).
- **Monday.com** (`src/lib/mondaySync.server.js`): items → Account rollout fields (by domain), subitems → OnboardingTask, groups → MondayGroup. Records no longer on the board are archived, never deleted.
- HubSpot runs every 5 minutes and Monday.com every 15 minutes (workflows **HubSpot Sync**, **Monday Sync**, admin-only routes) or from the Admin page, write one `SyncRun`, then copy owners and recompute `attention_flag` / `attention_reason` server-side.
- **ERP** (`src/lib/erpSync.server.js`, read only): Supabase table `erp_accounts` via its REST API with the anon key (GET only, `SUPABASE_URL`, `SUPABASE_ANON_KEY`). The first run reads every row; later runs fetch only rows whose `updated_at` is newer than the newest one saved. Rows are kept in `ErpAccount`, matched to an account by hand-made link first, then by domain, and copied onto the account's `erp_*` fields with `erp_synced_at`. Unmatched rows appear under **Needs matching** on the Admin page, where an admin links them. Accounts with no row have empty `erp_*` fields ("No ERP record"). Credit hold or an overdue amount sets the attention flag. If Supabase can't be reached the run is logged as failed and nothing is changed. Runs every 5 minutes (workflow **ERP Sync**, route `/api/erp-sync`) or from the Admin page.

## 5. Write-back (app → upstream)

Shared action modules used by both the UI and the assistant: `accountActions.server.js` (note, add task, start rollout), `dealActions.server.js` (deal stage/amount/close date), `taskActions.server.js` (task status/due date), plus `edit-fns.js` (stage, plan health, group) and `rollout-fns.js` (rollout dates).

Every action:
1. Gets the caller with `base44.auth.me()`; reads the record as the caller (not found → 404).
2. Checks `canEditRecord` (admin, the account's CSM/AE/SE, or a lead of its territory) or `canEditDeal` (admin, AE owner, or lead of the territory). The same functions drive the UI.
3. Writes to HubSpot/Monday.com **first** (only the approved portal/boards, checked on each call); on failure nothing changes locally and the user sees a short generic message.
4. Updates the entity from the upstream response and writes `ChangeLog` (and `Activity` for notes and rollouts).

`startRollout` is race-safe: it claims the account (`rollout_status = creating`) before calling Monday.com, stores the item id right after creating it, and releases the claim on failure.

## 6. Automations

| Rule | Trigger | Action |
|---|---|---|
| R1 Start rollout on Closed Won | Deal becomes Closed Won (in the app or detected by the HubSpot sync) and no rollout | Runs the start-rollout logic as the system; notifies CSM and AE |
| R2 Attention alert | `attention_flag` turns on or the reason changes | In-app + email to CSM, AE, SE (owners only), deduplicated |
| R3 Overdue task digest | Daily 08:00 Asia/Jerusalem (workflow) or Admin button | One notification + email per owner listing overdue tasks |
| R4 Monday.com live updates | Monday webhook (`change_column_value`, `create_item`) | Re-reads the item from Monday.com, updates the account/task, recomputes attention |

Each run writes an `AutomationRun`. Disabled rules record "skipped". The webhook receiver lives at `/api/public-routes/monday-webhook/<secret>` (secret `MONDAY_WEBHOOK_SECRET`, constant-time compare); the payload is never trusted (only the item id is used). Deliveries caused by the app's own write-backs (a ChangeLog row for that item in the last 3 minutes) or by a running demo reset are ignored.

## 7. AI assistant (`onboarding_assistant`)

- Acts as the signed-in user, in the app and on WhatsApp. Memory is **per user only**.
- Read-only entity tools: Account, OnboardingTask, Activity, AutomationRun. Route tools (all `requireUserRoute`, under `/api/agent/`): `my_notifications` (caller's own only), `get_deal_stages`, and the write tools `log_note`, `add_task`, `update_task`, `update_deal`, `start_rollout`. Write tools call the same shared action modules as the UI, so permissions, upstream-first writes and logging are identical.
- **Confirmation rule:** before any change the assistant restates account, field, old value and new value and asks for "yes"; it calls the tool only after an explicit yes in the next message, one change per yes. Write tools also require `confirmed: true`. This is enforced by the assistant's instructions; the server cannot see the user's reply.
- Never reveals email addresses; says "I cannot find that account" when nothing matches; reports success only when the tool returned `success: true`.

## 8. Demo reset (Admin page)

- **Save baseline** (`saveDemoBaseline`, admin only): reads live every item (stage, plan health, kickoff, go-live, group) and subitem (parent, status, due date) on the board, and for each HubSpot company matching an Account its deal (stage, amount, close date) and note ids. Only the latest baseline is kept.
- **Preview reset** (`resetDemo` mode `preview`): compares live upstream with the baseline and lists the plan; changes nothing.
- **Apply reset** (`resetDemo` mode `apply`, requires typing RESET): deletes Monday items/subitems not in the baseline, restores changed columns, deletes HubSpot notes not in the baseline on baseline companies, restores deal fields; then deletes Activity, AutomationRun, Notification and WebhookEvent rows created after the baseline, adds one "Demo reset" ChangeLog row, runs both syncs and recomputes attention.
- Guardrails: only board 18441069410, subitems board 18441070156 and portal 149994121; never HubSpot contacts; refuses apply without a baseline, without a preview in the last 10 minutes, or if the plan deletes more than 40 upstream objects. Live-update deliveries during the reset are ignored.

## 9. Security checks

- Every server function/route identifies the caller (`requireUser` / `requireUserRoute` / `getCaller`); admin operations also require `role === "admin"`. Only webhook routes are public, and they verify a secret.
- Records are read as the caller before any service-role write; errors from HubSpot/Monday.com are never shown to users.
- Upstream writes are limited to the approved HubSpot portal (checked via account-info on every write client) and the two Monday boards (each item's board is checked before writing).
- `getLastSyncTime` is available to any signed-in user and returns only a timestamp.
- Secrets: `MONDAY_API_TOKEN`, `MONDAY_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (server-only). HubSpot uses the app's shared connector.
- CI (GitHub Actions) runs lint, build and an RLS check; PRs use the template in `.github/`.

## 10. Known limitations

- Monday.com activity is attributed to the token owner (comments name the real user).
- Lead access depends on a manually set `territory` on the user.
- The assistant's confirmation rule is instruction-based.
- Items or subitems deleted upstream after the baseline can't be recreated by the demo reset (they are listed in the preview).
