import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { listLiveRecordIds } from "@backend/services/map.ts";

const timestamp = "2026-01-01T00:00:00.000Z";

function snapshot(id: string, data?: Record<string, unknown>) {
  return {
    id,
    exists: data !== undefined,
    data: () => data,
  };
}

const live = {
  addressKey: "a".repeat(64),
  address: "62 Phila St",
  lat: 43.079,
  lng: -73.784,
  treeNumber: 1,
  status: "requested",
  recordInformation: { createdAt: timestamp },
};

describe("listLiveRecordIds", () => {
  it("skips the read when there are no ids", async () => {
    const getAll = vi.fn<() => void>();
    const db = {
      getAll,
      collection: vi.fn<() => void>(),
    } as unknown as Firestore;
    await expect(listLiveRecordIds(db, [])).resolves.toEqual([]);
    expect(getAll).not.toHaveBeenCalled();
  });

  it("returns only documents that are live map records", async () => {
    const db = {
      collection: () => ({ doc: (id: string) => ({ id }) }),
      getAll: vi.fn<() => Promise<unknown>>(() =>
        Promise.resolve([
          snapshot("7A21-6495", live),
          snapshot("7A21-6496", { ...live, deletedAt: timestamp }),
          snapshot("7A21-6497", { address: "bad" }),
          snapshot("7A21-6498"),
        ]),
      ),
    } as unknown as Firestore;

    await expect(
      listLiveRecordIds(db, [
        "7A21-6495",
        "7A21-6496",
        "7A21-6497",
        "7A21-6498",
      ]),
    ).resolves.toEqual(["7A21-6495"]);
  });
});
