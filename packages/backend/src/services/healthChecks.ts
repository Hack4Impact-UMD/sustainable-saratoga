import { TRPCError } from "@trpc/server";
import type { Firestore } from "firebase-admin/firestore";
import { healthCheckDocument, treeDocument } from "@repo/common";
import type { AddHealthCheckInput, SavedHealthCheck } from "@repo/common";
import {
  requireActiveAssignee,
  requireLiveRecord,
} from "@backend/services/records.ts";

const recordNotFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Record not found." });

/** Visit day first; checks from the same day by when they were saved. */
function newestFirst(a: SavedHealthCheck, b: SavedHealthCheck) {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

export async function listHealthChecks(
  db: Firestore,
  recordId: string,
): Promise<SavedHealthCheck[]> {
  const tree = db.collection("trees").doc(recordId);
  const [record, checks] = await Promise.all([
    tree.get(),
    tree.collection("healthChecks").get(),
  ]);
  if (!record.exists) throw recordNotFound();
  requireLiveRecord(treeDocument.assert(record.data()));
  return checks.docs
    .map((check) => healthCheckDocument.assert(check.data()))
    .sort(newestFirst);
}

/** Adds a check to the record's history. Earlier checks are never touched. */
export function addHealthCheck(
  db: Firestore,
  actorUid: string,
  { recordId, id, photo, notes, ...input }: AddHealthCheckInput,
): Promise<SavedHealthCheck> {
  const tree = db.collection("trees").doc(recordId);
  const ref = tree.collection("healthChecks").doc(id);
  return db.runTransaction(async (transaction) => {
    const [record, existing] = await Promise.all([
      transaction.get(tree),
      transaction.get(ref),
    ]);
    if (!record.exists) throw recordNotFound();
    requireLiveRecord(treeDocument.assert(record.data()));
    if (existing.exists) {
      const saved = healthCheckDocument.assert(existing.data());
      if (saved.createdBy === actorUid) return saved;
      throw new TRPCError({
        code: "CONFLICT",
        message: "This check was already saved.",
      });
    }
    await requireActiveAssignee(
      db,
      transaction,
      input.checkedByUid,
      "Choose an active member for Checked by.",
    );

    const check = healthCheckDocument.assert({
      ...input,
      id: ref.id,
      photo: photo ?? null,
      notes: notes ?? null,
      createdAt: new Date().toISOString(),
      createdBy: actorUid,
    });
    transaction.create(ref, check);
    return check;
  });
}
