import { beforeEach, describe, expect, it, vi } from "vitest";
import { PageStatus, WorkspaceRole } from "@prisma/client";

import { ForbiddenError } from "@/lib/errors";
import { visiblePageWhere } from "./queries";
import { pageEditorSchema } from "./schemas";
import * as queries from "./queries";
import { savePage } from "./service";

describe("knowledge-base security regressions", () => {
  it("filters drafts before a read projection takes its limit", () => {
    const viewer = { workspaceRole: WorkspaceRole.MEMBER } as never;
    const where = visiblePageWhere("viewer-1", viewer) as { OR: Array<Record<string, unknown>> };
    expect(where.OR).toEqual([
      { status: PageStatus.PUBLISHED },
      { space: { members: { some: { userId: "viewer-1", role: { in: ["SPACE_ADMIN", "CONTRIBUTOR"] } } } } }
    ]);
    expect(where.OR.some((entry) => entry.status === PageStatus.DRAFT)).toBe(false);
  });

  it("rejects malformed direct service inputs and preserves create/update distinction", () => {
    expect(() => pageEditorSchema.parse({ spaceSlug: "docs", title: "x" })).toThrow();
    const create = pageEditorSchema.parse({
      spaceSlug: "docs", title: "A useful page", summary: "A sufficiently long summary.",
      content: "This content is long enough to pass direct service validation.", changeSummary: "created"
    });
    expect(create.pageId).toBeUndefined();
    expect(pageEditorSchema.parse({ ...create, pageId: "page-from-another-space" }).pageId).toBe("page-from-another-space");
  });
});

/**
 * Doubles for the write path.
 *
 * `savePage(actorId, input, database)` accepts its database client as a
 * parameter, which is what makes these tests possible without a running SQLite
 * file. The double records every write method it is asked for, so a test can
 * assert that a rejected request performed *no* writes, rather than only that
 * it threw. A thrown error with a half-written page would pass the weaker test.
 */
function writeClient(options: {
  /** what tx.page.findUnique returns inside the transaction */
  currentPage: unknown;
  /** make tx.pageTag.createMany reject, to test the transaction boundary */
  failTagLinks?: boolean;
}) {
  const calls: Record<string, number> = {};
  const record = <T>(name: string, result: T) =>
    vi.fn(async () => {
      calls[name] = (calls[name] ?? 0) + 1;
      return result;
    });

  const savedPage = {
    id: "page-1",
    slug: "a-useful-page",
    spaceId: "space-engineering",
    title: "A useful page",
    summary: "A sufficiently long summary.",
    content: "This content is long enough to pass direct service validation.",
    status: PageStatus.DRAFT,
    isFeatured: false,
    createdById: "user-contributor"
  };

  const findUnique = vi.fn(async () => {
    calls["page.findUnique"] = (calls["page.findUnique"] ?? 0) + 1;
    return options.currentPage;
  });

  const tx = {
    page: {
      findUnique,
      findFirst: record("page.findFirst", null),
      update: record("page.update", savedPage),
      create: record("page.create", savedPage)
    },
    pageRevision: { create: record("pageRevision.create", {}) },
    activityEvent: { create: record("activityEvent.create", {}) },
    tag: { upsert: record("tag.upsert", { id: "tag-1", name: "runbook" }) },
    pageTag: {
      deleteMany: record("pageTag.deleteMany", { count: 0 }),
      createMany: options.failTagLinks
        ? vi.fn(async () => {
            calls["pageTag.createMany"] = (calls["pageTag.createMany"] ?? 0) + 1;
            throw new Error("tag link write failed");
          })
        : record("pageTag.createMany", { count: 1 })
    }
  };

  const database = {
    $transaction: vi.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx))
  };

  return { database, tx, calls };
}

const input = {
  pageId: "page-1",
  spaceSlug: "engineering",
  title: "A useful page",
  summary: "A sufficiently long summary.",
  content: "This content is long enough to pass direct service validation.",
  changeSummary: "Edited by the contributor.",
  tagNames: "runbook",
  isFeatured: false
};

const actor = {
  id: "user-contributor",
  name: "Casey Contributor",
  workspaceRole: WorkspaceRole.MEMBER
};

const space = {
  id: "space-engineering",
  slug: "engineering",
  members: [{ userId: "user-contributor", role: "CONTRIBUTOR" as const }]
};

/** The page as the pre-transaction read sees it: in the space the caller named. */
const preflightPage = {
  id: "page-1",
  spaceId: "space-engineering",
  status: PageStatus.DRAFT,
  createdById: "user-contributor",
  revisions: [{ versionNumber: 3 }]
};

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(queries, "findActorById").mockResolvedValue(actor as never);
  vi.spyOn(queries, "findSpaceBySlug").mockResolvedValue(space as never);
  vi.spyOn(queries, "findPageById").mockResolvedValue(preflightPage as never);
});

describe("savePage write path", () => {
  it("rejects a page whose stored space changed between the preflight read and the transaction, without writing anything", async () => {
    // Time-of-check/time-of-use. The preflight read saw the page in the space the
    // caller named; by the time the transaction opened, the stored page belongs to
    // another space. The re-read inside the transaction is the authoritative one.
    const movedPage = { ...preflightPage, spaceId: "space-sales" };
    const { database, tx, calls } = writeClient({ currentPage: movedPage });

    await expect(savePage("user-contributor", input, database as never)).rejects.toBeInstanceOf(ForbiddenError);

    expect(database.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.page.findUnique).toHaveBeenCalledTimes(1);
    // The point of the test: the rejection happened before any write.
    expect(tx.page.update).not.toHaveBeenCalled();
    expect(tx.page.create).not.toHaveBeenCalled();
    expect(tx.pageRevision.create).not.toHaveBeenCalled();
    expect(tx.activityEvent.create).not.toHaveBeenCalled();
    expect(tx.tag.upsert).not.toHaveBeenCalled();
    expect(tx.pageTag.deleteMany).not.toHaveBeenCalled();
    expect(tx.pageTag.createMany).not.toHaveBeenCalled();
    expect(Object.keys(calls)).toEqual(["page.findUnique"]);
  });

  it("keeps tag links inside the save transaction, so a failing link write rejects the whole callback", async () => {
    const { database, tx } = writeClient({ currentPage: preflightPage, failTagLinks: true });

    await expect(savePage("user-contributor", input, database as never)).rejects.toThrow("tag link write failed");

    // Every write reached the transaction client, never the module-level prisma
    // client, so a real database rolls all of them back together.
    expect(tx.page.update).toHaveBeenCalledTimes(1);
    expect(tx.pageRevision.create).toHaveBeenCalledTimes(1);
    expect(tx.activityEvent.create).toHaveBeenCalledTimes(1);
    expect(tx.tag.upsert).toHaveBeenCalledTimes(1);
    expect(tx.pageTag.createMany).toHaveBeenCalledTimes(1);
    // The failure propagates out of $transaction rather than being swallowed.
    await expect(database.$transaction.mock.results[0]?.value).rejects.toThrow("tag link write failed");
  });

  it("upserts tags on the transaction client using the compound unique key", async () => {
    const { database, tx } = writeClient({ currentPage: preflightPage });

    await expect(savePage("user-contributor", input, database as never)).resolves.toMatchObject({
      id: "page-1",
      spaceSlug: "engineering"
    });

    expect(tx.tag.upsert).toHaveBeenCalledWith({
      where: { spaceId_name: { spaceId: "space-engineering", name: "runbook" } },
      update: {},
      create: expect.objectContaining({ spaceId: "space-engineering", name: "runbook" })
    });
    // Links are replaced, not appended: delete then createMany, both on tx.
    expect(tx.pageTag.deleteMany).toHaveBeenCalledWith({ where: { pageId: "page-1" } });
    expect(tx.pageTag.createMany).toHaveBeenCalledWith({
      data: [{ pageId: "page-1", tagId: "tag-1" }]
    });
  });
});
