import { type } from "arktype";
import { treeRecordId } from "@common/record.ts";

/** Stored at savedLists/{uid}. A missing document means an empty list. */
export const savedListDocument = type({
  "+": "reject",
  recordIds: treeRecordId.array(),
});
export type SavedListDocument = typeof savedListDocument.infer;
