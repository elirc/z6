# z6 knowledge base: visibility and transactional edits

This project is a local team wiki used to study four things that decide whether a CRUD app is safe: **authorization**, **runtime validation**, **query shape**, and **transactional writes**. A form can improve feedback, but server actions and services have other callers, so validation belongs at the boundary. A query can select fewer rows, but nested objects must obey the same visibility rule. A transaction groups related records, while its real durability depends on the database.

This course follows one page edit from the form through the Zod schema, the service, the policy module and the Prisma transaction — and one page read from an actor id through a `where` predicate to a sanitized response.

## Prerequisites

You should be comfortable with TypeScript, `async`/`await`, and reading a React component. No prior Prisma, Zod or Next.js App Router knowledge is assumed; the relational vocabulary you need is in the glossary below. If you have never written a database `where` clause, read `02-CONCEPTS.md` slowly — the whole read half of the course is one predicate.

## Reading order and time

| Chapter | Time |
|---|---|
| [codebase map](01-CODEBASE-MAP.md) | 30 min |
| [concepts](02-CONCEPTS.md) | 40 min |
| [worked change](03-WORKED-CHANGE.md) | 50 min |
| [testing](04-TESTING-AND-DEBUGGING.md) | 45 min |
| [practice](05-PRACTICE.md) | 2-3 hours |
| [solutions](06-SOLUTIONS-AND-REVIEW.md) | 30 min |
| [trace lab](07-TRACE-LAB.md) | 45 min |
| [verification](VERIFICATION.md) | 20 min |

## Setup

Node 22.16 or newer, npm 10. The database is local SQLite, created for you by the setup script.

```bash
npm ci
npm run prisma:generate        # ALWAYS run this first; a stale client fails test collection
npm test                       # 3 files, 11 tests
```

To run the app and perform the trace-lab exercises in a browser:

```bash
# 1. point Prisma at a local SQLite file, in .env at the project root
#    DATABASE_URL="file:./dev.db"

# 2. create the tables and load demo spaces, pages, tags and members
npm run db:setup               # prisma:generate + prisma db execute + prisma:seed

# 3. start the app (http://localhost:3000)
npm run dev
```

There is **no login**. `src/modules/auth/session.ts` is a local demo actor switcher: you choose which seeded user you are. That is deliberate, and it is also the first limit to keep in mind — a contributor role here is a data value in a local table, not a trusted identity. Pick the viewer actor to reproduce the visibility exercises and a contributor in the engineering space to reproduce the edit exercises.

`npm run db:reset` deletes `prisma/dev.db` and rebuilds it. It is safe here because the database is a teaching fixture, but get into the habit of reading what a reset script does before running one.

## Glossary

- **Space** — a section of the wiki (like a folder) with its own members. Every page belongs to exactly one space.
- **Space membership / space role** — `SPACE_ADMIN`, `CONTRIBUTOR` or `VIEWER`, held per space. Distinct from the **workspace role** (`ADMIN` or `MEMBER`), which applies across every space.
- **Page status** — `DRAFT`, `IN_REVIEW`, `PUBLISHED` or `ARCHIVED`. Visibility depends on it.
- **Visibility predicate** — the `where` fragment (`visiblePageWhere`) that says which pages an actor may see. Applied in the database, before any limit.
- **Projection** — the shape of data returned to a caller. Filtering is part of the projection, not part of the UI.
- **`take` / limit** — Prisma's row cap. Filtering *after* a limit is the bug this course keeps returning to: hidden rows consume visible slots.
- **Nested include** — asking Prisma for a parent and its children in one query. The children need the same filter as a top-level list, or a safe list is undermined by an unsafe nested one.
- **IDOR** — "insecure direct object reference": using an id the caller supplied without checking that the stored record really belongs where the caller claims.
- **TOCTOU** — time-of-check / time-of-use: the gap between reading a record to authorize it and writing it. Closed here by re-reading inside the transaction.
- **Transaction (`$transaction`)** — page, revision, activity event and tag links commit together or not at all.
- **Transaction client (`tx`)** — the client handed to the transaction callback. A write that uses the module-level `prisma` instead of `tx` escapes the rollback boundary.
- **`upsert`** — insert-or-return-existing in one statement. Safe under concurrency *because* of a unique constraint, not instead of one.
- **Compound unique key** — `@@unique([spaceId, name])` on `Tag`: the database rule that makes the tag upsert race-free.
- **Revision** — an immutable snapshot of a page's content with a `versionNumber`; the audit trail for edits.

## How to use it

Keep a notebook of actor, input, stored relation, policy decision, write set, and response. For every failure ask one question: did it happen **before** the first write, **inside** the transaction, or **after** commit? Those three answers call for three different fixes.

The `source-snapshots/` folder holds byte-exact copies of `queries.ts`, `schemas.ts` and `service.ts` as they were before the change, with SHA-256 digests, so you can diff instead of trusting this text. Chapter 04 has a red-first drill that uses them.

Exercises are deliberately separate from delivered behavior: attempt them after tracing the real route and data shape, and never present an exercise's outcome as something the shipped tests prove.

Navigation: [codebase map](01-CODEBASE-MAP.md), [concepts](02-CONCEPTS.md), [worked change](03-WORKED-CHANGE.md), [testing](04-TESTING-AND-DEBUGGING.md), [practice](05-PRACTICE.md), [solutions](06-SOLUTIONS-AND-REVIEW.md), [trace lab](07-TRACE-LAB.md), [verification](VERIFICATION.md). Source: the [original query snapshot](source-snapshots/queries.ts.original), [schema snapshot](source-snapshots/schemas.ts.original), [service snapshot](source-snapshots/service.ts.original), [snapshot hashes](source-snapshots/SHA256SUMS.txt), and the [regression tests](../src/modules/knowledge-base/service.regressions.test.ts).
