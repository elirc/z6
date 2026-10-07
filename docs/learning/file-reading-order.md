# File Reading Order

Initial reading order for a greenfield repo (kept for history — this was the plan before code existed):
1. `docs/architecture/00-project-goals.md`
2. `docs/architecture/01-major-decisions-log.md`
3. `docs/architecture/02-options-considered.md`
4. `docs/learning/build-journal.md`
5. `docs/ai-workflows/decision-journal.md`

Recommended reading order now that implementation exists:

| # | File | What to look for |
| --- | --- | --- |
| 1 | `README.md` | setup and the actor switcher |
| 2 | `docs/architecture/01-major-decisions-log.md` | why server actions, SQLite and a policy module |
| 3 | `src/app/layout.tsx` | the shell every page renders in |
| 4 | `src/modules/auth/session.ts` | identity is a cookie holding a user id; no cookie -> earliest user (lines 16-59) |
| 5 | `src/modules/knowledge-base/policies.ts` | eight pure functions; note publish ignores page status except ARCHIVED (31-37) |
| 6 | `src/modules/knowledge-base/queries.ts` | `visiblePageWhere` (20-40) and where it is reused |
| 7 | `src/modules/knowledge-base/service.ts` | `getAccessContext` (23-38), `savePage` (365-496), `publishPage` (548-617) |
| 8 | `src/app/actions.ts` | thin server actions: parse, get actor, call service, revalidate, redirect |
| 9 | `src/app/spaces/[spaceSlug]/pages/[pageSlug]/page.tsx` | one route end to end, consuming `getPageDetail` and its `permissions` object (`service.ts:183-214`) |
| 10 | `prisma/schema.prisma` | relations and the two uniqueness rules that matter: page slug per space (103), revision number per page (120) |

Why this order works:
- it starts from architecture and shell
- then it moves into session and permissions
- then it traces data access and orchestration
- only after that does it study route composition

## Exercise

**Goal:** confirm policies are the only place permissions are decided.
**Check:** search `src/app/` for role names (`SPACE_ADMIN`, `CONTRIBUTOR`, `ADMIN`) and confirm UI
files only read the `permissions` booleans returned by the service; note the one place the service
itself compares roles directly (`isFeatured` handling, `service.ts:434-437` and `:450-453`).
