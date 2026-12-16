# /goal prompt: improve function, flow and visuals

Paste the block below after `/goal`.

```
Make the Onboarding Tracker better at three things, judged by its real users: what it can do (function), how easily they get a job done (flow), and how polished and clear it looks (visuals). The app replaces HubSpot and Monday.com for account teams, so every routine job must be finishable inside it, and it will be shown live in a job interview.

Source of truth: docs/USER_STORIES.md (8 stories + cross-cutting checks). Design system and past decisions: DESIGN_FLOW_LOG.md. Handoff and constraints: Sales/SE_assignment_HANDOFF.md.

Context:
- Live app (Private, Okta): https://onboard-brainy-path-pro.base44.app. Editor: app 6afef058c0257a7818731c87. Repo: dishontomer5-coder/onboarding-tracker (push to main syncs to the editor in about 30s).
- Test users: CSM1 tomerdi+csm1@base44.com (7 accounts), AE1 tomerdi+ae1@base44.com (10), SE1 tomerdi+11@base44.com (9), admin tomerdi@base44.com (16). Use the editor's "Act as" to walk each one.

Phase 1, audit (no code changes). Write docs/IMPROVEMENT_AUDIT.md with three sections:
1. Flow: act as each story's user, start from the dashboard and do the job click by click. Log every "now what?", unclickable number, dead end, missing feedback, lost filter or place on Back, and access leak.
2. Function (parity): the app is meant to REPLACE HubSpot and Monday.com for account teams, not sit beside them. Build a parity checklist of what a CSM, AE or SE routinely does in each tool and mark each row: done in the app / partly / missing.
   - HubSpot: find a company; see and edit its owners, deal stage, amount and close date; see deal history; contacts at the company (who to call, their role, email/phone); log notes and calls; create and complete tasks; pipeline view of deals by stage.
   - Monday.com: board view of rollouts by group/stage (kanban), items and subitems (tasks) with status, owner and due date; reassign, re-date and bulk-update tasks; updates/comments on an item; filter and sort by owner, status, date; see what changed and who changed it.
   Any routine job that still forces someone to open HubSpot or Monday.com counts as "blocks the job". Every "Open in HubSpot/Monday.com" link is a gap marker: list it and say what job it covers.
3. Visuals: screenshot every page at desktop and phone width. Judge each against a clear bar: obvious hierarchy (one thing to look at first), consistent spacing and type, color used only for meaning, readable tables, tidy empty/loading/error states, nothing cramped, cut off or misaligned. Note the worst offenders with screenshots.
Rate every item: blocks the job / slows it / looks unfinished / nice to have, and rank by user value for the effort.

Phase 2, improve, in small batches, highest value first. Mix the three kinds each batch rather than doing all visuals last. New features are allowed when a story or a routine HubSpot/Monday.com job needs them; build them through the existing permission-checked server functions so they write back to HubSpot/Monday.com and the account timeline. Keep the existing tokens and the blue + violet-for-AI system; extend it, don't replace it. After each batch: re-walk the affected stories as the same user, take before/after screenshots, and log what changed and why in DESIGN_FLOW_LOG.md.

Phase 3, prove: re-walk all 8 stories end to end and mark each Pass/Fail with what you saw; re-screenshot every page and confirm the visual issues are fixed. Run the security scan; publish only with no Critical/High, keeping the app Private. Run Demo reset so data is back at baseline. Update deliverables/USER_GUIDE.md and TALK_TRACK.md for anything a presenter or user would now do differently.

Rules:
- Ask me before deleting data, changing sharing or visibility, or touching anything outside board 18441069410, its subitems board, and HubSpot portal 149994121. Never email HubSpot contacts. Invented data only.
- Never type passwords, secrets or tokens; leave sign-ins to me.
- Don't break what works: routes, access rules, syncs, automations, Demo reset. Re-check access as a non-admin after any data or permission change.
- Report honestly: say what you could not test (WhatsApp needs my phone; no team-lead test user exists).
- Stop when every story passes, every routine row in the parity checklist is done in the app (or explicitly deferred by me), the "blocks" and "slows" items are done, every page meets the visual bar, and the remaining items need a decision from me. End with a short list of those decisions and the top 3 changes worth showing in the demo.
```
