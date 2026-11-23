# Onboarding Tracker — Architecture

_Last reviewed: 2026-11-23. Update this file using [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md) on every release._

## 1. System overview

An internal tool for customer success teams. Monday.com is the source of truth for rollouts; the app keeps a local copy in Base44 entities, which the dashboard, account pages, and AI assistant read. Permitted users can push a few changes back to Monday.com.

```
Monday.com board ──(every 15 min + manual sync)──▶ Base44 entities ──▶ Dashboard / Account pages
        ▲                                               │          └──▶ AI assistant (onboarding_assistant)
        └──── write-back (stage, plan health, ──────────┘
              group, task status) + attribution comment
```

Stack: TanStack Start (React) on Cloudflare Workers, hosted by Base44 (auth, database, workflows, agents).

## 2. Capability status

| Capability | Status |
|---|---|
| Base44 login, roles (admin / lead / user), record access rules | Implemented |
| Monday.com scheduled + manual sync | Implemented |
| Write-back to Monday.com with attribution + ChangeLog | Implemented |
| Dashboard and account pages from local data | Implemented |
| AI assistant over synced data (in-app) | Implemented |
| Usage data (UsageWeekly) | Partial — entity and charts exist, no automated import source |
| Webhook events / Releases | Partial — entities and admin tables exist, nothing writes to them yet |
| SSO | Not planned |
| WhatsApp channel, GitHub CI/CD | Not implemented |

## 3. Authentication and access control

- Sign-in is Base44 auth (email/password, Google). Pages under `src/routes/_authed/` are gated by `requireSignedIn`.
- Roles: `admin`, `lead`, `user`. A user's `team` field on the User record scopes lead access and **must be set manually**.
- Row-level security (read) on Account, OnboardingTask, UsageWeekly: owning CSM (`csm_email` = user email), OR a `lead` of the same `team`, OR an `admin`. Create/update are admin-only at the database level; delete is disabled.
- MondayGroup: readable by all roles. ChangeLog, SyncRun, WebhookEvent, Release, MondayBoardConfig: admin-only.
- Edit rights (`src/lib/permissions.js` → `canEditRecord`): admin, owning CSM, or a lead of the record's team; never for archived records or records without a Monday item id. Checked in the UI and again on the server.
- The Admin page (`/admin`) shows an "Admins only" screen to non-admins.

## 4. Monday.com integration

- **Credentials:** `MONDAY_API_TOKEN` secret, used only server-side (`src/lib/mondaySync.server.js`, `src/lib/monday.server.js`). One shared token — all Monday.com actions run as that token's owner.
- **Board:** `18441069410`, set in `MONDAY_SYNC_CONFIG` together with the column → field mapping. Admin settings validate/save a board (`MondayBoardConfig`).
- **Mapping:** board items → `Account`; subitems → `OnboardingTask` (inheriting the account's `csm_email` and `team`); board groups → `MondayGroup`.

### Sync (Monday → app)
1. Trigger: workflow **Monday Sync** (cron `*/15 * * * *`, Asia/Jerusalem) calls `POST /api/monday-sync`, or an admin clicks Sync now (`src/lib/monday-fns.js`). The route requires a signed-in admin.
2. `runMondaySync` pages through the board, checks required columns exist, maps values.
3. Upsert by `monday_item_id` (bulk, chunked). Records no longer on the board get `is_archived: true` (never deleted). Sample accounts without a Monday id are deleted.
4. A `SyncRun` record is always written with status, rows read/written, and error.

### Write-back (app → Monday)
Server functions in `src/lib/edit-fns.js`: `updateAccountField` (stage, plan health), `moveAccountGroup`, `updateTaskStatus`.
1. Validate input (zod enums), load the record **as the caller** (RLS applies), check `canEditRecord`.
2. Push to Monday.com first, in one request: change the column / move group **and** post an update: `"<Field> changed to "<value>" by <name> via Onboarding Tracker"`.
3. Only if Monday.com accepts: update the local record and create a `ChangeLog` entry (who, when, from, to).
If Monday.com rejects, nothing is saved locally and the user sees the error.

## 5. Data paths for the dashboard and AI assistant

- Dashboard, account list/detail, board panels read **only local entities** via the browser SDK, so RLS limits each user to their records. Board aggregation lives in `src/lib/boardSummary.js`. The header shows "Data as of" = last successful SyncRun.
- AI assistant `onboarding_assistant` (`base44/agents/`): read-only access to Account, OnboardingTask, UsageWeekly, plus `/api/agent/monday-board` (signed-in callers; summary built from local entities). It never calls Monday.com directly and cannot edit data.

## 6. Webhooks and events

No inbound webhooks are active. Monday.com changes arrive only via the 15-minute sync, so data may be up to ~15 minutes stale. `WebhookEvent` and `Release` exist for future use.

## 7. Error handling and logging

| Situation | Behavior |
|---|---|
| Monday rate limit / complexity / concurrency | Retries with `retry-after` or backoff, up to `maxRetries`, then fails the run |
| Missing mapped columns, API errors | Sync fails with a readable message in `SyncRun.error` |
| Unexpected save error during sync | Run marked failed: "Unexpected error while saving records" (partial writes possible) |
| Write-back rejected by Monday | Error returned to user; no local change, no ChangeLog |
| Not allowed to edit | 403; record not visible → 404 |

Where to look: Admin page (Sync runs, Change log), Workflows tab (Monday Sync runs), Base44 Logs.

## 8. Known limitations

- Single shared Monday.com token; Monday activity shows the token owner (the comment names the real user).
- Up to ~15 minutes of staleness; no real-time webhooks.
- Lead access depends on manually set `team`; CSM access depends on `csm_email` matching the login email exactly.
- Failed syncs are not alerted — check the Admin page.
- No automated usage import; no WhatsApp; no CI/CD.
