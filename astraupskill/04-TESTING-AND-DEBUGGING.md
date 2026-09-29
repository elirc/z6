# Testing and debugging

If collection fails, inspect the generated Prisma client before changing source. If viewers see drafts, inspect the database `where` object before inspecting React. If hidden pages consume result slots, filtering probably happens after pagination. If a foreign page ID writes, verify the test calls production `savePage` and that the fake page has a different `spaceId`. For a late tag failure, compare independently captured page, revision, activity, and link snapshots. Positive fixtures prevent empty `every` checks from passing. The verification log records what ran and does not turn planned exercises into passing tests.

The delivered run is narrower than the full plan. The utility, policy and regression tests all execute after Prisma generation, but none of them establishes a live query plan or a SQL rollback. The write-path tests described below close the mutation half of that gap against a recording double; the read half is still open. A meaningful follow-up would mock the client `queries.ts` consumes, capture the `findMany` argument, and assert that a published row is returned while hidden rows precede it in the fixture - and, better still, run the same fixture against a disposable SQLite file so the assertion is about rows rather than arguments. Never report a test count inferred from source annotations; report the one your terminal printed.

## The two regression tests, and how they work

Both of the write-path tests the previous section describes now exist in `src/modules/knowledge-base/service.regressions.test.ts`. They are possible without a database because `savePage` takes its client as a parameter:

```ts
export async function savePage(actorId: string, rawInput: PageEditorInput | unknown, database: DatabaseClient = prisma)
```

So a test can hand it a double whose `$transaction` simply calls the callback with a recording `tx`:

```ts
const database = {
  $transaction: vi.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx))
};
```

The forged-space test then makes the two reads disagree - `queries.findPageById` (the preflight) returns the page in the caller's space, while `tx.page.findUnique` returns the same page with `spaceId: "space-sales"` - and asserts the outcome the way that matters:

```ts
await expect(savePage("user-contributor", input, database as never)).rejects.toBeInstanceOf(ForbiddenError);
expect(tx.page.update).not.toHaveBeenCalled();
expect(tx.page.create).not.toHaveBeenCalled();
expect(tx.pageRevision.create).not.toHaveBeenCalled();
expect(tx.activityEvent.create).not.toHaveBeenCalled();
expect(tx.tag.upsert).not.toHaveBeenCalled();
expect(tx.pageTag.createMany).not.toHaveBeenCalled();
```

Asserting the throw alone would pass against a version that wrote the page and *then* noticed. The "no writes" half is the test.

The second test makes `tx.pageTag.createMany` reject and asserts that the rejection comes back out of `savePage` with every earlier write having gone through `tx`. Be precise about what that proves: the writes are inside the callback, so a real database would roll them back. The double rolls nothing back, and no test here observes a `ROLLBACK`. A transaction mock proves callback composition; keep that claim separate in a verification record.

Note also what this replaced. The file used to contain a test that built a `vi.fn` transaction, called it, and asserted that it had been called - a test that touches no production code while its name claimed to constrain "the write path". If you ever write an assertion that can only fail when your own mock is broken, delete it: a vacuously green test is worse than no test, because it occupies the place where a real one would go.

## Red-first drill

Watch both regressions fail before you trust them:

1. In `service.ts`, delete the in-transaction `currentPage.spaceId !== space.id` check (keep the preflight one). Run `npm test`. The forged-space test should now fail on the *write* assertions rather than on the throw - the exact failure mode that check exists to prevent.
2. Restore it, then change `syncTags(tx, ...)` back to using the module-level `prisma` client. The tag-failure test stops recording calls on `tx` and fails.
3. Restore both, re-run, and confirm green.

`source-snapshots/` holds the pre-change `queries.ts`, `schemas.ts` and `service.ts` with SHA-256 digests if you would rather restore whole files (`shasum -c SHA256SUMS.txt` on POSIX, `Get-FileHash` on Windows).

## Running the checks

Run `npm run prisma:generate` first whenever the generated Prisma client is stale; otherwise enum imports fail during test collection - which is exactly what [`evidence/z6-test-02.log`](evidence/z6-test-02.log) shows. Then:

```bash
npm test -- --pool=forks --maxWorkers=1 --testTimeout=30000
```

The recorded run for this delivery is [`evidence/z6-test-05.log`](evidence/z6-test-05.log): three files, eleven tests, exit code zero. Your own run will report more, because the regression file has grown since. Report what your terminal prints. Inspect both the returned list and nested objects when testing visibility. A useful negative test proves a forged `spaceSlug` and page ID causes zero writes. A transaction mock only proves callback composition; it does not prove SQL rollback or cross-process locking. Keep those claims separate in a verification record.

## Regression matrix

Security tests should use a disposable SQLite database and named actors: an administrator, a space administrator, a contributor, a viewer, and an author of an archived page. Assert both the thrown error and the absence of writes. The highest-value cases are a forged space/page pair, a missing explicit ID, malformed title or content passed directly to `savePage`, and an archived edit. For atomicity, force tag-link creation to reject and verify page, revision, activity, tags, and page tags all have their original counts.

Projection tests need enough data to expose ordering mistakes: six published pages plus hidden drafts newer than them. A viewer's navigation, dashboard featured list, overview nested `space.pages`, search, and recent activity must never contain a hidden draft. A contributor may see drafts in their own space. Test serialized objects, not just rendered labels, because nested Prisma includes are a common leak surface.

When a check fails, capture the command, isolated `DATABASE_URL`, exit code, and log path. A green policy unit test cannot substitute for a live transaction test; document that boundary explicitly.
