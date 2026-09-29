# Solutions and review

*Time: about 30 minutes.*

Review in layers: runtime schema, stored relation authority, Prisma arguments, nested response safety, and failure behavior. Ask whether malformed direct calls are rejected, whether visibility is present in the query, whether page IDs are constrained by their actual space, and whether tags use the transaction client. Verify unknown IDs are not converted into creates. A callback-only fake does not establish database rollback or concurrency. Keep the local actor switcher, demo authentication, and cross-process limits visible in the review.

The expected solution for visibility uses the same predicate in navigation, featured reads, search, and recent activity as appropriate to each projection. The expected solution for mutation rejects a missing explicit ID before creating a page and checks the relation of an existing page before authorization. A reviewer should inspect false-valued fields, omitted optional fields, and tag names with whitespace or duplicate spelling. A good test names the production function under test, provides positive data, checks exact persistence arguments, and compares independent snapshots. A course solution should include imports and placement instructions, while any unexecuted integration extension must be labeled as such.

A strong solution keeps visibility in the query predicate and also sanitizes nested objects in service responses. It parses with `pageEditorSchema`, resolves the actual page relation, rejects a missing explicit ID, and passes the transaction client through every mutation helper. Review whether `false` survives as `isFeatured`, whether omitted fields retain their previous values, and whether errors happen before the first write. Reviewers should ask which assertions exercise production functions, whether snapshots are independent, and whether a test actually has nonempty visible data. A passing mock test supports the demonstrated control flow; it does not certify Prisma durability, real authorization deployment, or concurrent revision safety.

## Solution notes

The correct fix has three layers. First, `pageEditorSchema.parse` protects every service caller. Second, the preflight policy check provides a fast, user-friendly authorization decision. Third, the transaction re-reads the explicit page and verifies its stored `spaceId` before writing. Removing the third layer leaves a time-of-check/time-of-use gap. Removing the first lets direct callers bypass the form's assumptions. Moving only tags into a transaction is insufficient if page and revision writes happen elsewhere.

For reads, the predicate is built from page status and membership. It is applied in Prisma `where` clauses before limits; the service still calls `canReadPage` when a projection is assembled, which makes the policy explicit at the boundary. The overview copies the space object with a filtered `pages` property, preserving useful space metadata without returning the raw relation. Reviewers should ask for evidence of each consumer, not accept a fix that only changes the homepage.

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
