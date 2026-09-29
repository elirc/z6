# Practice

*Time: about 2-3 hours.*

Write the invariant before coding each exercise. A viewer must receive no draft unless the actor has an editor role. An explicit missing ID must not become a create. A foreign-space ID must perform zero writes. A failed tag operation must leave earlier entities unchanged. A search limit must apply to readable rows. Add positive and negative fixtures, and use the project's existing imports and configuration.

If an exercise needs a real database, do not point it at `prisma/dev.db`. Set a disposable one for that run instead - `DATABASE_URL="file:./.tmp/z6-practice.db"` - create `.tmp/` first, seed it, and delete only that file afterwards. Never run the reset, seed or migration scripts against a database whose contents you would miss.

For the first exercise, use seven pages: six drafts with newer timestamps and one published page. The viewer result should contain the published page if the predicate is applied before `take`; an empty result indicates the fixture or query contract is wrong. For the second, use a contributor in space A and a page from space B. Keep the payload’s `spaceSlug` valid for A, then assert the stored B page remains byte-for-byte unchanged. For the third, make tag creation fail after the page update call and compare independent snapshots. For the fourth, use a search string shared by hidden and visible pages and inspect both `where` and `take`. Record what a mock can prove and what requires a real database.

1. Add a viewer regression with one draft, one in-review page, and six published pages. Assert the database query receives the visibility predicate before its limit.
2. Call `savePage` directly with a valid payload, a page ID from another space, and a missing explicit page ID. Record the error type and verify the fake write methods were not called.
3. Force `pageTag.createMany` to fail after the page revision and activity calls. Explain what a real transaction should restore and what a callback-only fake cannot prove.
4. Add a search fixture where the first raw rows are hidden and later rows are published. Confirm filtering before pagination.
5. **Prove the two read rules agree.** This project answers "may this actor read this page?" twice: `visiblePageWhere` (SQL, `queries.ts:20`) and `canReadPage` (in memory, `policies.ts:39`). Build a fixture set - every combination of page status, workspace role and space role - and evaluate both over all of it. Where they disagree, decide which one is right and write down why. A sketch of the harness:

```ts
const statuses = [PageStatus.DRAFT, PageStatus.IN_REVIEW, PageStatus.PUBLISHED, PageStatus.ARCHIVED];
const spaceRoles = [null, SpaceRole.VIEWER, SpaceRole.CONTRIBUTOR, SpaceRole.SPACE_ADMIN];

for (const status of statuses) {
  for (const spaceRole of spaceRoles) {
    const sqlSaysVisible = matchesWhere(visiblePageWhere("u1", actorWith(spaceRole)), { status, spaceRole });
    const policySaysVisible = canReadPage({ actorId: "u1", spaceRole, workspaceRole: WorkspaceRole.MEMBER, pageStatus: status });
    // expect(sqlSaysVisible).toBe(policySaysVisible)  -- or document the exception
  }
}
```

You have to write `matchesWhere` yourself, which is the interesting part: it forces you to state, in code, what the Prisma predicate means. If that feels like too much machinery, the cheaper version is a table in a comment listing all sixteen combinations with both answers - still far better than nothing, because the next person to edit either function will see it.

Use project-relative imports and real returned shapes. Do not invent an authentication provider or claim that a course exercise is delivered product behavior.

## Practice lab: read before limit

Seed one viewer-accessible space with eight pages. Make pages one through six published and pages seven and eight drafts, with the drafts having the newest `updatedAt` values. Mark several pages featured and create activity events for both statuses. Ask the viewer for navigation, dashboard, space overview, search, and recent activity. The expected visible set is the six published pages, regardless of recency. Inspect `space.pages` in the returned overview as well as the top-level `pages` array.

Then switch to a contributor in that space. Drafts should appear, but a page from an unrelated space must not. Finally submit an edit with a permitted `spaceSlug` and an unrelated `pageId`; the service should reject it without changing the unrelated page. Repeat with no `pageId` and confirm that a new draft is created. Record actor, input, expected result, observed result, and row counts in a small table so the exercise tests behavior rather than impressions.
