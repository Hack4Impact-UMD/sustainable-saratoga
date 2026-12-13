import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it, vi } from "vitest";
import { restoreTreeRecord } from "@backend/services/records.ts";

const id = "7A21-6495";
const addressKey = "a".repeat(64);
const timestamp = "2026-12-04T19:11:00.000Z";
const deleted = {
  id,
  addressKey,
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

describe("restoreTreeRecord", () => {
  it("reads the tree and address group before writing", async () => {
    const ops: string[] = [];
    const treeRef = { path: `trees/${id}` };
    const groupRef = { path: `treeAddresses/${addressKey}` };
    const transaction = {
      get: vi.fn<(ref: { path: string }) => Promise<unknown>>((ref) => {
        ops.push(`get:${ref.path}`);
        if (ref.path === treeRef.path) {
          return Promise.resolve({ exists: true, data: () => deleted });
        }
        return Promise.resolve({
          exists: true,
          data: () => ({ count: 1, nextTreeNumber: 2 }),
        });
      }),
      update: vi.fn<(ref: { path: string }, data: object) => void>(
        (ref, _data) => {
          ops.push(`update:${ref.path}`);
        },
      ),
    };
    const db = {
      collection(name: string) {
        return {
          doc(_docId: string) {
            return name === "trees" ? treeRef : groupRef;
          },
        };
      },
      runTransaction: (run: (tx: typeof transaction) => Promise<unknown>) =>
        run(transaction),
    } as unknown as Firestore;

    await expect(restoreTreeRecord(db, id)).resolves.toMatchObject({
      id,
      address: "62 Phila St",
      treeCount: 1,
    });
    expect(ops).toEqual([
      `get:${treeRef.path}`,
      `get:${groupRef.path}`,
      `update:${treeRef.path}`,
    ]);
    expect(transaction.update).toHaveBeenCalledTimes(1);
  });
});
