# Learning Docs

This folder explains how to study the team wiki (`package.json:2`, `team-wiki-knowledge-base`) like
an engineer rather than reading random files.

Themes:
- understanding boundaries — routes and server actions parse, services decide, policies are pure
- following data flow — a page edit goes `src/app/actions.ts` -> `src/modules/knowledge-base/service.ts` -> Prisma
- reviewing realistic PR slices — see [pr-slices.md](pr-slices.md)
- learning how requirements shape architecture — spaces, roles and a review step drive most of the code
- learning how to collaborate effectively with AI — see `docs/ai-workflows/`

## The app in one paragraph

A workspace has spaces; each space has members with a role (SPACE_ADMIN, CONTRIBUTOR, VIEWER) and
pages that move DRAFT -> IN_REVIEW -> PUBLISHED, with ARCHIVED as an exit (`prisma/schema.prisma:10-32`).
Contributors write and request review; space admins and workspace admins publish
(`src/modules/knowledge-base/policies.ts:15-37`). Every save writes a numbered revision and an
activity event inside one transaction (`src/modules/knowledge-base/service.ts:404-489`). The
current user is chosen with a local actor switcher stored in a cookie
(`src/modules/auth/session.ts:6`, `:16-76`); there is no password login.

## Files in this folder

| File | Use it for |
| --- | --- |
| [how-to-study-this-codebase.md](how-to-study-this-codebase.md) | a study loop with one trace worked through |
| [file-reading-order.md](file-reading-order.md) | which files to open, in order, and what to look for |
| [feature-slices.md](feature-slices.md) | each implemented feature mapped to its files |
| [pr-slices.md](pr-slices.md) | the build as reviewable PRs |
| [build-journal.md](build-journal.md) | how and why the structure changed |
| [how-a-junior-should-review-this-project.md](how-a-junior-should-review-this-project.md) | review questions with concrete places to practise |

The exercise-driven course is in `astraupskill/` at the repository root.

## Checks

`npm test` runs Vitest (`package.json:10`) over three files: `src/lib/utils.test.ts`,
`src/modules/knowledge-base/policies.test.ts` and
`src/modules/knowledge-base/service.regressions.test.ts`. `npm run lint` and `npm run build` are the
other two gates. A database is needed only to run the app (`npm run db:setup`, `package.json:12`).
