# Feature Slices

Implemented slices, with where each lives:

| Slice | Files | Key lines |
| --- | --- | --- |
| Platform scaffolding and docs bootstrap | `package.json`, `next.config.ts`, `src/app/layout.tsx`, `docs/` | scripts `package.json:5-17` |
| Domain schema and seeded sample workspace | `prisma/schema.prisma`, `prisma/init.sql`, `prisma/seed.ts` | page lifecycle enum `schema.prisma:21-26`; unique revision numbers `:120` |
| Local session switching and permission policy layer | `src/modules/auth/session.ts`, `src/components/app/actor-switcher.tsx`, `src/modules/knowledge-base/policies.ts` | default actor `session.ts:33-56`; policies `policies.ts:11-61` |
| Dashboard and space browsing | `src/app/page.tsx`, `src/app/spaces/[spaceSlug]/page.tsx`, `service.ts` | `getDashboard` `service.ts:113-137`; `getSpaceOverview` `:139-181` |
| Page authoring, draft saving, revision history | `src/app/actions.ts`, `src/components/app/page-editor-form.tsx`, `service.ts` | `upsertPageAction` `actions.ts:36-82`; `savePage` `service.ts:365-496` |
| Review request and publish workflow | `actions.ts`, `service.ts`, `src/app/review/page.tsx` | `requestReview` `service.ts:498-546`; `publishPage` `:548-617` |
| Search and admin visibility | `src/app/search/page.tsx`, `src/app/admin/page.tsx`, `queries.ts` | `searchPages` `queries.ts:304-354`; `getAdminOverview` `service.ts:307-363` |
| Lint, build, and policy-focused tests | `.eslintrc.json`, `vitest.config.ts`, the three `*.test.ts` files | — |

## Exercise

**Goal:** check one slice against its tests.
**Check:** for "Review request and publish workflow", list which behaviours have a test (the publish
permission matrix — `src/modules/knowledge-base/policies.test.ts:58`) and which have none (the
`requestReview` and `publishPage` service functions themselves).
