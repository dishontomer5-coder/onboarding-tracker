# Release Checklist — Documentation

Copy this list into each release / change note. For every item, mark **Updated** (and say where) or **Unchanged**. A release is not done until every line is marked.

Release: ______  Date: ______  Author: ______  Reviewer: ______

| # | Area changed? | Check in [ARCHITECTURE.md](./ARCHITECTURE.md) | Updated / Unchanged |
|---|---|---|---|
| 1 | Login, roles, User fields (e.g. `team`) | §3 Authentication and access control | |
| 2 | Record access rules (RLS) on any entity | §3 | |
| 3 | `canEditRecord` / who can edit | §3, §4 Write-back | |
| 4 | Entities added, removed, or fields changed | §2, §4 Mapping, §5 | |
| 5 | Monday.com board id, column mapping, token | §4 | |
| 6 | Sync schedule, sync logic, archiving | §4 Sync, §6 | |
| 7 | Write-back fields, comment text, ChangeLog | §4 Write-back | |
| 8 | Server functions or `/api/*` routes | §4, §5 | |
| 9 | AI assistant: instructions, data access, tools | §5 | |
| 10 | Webhooks / new outside data sources | §6, §2 | |
| 11 | Error handling, retries, logging | §7 | |
| 12 | New limitation or limitation resolved | §8, §2 status table | |

Before release:
- [ ] Capability status table (§2) matches what ships.
- [ ] No section describes behavior that doesn't exist.
- [ ] "Last reviewed" date at the top of ARCHITECTURE.md updated.
- [ ] Reviewer confirmed the marks above.
