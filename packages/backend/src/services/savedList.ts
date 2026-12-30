import { type } from "arktype";
import { TRPCError } from "@trpc/server";
import { FieldValue } from "firebase-admin/firestore";
import type { Firestore } from "firebase-admin/firestore";
import { savedListDocument } from "@repo/common";
import { isLiveTree, listLiveRecordIds } from "@backend/services/map.ts";

function listRef(db: Firestore, uid: string) {
  return db.collection("savedLists").doc(uid);
}

function readRecordIds(data: unknown): string[] {
  if (
    typeof data !== "object" ||
    data === null ||
    !("recordIds" in data) ||
    !Array.isArray(data.recordIds)
  ) {
    return [];
  }
  const parsed = savedListDocument(data);
  if (parsed instanceof type.errors) return [];
  return [...new Set(parsed.recordIds)];
}

/** Live saved ids for one account. Deleted records stay stored but are hidden. */
export async function listSavedRecords(
  db: Firestore,
  uid: string,
): Promise<string[]> {
  const snapshot = await listRef(db, uid).get();
  if (!snapshot.exists) return [];
  const ids = readRecordIds(snapshot.data());
  if (ids.length === 0) return [];
  return listLiveRecordIds(db, ids);
}

/** Adds a live record to the caller's list. Repeating the save is harmless. */
export function saveRecord(
  db: Firestore,
  uid: string,
  id: string,
): Promise<{ id: string; saved: true }> {
  const treeRef = db.collection("trees").doc(id);
  const ref = listRef(db, uid);
  return db.runTransaction(async (transaction) => {
    const tree = await transaction.get(treeRef);
    if (!tree.exists || !isLiveTree(tree.data())) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Record not found." });
    }
    transaction.set(
      ref,
      { recordIds: FieldValue.arrayUnion(id) },
      { merge: true },
    );
    return { id, saved: true as const };
  });
}

/** Removes a record from the caller's list, even if the tree was deleted. */
export async function unsaveRecord(
  db: Firestore,
  uid: string,
  id: string,
): Promise<{ id: string; saved: false }> {
  await listRef(db, uid).set(
    { recordIds: FieldValue.arrayRemove(id) },
    { merge: true },
  );
  return { id, saved: false };
}
