# Trace lab

*Time: about 45 minutes.*

Trace a failed save: action parsing, actor and space resolution, permission check, page update, revision, activity, then tag failure. A real Prisma transaction rolls back; a fake only proves error propagation. Trace a viewer search where newer drafts precede published rows. The correct query returns published rows within its limit. Draw arrows for actor ID, membership role, page status, parent space ID, and transaction client. Mark where trusted identity would enter a production deployment.

Now trace a cross-space attempt. The request contains a valid space slug and a page ID, but the page lookup returns a page whose `spaceId` belongs elsewhere. The service must reject before slug selection and before the transaction begins. Trace a missing explicit ID separately: the optional value is present, so it must produce not-found rather than entering the create branch. Finally trace an overview response and inspect both `space.pages` and the top-level `pages`; both must satisfy the same visibility decision. This exercise demonstrates why response shaping is part of authorization, not merely presentation formatting.

Trace actor `user-2` opening a space: `findActorById` loads memberships, `findSpaceBySlug` loads pages, `getSpaceOverview` builds the access context, filters pages with `canReadPage`, and returns a copy whose `pages` field is the visible list. Trace a contributor edit: the action supplies the payload, Zod trims and bounds it, the service checks the stored page relation, derives a slug, then the transaction updates the page and creates its revision, activity event, tag rows, and response ID. Trace a viewer search with hidden recent rows and explain why the query predicate must run before `take: 20`. Mark every boundary where the demo actor is selected and where a real deployment would need trusted identity.

## Trace lab: one edit end to end

Start with the edit form's hidden `pageId` and `spaceSlug`. The action converts `FormData` to an object and parses it, but the service parses once more. Follow `getAccessContext` to see the actor's workspace role and membership role. On an existing page, `canCreatePage` permits entry to the editor while `canEditPage` decides whether this particular status and author are editable.

Inside the transaction, `currentPage` is loaded with its newest revisions. The update preserves featured state for ordinary contributors, changes published edits back to draft, and writes `updatedById`. The revision copies the post-update content, activity names the event, and tag synchronization deletes old links before recreating the requested set. Because all calls use `tx`, a thrown error aborts the aggregate. The returned `{id, slug, spaceSlug}` is intentionally small: callers can redirect without receiving private revision or membership data.

Trace a viewer read separately. `listAccessibleSpaces` filters pages in its nested include; `getSpaceOverview` filters again and sanitizes the nested object. This duplication is deliberate defense in depth at two projection boundaries.

## Write the trace down

Use one shape for every trace, so two of them can be compared:

```text
request        : POST page editor form, spaceSlug="engineering", pageId="page-1"
actor          : user-contributor  (workspaceRole MEMBER, spaceRole CONTRIBUTOR in engineering)
parsed by      : pageEditorSchema  -> title/summary/content/changeSummary bounded, pageId optional
preflight      : findActorById, findSpaceBySlug, findPageById
                 page.spaceId === space.id ?  -> fast rejection if not
policy         : canCreatePage(context) -> canEditPage({...context, pageStatus, authorId})
transaction    : tx.page.findUnique  -> AUTHORITATIVE spaceId comparison
writes (all tx): page.update, pageRevision.create, activityEvent.create,
                 tag.upsert x N, pageTag.deleteMany, pageTag.createMany
response       : { id, slug, spaceSlug }   <- deliberately small, no revisions, no members
rolled back if : any of the above throws
NOT proved here: SQL rollback, cross-process locking, deployed identity
```

The last line is the one to keep. Every trace should end with what it did *not* show you.
