# /goal prompt: job-walk audit and fix

Paste the block below after `/goal`.

```
Walk the Onboarding Tracker app as its real users and fix what stops them finishing their jobs.

Source of truth: docs/USER_STORIES.md in the onboarding-tracker repo (8 stories + cross-cutting checks). The app's purpose: it replaces HubSpot and Monday.com for account teams, so every routine job must be finishable inside the app.

Context:
- Live app (Private, Okta): https://onboard-brainy-path-pro.base44.app. Editor: app 6afef058c0257a7818731c87. Repo: dishontomer5-coder/onboarding-tracker (push to main syncs to the editor in about 30s).
- Test users: CSM1 tomerdi+csm1@base44.com (7 accounts), AE1 tomerdi+ae1@base44.com (10), SE1 tomerdi+11@base44.com (9), admin tomerdi@base44.com (16). Use the editor's "Act as" to walk each one.
- Handoff and constraints: Sales/SE_assignment_HANDOFF.md. Design decisions: DESIGN_FLOW_LOG.md.

Phase 1, walk (no code changes): for each story, act as its user, start from the dashboard and do the job click by click. Log every "now what?", unclickable number, dead end, missing feedback, place you'd have to open HubSpot/Monday.com, and access leak. Write the findings to docs/JOB_WALK.md as a table: story, step, what happened, severity (blocks the job / slows it / cosmetic), fix.

Phase 2, fix: fix "blocks the job" first, then "slows it", in small batches. After each batch, re-walk the affected stories as the same user and record the result. Any write-back must go through the existing permission-checked server functions and land in HubSpot/Monday.com plus the account timeline.

Phase 3, prove: re-walk all 8 stories end to end and mark each Pass/Fail in JOB_WALK.md with what you saw. Run the security scan; publish only if it shows no Critical/High, keeping the app Private. Run Demo reset afterwards so the data is back at baseline.

Rules:
- Ask me before deleting data, changing sharing or visibility, or touching anything outside board 18441069410, its subitems board, and HubSpot portal 149994121. Never email HubSpot contacts. Invented data only.
- Never type passwords, secrets or tokens; leave sign-ins to me.
- Report honestly: say what you could not test (e.g. WhatsApp needs my phone; a lead user doesn't exist).
- Stop when every story passes or the remaining failures need a decision from me, and end with a short list of those decisions.
```
