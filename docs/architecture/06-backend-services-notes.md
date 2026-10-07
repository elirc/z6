# Backend Services Notes

Implemented backend concerns:
- page lifecycle and versioning in `src/modules/knowledge-base/service.ts`
- permission checks in `src/modules/knowledge-base/policies.ts`
- read/query helpers in `src/modules/knowledge-base/queries.ts`
- session selection in `src/modules/auth/session.ts`
- audit trail persistence through `ActivityEvent` (`prisma/schema.prisma:167-179`)

Design principle in code:
- route handlers and server actions call service functions
- services orchestrate transactions and workflow state changes
- policy functions are pure and separately testable
- query helpers centralize expensive include graphs and read access patterns

## Service functions and what they guarantee

| Function | Lines in `service.ts` | Auth check | Writes (all in one `$transaction`) |
| --- | --- | --- | --- |
| `savePage` | 365-496 | `canCreatePage`, then `canEditPage` for existing pages; page's stored space re-checked inside the transaction (419-421) | page create/update, revision `n+1`, activity event, tag upserts and links |
| `requestReview` | 498-546 | `canRequestReview` (DRAFT only) | page -> IN_REVIEW, PENDING review request, activity event |
| `publishPage` | 548-617 | `canPublishPage` | page -> PUBLISHED with timestamps, PUBLISHED revision, PENDING requests -> APPROVED, activity event |
| `addComment` | 619-659 | `canCommentOnPage` | comment, activity event |

Read functions (`getDashboard`, `getSpaceOverview`, `getPageDetail`, `getSearchResults`,
`getReviewQueue`, `getAdminOverview`, lines 100-363) combine a query helper with a policy filter.

## Known gaps

- Only `savePage` re-reads its aggregate inside the transaction. `requestReview` and `publishPage`
  authorize and build their writes from a read taken before the transaction (lines 499, 549), so a
  concurrent edit can be published with a revision snapshot that no longer matches the row.
- Revision numbers are computed in application code (lines 459, 568); the
  `@@unique([pageId, versionNumber])` constraint (`prisma/schema.prisma:120`) turns a concurrent
  collision into an error.
- `searchPages` overwrites its visibility `OR` with the text-match `OR`
  (`queries.ts:321-338`); `getSearchResults` filters afterwards, so correctness holds but the
  20-row limit is applied before filtering.
