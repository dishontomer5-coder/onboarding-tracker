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

## Decisions & trade-offs
(filled in per batch below)
