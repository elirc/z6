# Concepts

*Time: about 40 minutes.*

The key distinction is requested scope versus stored scope. A caller can request one space while supplying an ID from another; the service must resolve the ID and compare its stored relation before updating. Filtering after a database `take` differs from filtering before it because the limit applies to a different population. A nested projection must obey its parent’s policy. Omission, `false`, and an explicit empty string are different values. Passing the transaction client through tag synchronization keeps page, revision, activity, and links in one unit. A fake callback proves control flow, not SQL locking or rollback.

## Two answers to one question

Be aware, while reading, that this project now answers "may this actor read this page?" in **two** places: `visiblePageWhere` in `queries.ts` (SQL, used before a limit) and `canReadPage` in `policies.ts:39-53` (in-memory, used when a projection is assembled, and additionally aware of `pageStatus` and `authorId`). They are close but not identical --- `visiblePageWhere` does not consult general space membership the way `canReadSpace` does, and it ignores `authorId` entirely.

That duplication is defensible: a database predicate and an in-memory check do different jobs, and having both is defence in depth. It is also a classic way an authorization fix later regresses, because a change to one is not a change to the other and nothing fails when they drift. If you extend this project, the cheapest insurance is a property-style test: build a fixture set of pages and actors, run both implementations over every pair, and assert they agree. Exercise 5 in `05-PRACTICE.md` asks you to write it. Record those limits beside evidence so reviewers can separate demonstrated behavior from production extensions.

There are two authorization questions in a read. First, may the actor enter the space? Second, may the actor see this page status and author relationship? The first question supplies candidate space IDs; the second determines page visibility. Applying only the first question creates a draft leak. Applying the second only after a limit creates incomplete pages and inaccurate counts. For writes, authorization must use the page found by ID, not a parent value supplied by the caller. These are ordinary relational boundaries: the request proposes an operation, while stored relationships establish what the operation means. The same pattern applies to tags, revisions, and activity records because their foreign keys must remain aligned.

## The predicate itself

Here is the whole read-side rule (`src/modules/knowledge-base/queries.ts:20-40`):

```ts
export function visiblePageWhere(actorId: string, actor: Actor): Prisma.PageWhereInput | undefined {
  if (actor?.workspaceRole === WorkspaceRole.ADMIN) {
    return undefined;              // a workspace admin needs no page filter
  }

  return {
    OR: [
      { status: PageStatus.PUBLISHED },
      {
        space: {
          members: {
            some: {
              userId: actorId,
              role: { in: [SpaceRole.SPACE_ADMIN, SpaceRole.CONTRIBUTOR] }
            }
          }
        }
      }
    ]
  };
}
```

Read it as a sentence: *a page is visible if it is published, or if the actor is an editor in the space that owns it.* Returning `undefined` for an admin is a Prisma idiom --- an undefined `where` fragment disappears when spread, so the caller needs no branch.

Now look at where it is used, because that placement is the actual lesson (`queries.ts:225-244`):

```ts
const pageVisibility = visiblePageWhere(actorId, actor);

return prisma.page.findMany({
  where: {
    isFeatured: true,
    ...(actor?.workspaceRole === WorkspaceRole.ADMIN
      ? {}
      : { spaceId: { in: accessibleSpaceIds }, ...pageVisibility })
  },
  // ...include, orderBy...
  take: 6
});
```

Before the change, that `where` had only `isFeatured` and the space-id list; the service removed forbidden pages from the *result*. With `take: 6`, six hidden drafts fill the whole page and the viewer sees an empty list --- not a security hole in that case, but a correctness one, and the same shape *is* a hole in `getSpaceOverview`, where the nested `space.pages` was returned raw.

Visibility is a predicate applied before `take` and before counts. A viewer may see published pages, while a contributor or space administrator may see the working pages permitted by policy. Filtering after a database limit can hide visible rows and produce a misleading page. A nested projection must obey the same rule as its parent: returning a safe top-level list while leaving hidden pages inside `space.pages` is a data leak. Runtime validation protects direct service callers as well as forms. Omission, `false`, and an explicit empty string are different values. A transaction groups page, revision, activity, and tag-link changes so a late failure does not leave half an edit.

## Authority and visibility

The requested parent and the stored parent serve different purposes. `spaceSlug` routes the form to a human-readable space, but `page.spaceId` determines which aggregate is being edited. Treating the request as authoritative creates an IDOR-shaped bug: a contributor can name a permitted space while supplying a page ID from elsewhere. The service therefore checks both the preflight page and the transaction-time `currentPage` relation. Missing explicit IDs are errors; omission means create.

The transaction-time check is the one that matters, and it is a dozen lines (`src/modules/knowledge-base/service.ts:404-421`):

```ts
const savedPage = await database.$transaction(async (tx) => {
  // Re-read the aggregate through the transaction client. The requested
  // space is only a routing hint; the stored page relation is authoritative.
  const currentPage = input.pageId
    ? await tx.page.findUnique({
        where: { id: input.pageId },
        include: { revisions: { orderBy: { versionNumber: "desc" } } }
      })
    : null;

  if (input.pageId && !currentPage) {
    throw new AppNotFoundError("Page not found.");
  }
  if (currentPage && currentPage.spaceId !== space.id) {
    throw new ForbiddenError();
  }
```

The same comparison already happened before the transaction (`service.ts:388-390`), so why do it twice? Because between the first read and the first write another request can move the page. The first check gives a fast, friendly rejection; the second is the one you can rely on, because it reads and writes inside the same transaction. A regression test for exactly this now lives in `service.regressions.test.ts`: it makes the preflight read return a page in the caller's space and the in-transaction read return that page moved elsewhere, then asserts `ForbiddenError` **and** that no write method was called.

Read policy is equally concrete. Viewers can read published pages, while space contributors and administrators can read drafts in their permitted scope. Queries apply that predicate before `take`, so a hidden recent page cannot consume a visible result slot. The overview also replaces the included `space.pages` collection with the filtered collection. This prevents a safe top-level list from being undermined by a nested raw relation.

Practice: explain why filtering after a limit is observably wrong, then identify the two independent places where visibility must be enforced: the database projection and the service's final policy check.
