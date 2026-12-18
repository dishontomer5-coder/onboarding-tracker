# Design & flow log

Overnight design/flow pass on the Onboarding Tracker (Dec 16, 2026).
Rollback point: git tag `demo-verified` (commit 4d877f5) = the published, tested demo build.

**The published app is NOT updated by this pass.** Changes land on `main` and in the editor preview only.
To ship: run the security scan (Security page), confirm 0 Critical/High, then Publish (keep Private).

## Ground rules for this pass
- Front-end only: no changes to `base44/entities`, `base44/agents`, server functions, or Base44-managed files
  (entity/agent changes go live on push without a publish, so they are off limits overnight).
- No new data exposure: names shown instead of emails are derived client-side from data the user can already read.
- Checks available: `npm run lint`, `npm run build` (no tests or typecheck exist). Plus visual checks in the editor preview.

## Audit (Phase 1)

### Priority issues
1. **No signed-in user shown.** The top bar shows only a scope chip ("All teams" / "My accounts") and a bare sign-out icon.
2. **Assistant trigger/panel on opposite sides.** Trigger = bottom of the left rail; panel = sheet sliding in from the right.

### Flow friction found
3. **Closing the assistant throws the conversation away** (the chat state lives inside the sheet, which unmounts on close).
4. **Assistant input can lock up**: `send` has no error handling; if creating the conversation or sending fails, `sending` stays true forever.
5. **Errors shown as "empty"**: accounts list shows "No accounts found" on a load error; account page shows "Account not found" for any non-404 error.
6. Sign-out is a bare icon with no confirmation of who is signing out.

### Visual inconsistencies found
7. ~60 hard-coded hex colors in 24 files bypass the theme tokens (`#2563EB`, `#991B1B`, `#F1F5F9`, …); status colors defined twice (badge classes + `TONE_HEX`).
8. Hand-rolled buttons/links lack a visible keyboard focus state.
9. Page titles repeat the same long class string on every page; panel/card radius and shadow are fine but defined ad hoc.

## Plan (ordered: highest value / lowest risk first)
- **Batch 1 — priorities + chat:** user menu (avatar + name + scope + sign out) in the top bar; assistant trigger moved to the top bar right, next to where the panel opens, with an active state; chat state lifted so it survives close/reopen; error handling in `send`.
- **Batch 2 — tokens:** keep the existing blue primary (#2563EB); add status tokens (success/warning/danger/info), an AI accent (violet), a subtle surface token; replace hard-coded hexes with tokens. Intended to be visually near-identical except the AI accent.
- **Batch 3 — states & polish:** real error states, focus-visible rings, shared `PageHeader`, people shown by name instead of raw email in lists.
- **Docs:** update the user guide / talk track where the assistant button location or sign-out is described.

## Morning summary (read this first)

**Status:** 4 batches + 1 fix commit pushed to `main` (96cd3a1, fdc2392, c779c7a, f256271, 288b26e). Each was built by Base44 on push
and checked in the editor preview (desktop each time, phone size once). **`npm run lint` / `npm run build` were NOT run** (see Checks). **The published app still runs the pre-design build** (`demo-verified`). To ship: Security → Run Security Scan
→ confirm 0 Critical/High → Publish (keep Private). To undo everything: revert those commits, or reset `main` to tag `demo-verified` (= commit 4d877f5, pushed to GitHub).

### 1. Who is signed in (priority 1)
- New `UserMenu` at the right end of the top bar: avatar with initials + name + scope ("All teams" / "My accounts") on wide
  screens, avatar only on narrow ones. Dropdown: full name, email, role badge ("Admin · All teams"), **Sign out**.
- Wired to `useAuth().user`; loading = pulsing avatar placeholder; no name → name derived from the email; nothing → "Signed-in user".
- The bare sign-out icon is gone: signing out now happens next to the name it signs out. The scope chip next to the title
  stays only below `lg` (on wide screens it is in the menu).
- Verified in preview as admin ("Tomer Dishon / tomerdi@base44.com / Admin · All teams") and acting as AE1
  ("ae1 test / tomerdi+ae1@base44.com / Member · My accounts", avatar "AT", no Admin nav, 10 accounts in the list).

### 2. Assistant trigger and panel on the same side (priority 2)
- Chose **move the trigger** (option A), not anchoring a popover to the left rail: a 448px chat needs a full-height panel, and
  the right edge is where it already opened. The "Ask AI" pill now sits in the top bar, right side, next to the bell, so the
  panel slides in from the edge right under it. The old round button at the bottom of the left rail is removed.
- Active state: the pill turns solid violet while open (`aria-expanded`). On desktop the panel covers it while open (the
  panel header repeats the same violet sparkle, so the two read as one control); on phones it stays visible above the drawer.
- Phone: same pill (icon only) opens the existing bottom drawer.

### 3. Chat flow fixes found during the audit
- **Closing the panel used to erase the conversation.** Chat state moved to `useAssistantSession`, owned by the app shell.
  Verified: ask → close → reopen, question and answer still there. (A page reload still starts fresh, by design.)
  Multi-turn verified as AE1: change request → proposed change → "no" → "no task was added" → follow-up question → answer,
  all in order, nothing written, view follows the newest answer.
- **A failed send used to lock the input forever** (no error handling). Now: error line + the text is put back to retry, and the
  failed question is removed from the list so a retry doesn't duplicate it or shift later answers.
- Empty state now offers 3 read-only starter questions and says "I only see the accounts you can see. I ask before changing anything."
- Input auto-focuses on desktop only (on phones it would pop the keyboard over the suggestions).

### 4. Color / token system
Kept the existing identity: blue primary `#2563EB` (`--primary`), slate neutrals, Inter. Added, in `src/index.css` +
`tailwind.config.js`:

| Token | Value | Use |
|---|---|---|
| `surface-subtle` | #F8FAFC | panel insets, table headers, chat background |
| `primary-soft` | #EFF6FF | active nav, unread notification, role badge |
| `success` / `-soft` / `-foreground` | #16A34A / #DCFCE7 / #166534 | On track, Done, Live |
| `warning` / `-soft` / `-foreground` | #D97706 / #FEF3C7 / #92400E | At risk, blockers |
| `danger` / `-soft` / `-subtle` / `-border` / `-foreground` | #DC2626 / #FEE2E2 / #FEF2F2 / #FECACA / #991B1B | Off track, attention, errors |
| `info-soft` / `-foreground` | #DBEAFE / #1E40AF | stage badges |
| `neutral` / `-foreground` | #94A3B8 / #475569 | gray badges/marks |
| **`ai` / `-soft` / `-foreground`** | **#7C3AED** / #FAF5FF / white | **only** the assistant: trigger, panel header, send button, starters |
| `shadow-card` / `shadow-pop` | | card / popover elevation |

- Every hard-coded hex outside the shadcn kit (`components/ui/`) and the Google logo is now a token (about 45 replacements in
  20 files); `bg-white` → `bg-card`; one `.page-title` class for all page headings. Verified visually: dashboard looks the same.
- Why violet for AI: it must be distinct from the blue primary (actions) and from the red/amber/green status colors, so
  "this is the AI" is never confused with "this is a status". Contrast: white on #7C3AED ≈ 5.7:1 (passes AA).
- Focus: a global `:focus-visible` outline (2px, ring color) on every hand-rolled link/button; shadcn components keep their own
  ring. Plus `.focus-ring` utility for new controls.
- Spacing/radius/type were already consistent (6px radius, 4px grid, 15px panel titles, `clamp` page titles), so I only
  centralized them, no rescale.

### 5. Other visual / flow changes
- **Real error states** (`ErrorState` with "Try again"): dashboard, accounts list and account page used to show "No accounts
  need attention" / "No accounts found" / "Account not found" when a load *failed*. Now they say it failed. The error card
  only replaces the page when nothing loaded (`isLoadingError`); a failed background refresh keeps the data on screen.
- **Accounts list:** column headers (Account / Stage / Target go-live / Plan health / Attention), count in the panel header,
  search-aware empty state with "Show all accounts", focus styling on the search field.
- **People as names, not raw emails** in the at-risk table (CSM), overdue-per-owner and task rows: "You" for yourself, else a
  name from the email (email kept as a hover tooltip). Client-side only: no new reads, so no new data exposure.
- Nav: `aria-current="page"` on the active item; notification bell announces the unread count.
- Docs: user guide (how to open the assistant) and talk track (sign out via the avatar) updated. **They describe the new UI,
  so they only match once you publish.**

**Security scan on the current `main` (run ~02:15, not published):** up to date, 0 Critical / 0 High / 0 Medium, 2 Low (the
public Monday webhook route, by design; the Permissions-Policy header). Same as the last published build, so Publish is one click.

## Needs your review
1. **Publish** when you're happy (scan first). The interview demo should run on the published app.
2. **Test users show as "Tomerdi+csm1", "Tomerdi+east1"**: names come from emails because other users' real names aren't
   readable client-side (that would need a service-role lookup, which reopens the exposure the scan flagged). Fine for a demo;
   a real team with `jane.doe@` emails reads "Jane Doe".
3. **Task owners on Monday subitems are still the old `+east1/+east2` addresses** (pre-existing data, not changed by this pass).
   If you want tasks owned by CSM1/AE1/SE1 in the demo, that's a data change on the Monday board.
4. Not checked with a real Okta sign-in as a non-admin (only "act as"). Quick check after publishing: CSM1 in incognito, look at
   the top-right avatar.
5. The accounts page has two search boxes (top bar + page). Kept both: the top bar one works from any page.

## Checks
- **`npm run lint` / `npm run build` were not run.** They could not run locally: dependencies won't install (the machine's npm registry is the
  internal Wix mirror, unreachable off VPN; installing from the public registry was blocked). Instead: every changed file
  parse-checked with esbuild, and each batch built by Base44 on push and checked in the editor preview (desktop every batch,
  phone size once for batch 1).
- No tests exist in the project. No backend, entity, agent, or managed file was touched.

## Follow-up (Dec 16, morning): every number is clickable
- The 4 dashboard cards and the 4 Monday board numbers open `/accounts?view=…`, which lists exactly what the number counts
  (same query rules as the counts in `useDashboardData` / `boardSummary`, kept in `src/lib/accountViews.js`).
- Views: Needs attention (reason, CSM, renewal date), In onboarding, Go-live missed (days late), Overdue tasks (grouped by
  account, each task with days late, status and owner), plus All rollouts / Live from the Monday card.
- Filter chips on the Accounts page, and a one-line explanation of each rule with the next step to take. Search works inside a view.
- Verified in preview as admin: 5 / 5 / 19 tasks across 12 accounts, matching the cards.

## Dec 16, replace-both pass (goal: the app replaces HubSpot and Monday.com)
Audit and story results: `docs/IMPROVEMENT_AUDIT.md`. Rollback tag for this pass: `pre-goal-dec16`.

**What changed, and why**
- **Contacts** (new `Contact` entity, synced from HubSpot company associations): list on the account page, add a contact
  (created in HubSpot and associated to the company), edit title/phone. Email is copy-only, never a mailto, so nobody emails
  the test portal's contacts. A contacts read failure doesn't fail the account sync; the sync status says so.
- **Account summary strip** under the header: renewal (date + days, red if overdue), deal amount and stage, go-live
  (date + days late), CSM/AE/SE by name. Replaces the 25-row details dump; record IDs moved to a collapsed admin-only section.
- **Task owners**: picker on every task (account team only), written to a new owner column on the Monday subitem. Template
  tasks on a new rollout get owners (CSM; "Site survey", formerly "Configure SSO", goes to the SE).
- **Tasks page** (new nav item): every task you can see; Open/Overdue/Stuck/Done/All; owner filter (Me / person);
  sort by due/account/status/owner; inline edits; bulk status, push due date, assign to me / to a role.
- **Boards page** (new nav item): rollout kanban by stage (drag or "Move to" menu, saved to Monday.com) and deal pipeline
  by HubSpot stage (drag or menu). Moving to a closed stage asks first and explains that Closed Won starts the rollout.
  The dashboard's "Open in Monday.com" became "Open board" (in the app).
- **Account team** dialog (admin, or lead of that team): change CSM/AE/SE, saved to the HubSpot company; tasks, contacts
  and history move with the account, so access changes at once.
- **Log activity**: Note or Call (contact, outcome: Connected / Left voicemail / No answer / Meeting booked).
- **Accounts list**: CSM and AE under each name, Renewal column always shown, sort by name / renewal / go-live.
- **Dashboard order**: metrics → Needs attention + Go-live missed → Overdue by owner + Blockers → Monday board. Duplicate
  stage/health charts removed; Blockers bars scaled to the total.
- **Account header**: an account with no rollout shows "Signed · no rollout" / "Deal: <stage>" instead of two empty badges.
- **Demo reset** now also restores contacts and company owners, but only once a baseline that includes them is saved.

**Judgment calls**
- Calls are logged as a HubSpot note with a "Call with X · outcome" header, not a HubSpot Call engagement: one write path,
  same timeline, and enough for the demo. Real Call objects are a later step.
- Changing account owners is admin/lead only (CSMs can't hand accounts away). Task owners can be changed by anyone who can
  edit the account, but only to someone on that account's team.
- Bulk edits run one write per task (each permission-checked and logged), not one bulk API call: slower, same rules.
- Boards on a phone scroll sideways instead of stacking, matching Monday.com's own mobile board.
