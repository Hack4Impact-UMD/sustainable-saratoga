import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import {
  addHealthCheck,
  listHealthChecks,
} from "@backend/services/healthChecks.ts";

const id = "7A21-6495";
const timestamp = "2026-12-04T19:11:00.000Z";
const deleted = {
  id,
  addressKey: "a".repeat(64),
  address: "62 Phila St",
  city: "Saratoga Springs",
  state: "NY",
  lat: 43.079,
  lng: -73.784,
  status: "requested",
  origin: "requested",
  treeNumber: 1,
  responsibleMemberUid: null,
  photos: [],
  recordInformation: {
    createdAt: timestamp,
    createdBy: "volunteer",
    lastEditedAt: timestamp,
    lastEditedBy: "admin",
  },
  deletedAt: timestamp,
  deletedBy: "Ada Admin",
  deletedByUid: "admin",
};

const storedCheck = {
  id: "prior-check",
  date: "2026-09-14",
  checkedByUid: "volunteer",
  pruning: ["None"],
  photo: null,
  notes: null,
  createdAt: timestamp,
  createdBy: "volunteer",
};

function deletedTreeDb() {
  const treeRef = {
    path: `trees/${id}`,
    get: () => Promise.resolve({ exists: true, data: () => deleted }),
    collection(name: string) {
      return {
        doc(checkId: string) {
          return { path: `trees/${id}/${name}/${checkId}`, id: checkId };
        },
        get: () =>
          Promise.resolve({
            docs: [{ data: () => storedCheck }],
          }),
      };
    },
  };
  const transaction = {
    get: (ref: { path: string }) => {
      if (ref.path === treeRef.path) {
        return Promise.resolve({ exists: true, data: () => deleted });
      }
      return Promise.resolve({ exists: false, data: () => null });
    },
    create: vi.fn<() => void>(() => {
      throw new Error("should not write a check on a deleted tree");
    }),
  };
  const db = {
    collection(name: string) {
      return {
        doc(_docId: string) {
          return name === "trees" ? treeRef : { path: `${name}/${_docId}` };
        },
      };
    },
    runTransaction: (run: (tx: typeof transaction) => Promise<unknown>) =>
      run(transaction),
  } as unknown as Firestore;
  return { db, transaction };
}

describe("health checks on deleted records", () => {
  it("does not list checks for a deleted parent", async () => {
    const { db } = deletedTreeDb();
    await expect(listHealthChecks(db, id)).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Record not found.",
    });
  });

  it("does not add a check to a deleted parent", async () => {
    const { db, transaction } = deletedTreeDb();
    await expect(
      addHealthCheck(db, "volunteer", {
        id: "550e8400-e29b-41d4-a716-446655440000",
        recordId: id,
        date: "2026-09-14",
        checkedByUid: "volunteer",
        pruning: ["None"],
      }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Record not found.",
    });
    expect(transaction.create).not.toHaveBeenCalled();
  });
});
