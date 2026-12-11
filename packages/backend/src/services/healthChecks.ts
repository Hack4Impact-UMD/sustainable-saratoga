import { TRPCError } from "@trpc/server";
import type { Firestore } from "firebase-admin/firestore";
import { healthCheckDocument } from "@repo/common";
import type { AddHealthCheckInput, SavedHealthCheck } from "@repo/common";
import { requireActiveAssignee } from "@backend/services/records.ts";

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
  return checks.docs
    .map((check) => healthCheckDocument.assert(check.data()))
    .sort(newestFirst);
}

/** Adds a check to the record's history. Earlier checks are never touched. */
export function addHealthCheck(
  db: Firestore,
  actorUid: string,
  { recordId, photo, notes, ...input }: AddHealthCheckInput,
): Promise<SavedHealthCheck> {
  const tree = db.collection("trees").doc(recordId);
  return db.runTransaction(async (transaction) => {
    const record = await transaction.get(tree);
    if (!record.exists) throw recordNotFound();
    await requireActiveAssignee(
      db,
      transaction,
      input.checkedByUid,
      "Choose an active member for Checked by.",
    );

    const ref = tree.collection("healthChecks").doc();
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
