import type { Firestore } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listSavedRecords,
  saveRecord,
  unsaveRecord,
} from "@backend/services/savedList.ts";
import { listLiveRecordIds } from "@backend/services/map.ts";
import type * as MapService from "@backend/services/map.ts";

vi.mock("@backend/services/map.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof MapService>();
  return {
    ...actual,
    listLiveRecordIds: vi.fn<typeof listLiveRecordIds>(),
  };
});

const liveId = "7A21-6495";
const deletedId = "7A21-6496";

function firestore(options: {
  list?: { exists: boolean; data?: unknown };
  tree?: { exists: boolean; deletedAt?: string };
}) {
  const sets: unknown[] = [];
  const listDoc = {
    get: vi.fn<() => Promise<{ exists: boolean; data: () => unknown }>>(() =>
      Promise.resolve({
        exists: options.list?.exists ?? false,
        data: () => options.list?.data,
      }),
    ),
    set: vi.fn<(data: unknown) => Promise<void>>((data: unknown) => {
      sets.push(data);
      return Promise.resolve();
    }),
  };
  const treeDoc = {
    path: "trees/x",
  };
  const db = {
    collection: (name: string) => ({
      doc: () => (name === "savedLists" ? listDoc : treeDoc),
    }),
    runTransaction: (
      fn: (transaction: {
        get: () => Promise<unknown>;
        set: (ref: unknown, data: unknown) => void;
      }) => Promise<unknown>,
    ) =>
      fn({
        get: () =>
          Promise.resolve({
            exists: options.tree?.exists ?? false,
            data: () =>
              options.tree?.exists
                ? {
                    addressKey: "a".repeat(64),
                    address: "62 Phila St",
                    lat: 43.079,
                    lng: -73.784,
                    treeNumber: 1,
                    status: "requested",
                    recordInformation: {
                      createdAt: "2026-01-01T00:00:00.000Z",
                    },
                    ...(options.tree.deletedAt
                      ? { deletedAt: options.tree.deletedAt }
                      : {}),
                  }
                : undefined,
          }),
        set: (_ref, data) => {
          sets.push(data);
        },
      }),
  } as unknown as Firestore;
  return { db, listDoc, sets };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listSavedRecords", () => {
  it("returns an empty list when the account has no document", async () => {
    const { db } = firestore({ list: { exists: false } });
    await expect(listSavedRecords(db, "member")).resolves.toEqual([]);
    expect(listLiveRecordIds).not.toHaveBeenCalled();
  });

  it("keeps only live ids and drops duplicates and bad documents", async () => {
    vi.mocked(listLiveRecordIds).mockResolvedValue([liveId]);
    const { db } = firestore({
      list: { exists: true, data: { recordIds: [liveId, liveId, deletedId] } },
    });
    await expect(listSavedRecords(db, "member")).resolves.toEqual([liveId]);
    expect(listLiveRecordIds).toHaveBeenCalledExactlyOnceWith(db, [
      liveId,
      deletedId,
    ]);

    const bad = firestore({
      list: { exists: true, data: { recordIds: "nope" } },
    });
    vi.mocked(listLiveRecordIds).mockClear();
    await expect(listSavedRecords(bad.db, "member")).resolves.toEqual([]);
    expect(listLiveRecordIds).not.toHaveBeenCalled();
  });
});

describe("saveRecord", () => {
  it("adds a live record", async () => {
    const { db, sets } = firestore({ tree: { exists: true } });
    await expect(saveRecord(db, "member", liveId)).resolves.toEqual({
      id: liveId,
      saved: true,
    });
    expect(sets).toHaveLength(1);
  });

  it("refuses a missing or deleted record", async () => {
    const missing = firestore({ tree: { exists: false } });
    await expect(
      saveRecord(missing.db, "member", liveId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const deleted = firestore({
      tree: { exists: true, deletedAt: "2026-01-01T00:00:00.000Z" },
    });
    await expect(
      saveRecord(deleted.db, "member", liveId),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

it("removes an id without reading the tree", async () => {
  const { db, listDoc } = firestore({});
  await expect(unsaveRecord(db, "member", liveId)).resolves.toEqual({
    id: liveId,
    saved: false,
  });
  expect(listDoc.set).toHaveBeenCalledOnce();
});
