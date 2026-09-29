# Worked change

Follow data in both directions. On a read, actor ID becomes membership and space restrictions, and `visiblePageWhere` becomes a Prisma predicate. On a write, the form goes through Zod; the actual page lookup supplies stored space, status, author, and revisions. The requested slug locates the space but cannot redefine the page parent. `syncTags` receives `tx`, keeping related writes together. A complete regression asserts returned values and persistence arguments. If a fake returns a mutable object, capture an independent snapshot before the call so the test cannot compare one reference with itself.

Before the repair, a broad space include could return every page and the service had to remove some pages later. That left search and featured-page limits vulnerable to hidden rows consuming slots. The repaired query composes the actor’s accessible spaces with the page visibility predicate, while the overview sanitizes its nested `pages` field. Before the mutation repair, a supplied page ID could be looked up globally and a missing ID could fall into the create branch. The new flow parses input, rejects an explicit missing ID, compares `page.spaceId` with the resolved space, and only then selects update or create. These are concrete before/after behaviors to verify against the source snapshots.

The visibility query uses an `OR`: published pages are visible, and pages in spaces where the actor is a contributor or administrator are visible to that editor. The service still performs a policy check for the final response. In `savePage`, `pageId` is parsed before any write; an explicit missing ID is a not-found error, and a page whose stored `spaceId` differs from the requested space is rejected. The save transaction calls `syncTags(tx, ...)`, so tag lookup, link deletion and link creation use the transaction client. Exercise: create a viewer, a draft, and six published pages; verify the viewer receives only published rows and that the returned `space.pages` contains no draft.

## Worked security change

Consider an edit request with `spaceSlug: "engineering"` and `pageId` belonging to `sales`. The actor may be a contributor in engineering. The first membership check succeeds, but the stored relation check rejects the request before any update. The same result occurs if the page is archived and the actor is only its author: `canEditPage` receives the page's actual status and role, so the policy remains the single decision point.

For a normal update, the transaction re-reads the page and its revisions, allocates a slug within the requested space, writes the page, appends `versionNumber + 1`, records activity, and calls `syncTags` with the transaction client. Here is the tag change, which is two fixes in one. Before (`source-snapshots/service.ts.original:66-96` - and note it was called at line 468, *after* the `$transaction` had already returned):

```ts
// BEFORE
async function syncTags(spaceId: string, pageId: string, rawTagNames: string) {
  const tagNames = toTagList(rawTagNames);
  const tags = await Promise.all(
    tagNames.map(async (name) => {
      const existing = await prisma.tag.findFirst({ where: { spaceId, name } });
      if (existing) return existing;
      return prisma.tag.create({ data: { spaceId, name, color: pickTagColor(name) } });
    })
  );
  await prisma.pageTag.deleteMany({ where: { pageId } });
  // ...createMany...
}
```

```ts
// AFTER - service.ts:69-97, now called as syncTags(tx, ...) INSIDE the transaction
async function syncTags(database: TransactionWriteClient, spaceId: string, pageId: string, rawTagNames: string) {
  const tagNames = toTagList(rawTagNames);
  // The compound unique key makes this safe when two contributors introduce
  // the same tag at once. Keeping the upserts on the transaction client also
  // means a failed link replacement rolls back newly-created tags.
  const tags = await Promise.all(
    tagNames.map((name) =>
      database.tag.upsert({
        where: { spaceId_name: { spaceId, name } },
        update: {},
        create: { spaceId, name, color: pickTagColor(name) }
      })
    )
  );
  await database.pageTag.deleteMany({ where: { pageId } });
  // ...createMany on the same client...
}
```

Two separate defects closed by one rewrite. `findFirst`-then-`create` is a read-then-write race: two contributors adding the tag "runbook" at the same moment both see no existing row and both insert. `upsert` pushes that decision into the database, where `@@unique([spaceId, name])` (`prisma/schema.prisma:155`) makes it atomic - the constraint is doing the work, and an `upsert` without a matching constraint would still race. Separately, taking `database` as a parameter instead of closing over the module-level `prisma` is what puts these writes inside the caller's transaction: if `createMany` for links fails, the page update, revision, activity event, and tag upserts all roll back together. That is the useful guarantee: the visible aggregate cannot advertise a change whose audit trail or labels disappeared.

Exercise: draw the before and after rows for a two-tag edit, then add a simulated tag-link failure and list every row that should remain unchanged.
