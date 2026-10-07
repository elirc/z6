# Solutions and review

*Time: about 30 minutes.*

Review in layers: runtime schema, stored relation authority, Prisma arguments, nested response safety, and failure behavior. Ask whether malformed direct calls are rejected, whether visibility is present in the query, whether page IDs are constrained by their actual space, and whether tags use the transaction client. Verify unknown IDs are not converted into creates. A callback-only fake does not establish database rollback or concurrency. Keep the local actor switcher, demo authentication, and cross-process limits visible in the review.

The expected solution for visibility uses the same predicate in navigation, featured reads, search, and recent activity as appropriate to each projection. The expected solution for mutation rejects a missing explicit ID before creating a page and checks the relation of an existing page before authorization. A reviewer should inspect false-valued fields, omitted optional fields, and tag names with whitespace or duplicate spelling. A good test names the production function under test, provides positive data, checks exact persistence arguments, and compares independent snapshots. A course solution should include imports and placement instructions, while any unexecuted integration extension must be labeled as such.

A strong solution keeps visibility in the query predicate and also sanitizes nested objects in service responses. It parses with `pageEditorSchema`, resolves the actual page relation, rejects a missing explicit ID, and passes the transaction client through every mutation helper. Review whether `false` survives as `isFeatured`, whether omitted fields retain their previous values, and whether errors happen before the first write. Reviewers should ask which assertions exercise production functions, whether snapshots are independent, and whether a test actually has nonempty visible data. A passing mock test supports the demonstrated control flow; it does not certify Prisma durability, real authorization deployment, or concurrent revision safety.

## Solution notes

The correct fix has three layers. First, `pageEditorSchema.parse` protects every service caller. Second, the preflight policy check provides a fast, user-friendly authorization decision. Third, the transaction re-reads the explicit page and verifies its stored `spaceId` before writing. Removing the third layer leaves a time-of-check/time-of-use gap. Removing the first lets direct callers bypass the form's assumptions. Moving only tags into a transaction is insufficient if page and revision writes happen elsewhere.

For reads, the predicate is built from page status and membership. It is applied in Prisma `where` clauses before limits; the service still calls `canReadPage` when a projection is assembled, which makes the policy explicit at the boundary. One consumer does not get this right: `searchPages` spreads `...pageVisibility` into its `where` and then sets its own `OR` for the text match (`src/modules/knowledge-base/queries.ts:321-338`). Both use the key `OR`, so the text-match array replaces the visibility array; for a non-admin only the space-membership filter survives, and the `take: 20` limit (line 352) is applied to drafts and published pages alike. `getSearchResults` then filters with `canReadPage` (`src/modules/knowledge-base/service.ts:273-282`), so drafts do not leak — but a viewer can receive fewer than 20 visible results even when more exist. The regression test "filters drafts before a read projection takes its limit" (`src/modules/knowledge-base/service.regressions.test.ts:11-19`) checks `visiblePageWhere` itself, not its use here. The fix is to combine them with `AND: [pageVisibility, { OR: [...] }]`. The overview copies the space object with a filtered `pages` property, preserving useful space metadata without returning the raw relation. Reviewers should ask for evidence of each consumer, not accept a fix that only changes the homepage.

Review question: which invariant would fail if `Tag.upsert` were replaced by `findFirst` followed by `create`? Under concurrent writers, duplicate creation could race; the compound unique key and upsert make the intended invariant enforceable.

## What a real write-path assertion looks like

The difference between a test that constrains the write path and one that only looks like it does:

```ts
// NOT a test of anything: the mock is both the subject and the assertion
const transaction = vi.fn(async (work) => work({}));
await transaction(async (tx) => tx);
expect(transaction).toHaveBeenCalledTimes(1);

// A real one: production savePage, a recording client, and an assertion
// that the rejected request wrote NOTHING
await expect(savePage("user-contributor", input, database as never)).rejects.toBeInstanceOf(ForbiddenError);
expect(tx.page.update).not.toHaveBeenCalled();
expect(tx.pageRevision.create).not.toHaveBeenCalled();
expect(tx.activityEvent.create).not.toHaveBeenCalled();
expect(tx.tag.upsert).not.toHaveBeenCalled();
```

Both are green. Only the second can go red when the product breaks. When you review a test, ask what change to production code would make it fail - if you cannot name one, the test is decoration.

## Senior-review findings outside the fixed paths

Found by reading the code during the documentation refinement; none were executed.

1. **Search drops its visibility clause** — see the solution notes above
   (`src/modules/knowledge-base/queries.ts:321-338`).
2. **Editing a published page unpublishes it.** `savePage` sets `status` to DRAFT whenever the
   current status is PUBLISHED (`src/modules/knowledge-base/service.ts:438`). Viewers can read only
   PUBLISHED pages (`src/modules/knowledge-base/policies.ts:52`), so a contributor's typo fix makes
   live documentation disappear for every viewer until a space admin republishes it. A safer model
   keeps the published revision readable while a draft revision is in progress.
3. **Publishing does not require a review.** `canPublishPage` allows any workspace ADMIN, or a
   SPACE_ADMIN on any non-archived page, regardless of status (`policies.ts:31-37`), so a DRAFT can
   be published directly and the review queue is optional.
4. **Publish snapshots stale content.** `publishPage` reads the page outside its transaction
   (`service.ts:549`) and writes `page.title/summary/content` and `nextVersion` from that read into
   the revision (`:568-593`). A save that lands between the read and the transaction makes the
   PUBLISHED revision differ from the row, or collides on `@@unique([pageId, versionNumber])`
   (`prisma/schema.prisma:120`).
5. **Content can change under review.** Editing an IN_REVIEW page keeps it IN_REVIEW
   (`service.ts:438` only rewrites PUBLISHED), so a reviewer may approve text that changed after the
   request.
6. **Activity leaks published-page titles across spaces.** In `listRecentActivity` the page branch
   uses `visiblePageWhere`, whose first alternative is `{ status: PUBLISHED }` with no space filter
   (`queries.ts:20-39`, `:203-212`), so a member of one space sees activity descriptions for published
   pages in spaces they do not belong to.
7. **Identity defaults and redirects.** With no `kb-actor-id` cookie, `getCurrentActor` picks the
   earliest-created user and sets the cookie (`src/modules/auth/session.ts:33-56`). The actor
   switcher redirects to a form-supplied `redirectTo` without checking it is a local path
   (`src/app/actions.ts:29-33`); the other actions do the same with `returnPath`.
8. **Duplicate review requests.** `requestReview` checks `canRequestReview` (status DRAFT) before its
   transaction (`service.ts:499-514`); two quick submissions can both pass and create two PENDING
   requests.
