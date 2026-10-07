# How A Junior Should Review This Project

Review in this order, with a place in this code to practise each step:

| Step | Practise on |
| --- | --- |
| 1. Understand the intended behaviour | the page lifecycle: DRAFT -> IN_REVIEW -> PUBLISHED (`prisma/schema.prisma:21-26`) |
| 2. Trace where data enters | `upsertPageAction` reads `FormData` (`src/app/actions.ts:36-49`) |
| 3. Find where validation happens | `pageEditorSchema` in the action and again in `savePage` (`src/modules/knowledge-base/schemas.ts:3-12`, `service.ts:366`) |
| 4. Find where authorization happens | `getAccessContext` + policy calls in every service function (`service.ts:23-38`) |
| 5. Look for business rules hiding in UI or route files | none in routes; but the service compares roles inline for `isFeatured` (`service.ts:434-437`) instead of a policy function |
| 6. Check whether tests match the highest-risk behaviours | policies are well covered; `publishPage`, `requestReview` and `searchPages` have no tests |

## Common junior-review misses

- Focusing on style before architecture.
- Missing duplicated business logic.
- Trusting UI permission checks without server enforcement.
- Ignoring change cost for future features.
- Missing object-spread key collisions: `searchPages` spreads a `where` that contains `OR`, then
  sets its own `OR`, silently discarding the first (`src/modules/knowledge-base/queries.ts:321-338`).
- Missing a status side effect: saving a PUBLISHED page turns it back into a DRAFT
  (`service.ts:438`), which hides it from viewers.

## What a stronger reviewer adds

- Asks what happens between a read and a write: `publishPage` reads the page before its
  transaction and writes the revision from that read (`service.ts:549`, `:582-593`).
- Asks where redirects go: `switchActorAction` redirects to a form value without checking it is a
  local path (`src/app/actions.ts:29-33`).

## Exercise

**Goal:** write one evidence-backed review comment.
**Check:** a comment on `service.ts:438` stating the behaviour, who is affected (every VIEWER of
that space), and a proposed rule (keep the last published revision visible while a draft is in
progress).
