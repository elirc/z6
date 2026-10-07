# How To Study This Codebase

Recommended study loop:
1. Read the project goals and major decisions first.
2. Read the file reading order before diving into implementation files.
3. Study one feature slice at a time.
4. Compare architecture docs against actual code placement.
5. Review build journal entries to see why structure changed over time.

## Step 3, worked: saving an edit to an existing page

| Step | File:line | What happens |
| --- | --- | --- |
| Form | `src/components/app/page-editor-form.tsx` | `useActionState` posts to `upsertPageAction` |
| Parse | `src/app/actions.ts:40-64` | `pageEditorSchema.safeParse`; field errors returned to the form |
| Actor | `actions.ts:67`, `src/modules/auth/session.ts:16-59` | user from the `kb-actor-id` cookie |
| Service parse | `src/modules/knowledge-base/service.ts:366` | parsed again, so direct callers get the same validation |
| Preflight auth | `service.ts:367-402` | actor and space exist; `canCreatePage`; page belongs to the space; `canEditPage` |
| Transaction | `service.ts:404-489` | re-read the page on `tx`, re-check its space, unique slug, update (PUBLISHED becomes DRAFT, line 438), revision `n+1`, activity event, tag sync |
| Response | `actions.ts:70-72` | revalidate and redirect to the page |

## Questions to ask while studying — with where to look

- **What problem does this module own?** `policies.ts` owns yes/no decisions; `queries.ts` owns
  Prisma shapes; `service.ts` owns workflows and transactions.
- **What logic was intentionally kept out of this file?** Routes contain no Prisma calls.
- **Where is validation enforced?** Zod in actions and again in `savePage`; the other actions rely
  on the action-level schema only (`actions.ts:84-139`).
- **Where is authorization enforced?** In the service, before and inside the transaction.
- **What would break if the feature got twice as complex?** Revision numbering computed in
  application code (`service.ts:459`, `:568`) would race under concurrent saves; the unique
  constraint (`prisma/schema.prisma:120`) would turn that race into an error rather than corruption.

## Exercise

**Goal:** trace a publish.
**Check:** list what `publishPage` writes (`service.ts:566-616`: page status and timestamps, a
PUBLISHED revision, all PENDING review requests set APPROVED, one activity event) and which of
those values come from a read made before the transaction began.
