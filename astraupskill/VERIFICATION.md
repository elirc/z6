# Verification

*Time: about 20 minutes.*

This chapter tells you what was actually run, what it proved, what it did not prove, and how to reproduce all of it yourself. The logs are in [`evidence/`](evidence/) beside this file — you do not need anything outside this project folder.

## Run it yourself

```bash
npm ci
npm run prisma:generate
npm test
npm run lint
npm exec tsc -- --noEmit
npm run build
```

On a slow machine, add `-- --pool=forks --maxWorkers=1 --testTimeout=30000` to `npm test`, which is what the recorded run used.

| Check | Evidence | Result |
|---|---|---|
| Vitest | [z6-test-05.log](evidence/z6-test-05.log) / [.json](evidence/z6-test-05.json) | 3 files, **11 tests** passed, exit code 0 (the suite is now 13; see below) |
| TypeScript | [z6-typecheck-04.log](evidence/z6-typecheck-04.log) / [.json](evidence/z6-typecheck-04.json) | exit code 0 |
| ESLint | [z6-lint-03.log](evidence/z6-lint-03.log) / [.json](evidence/z6-lint-03.json) | exit code 0 |
| Next build | [z6-build-03.log](evidence/z6-build-03.log) / [.json](evidence/z6-build-03.json) | compiled, exit code 0 |
| Prisma generate | [z6-prisma-generate-02.log](evidence/z6-prisma-generate-02.log) / [.json](evidence/z6-prisma-generate-02.json) | client generated |

The recorded test run covered `src/modules/knowledge-base/policies.test.ts` (5), `src/modules/knowledge-base/service.regressions.test.ts` (3) and `src/lib/utils.test.ts` (3) — eleven in total.

Since that log was written the regression file has grown: it now also drives `savePage` through a recording database double, and the current suite reports **13 tests in 3 files** (policies 5, regressions 5, utils 3). A run on 2026-09-17 with the command above produced `Test Files 3 passed (3)` / `Tests 13 passed (13)`, exit code 0. The log in `evidence/` is the earlier, delivered state; this paragraph is the current one. Report the number your terminal prints, never the number in a document.

## The first attempt failed, and why that is worth keeping

[z6-test-02.log](evidence/z6-test-02.log) is the failed run, kept on purpose. It ends with `Test Files 1 failed | 1 passed (2)` and a collection error on `SpaceRole` — the generated Prisma client was stale, so an enum the test imported did not exist yet. That is an **environment** failure, not a behavior failure, and the two must never be reported the same way. Running `npm run prisma:generate` first fixed it; [z6-test-05.log](evidence/z6-test-05.log) is the passing rerun.

Keeping the failing log next to the passing one is the honest form of "the tests pass": it lets a reader see what had to be repaired before the green result existed.

## What the checks establish

The policy suite pins the role matrix. The regression suite pins four things: that `visiblePageWhere` puts the visibility predicate in the database `where` (so it applies before any `take`), that `pageEditorSchema` rejects malformed direct service calls and keeps the create/update distinction, that `savePage` rejects a page whose stored `spaceId` differs from the requested space **without performing a single write**, and that a failing `pageTag.createMany` rejects the whole save callback with every write having gone through the transaction client.

## What they do not establish

These are unit tests over doubles. They do **not** establish:

- SQL rollback. The transaction double calls the callback and propagates the error; a real `ROLLBACK` is the database's job, and nothing here observes one.
- Cross-process concurrency. Two simultaneous tag upserts are safe because of the `@@unique([spaceId, name])` constraint at `prisma/schema.prisma:155`, and no test proves that — only the schema does.
- A live query plan. No test runs `findMany` against SQLite, so "the predicate is in the `where`" is proved by inspecting the argument, not by counting returned rows.
- Deployed identity. The demo actor switcher is local and deterministic. There is no authentication.
- Browser behavior. Nothing was rendered or clicked.

The way to close each of these is a matching test against a disposable database: `DATABASE_URL="file:./.tmp/z6-check.db"`, seeded, run, and deleted afterwards. Create that directory before setup and remove only that fixture; never point the check at a database you care about and never run the reset script against one.

## Connecting a claim to a command

If you extend this project, hold yourself to the same standard as the table above: an authorization claim cites the policy test and the service regression; an atomicity claim cites the injected tag failure and the before/after call log; a projection claim cites a viewer fixture with visible and hidden pages and the serialized overview object showing the nested `pages` filtered. A check that is still running is not a result — wait for the exit code, read the log, and write down what it actually said.
