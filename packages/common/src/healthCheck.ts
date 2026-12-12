import { type } from "arktype";
import { nonEmptyTrimmed } from "@common/fields.ts";
import { memberUid, treeRecordId } from "@common/record.ts";

/**
 * "Pruning done" choices until the Customize Record Form setup stores its own.
 * Saved checks keep the text they were saved with, so renaming an option
 * later doesn't change history.
 */
export const DEFAULT_PRUNING_OPTIONS = [
  "Remove dead branches",
  "Remove lower branches",
  "Trim tree",
  "None",
] as const;

/** Means no pruning was done, so it can't be combined with other choices. */
export const NO_PRUNING = "None";

/** A check's photo is stored in its own document, like record photos. */
export const MAX_CHECK_PHOTO_BYTES = 800_000;
export const MAX_CHECK_NOTES_LENGTH = 2000;

/** A calendar day, "2026-09-14". */
const checkDate = type(/^\d{4}-\d{2}-\d{2}$/).narrow((value, ctx) => {
  const day = new Date(`${value}T00:00Z`);
  return (
    (Number.isFinite(day.getTime()) && day.toISOString().startsWith(value)) ||
    ctx.mustBe("a real date")
  );
});

const pruningDone = nonEmptyTrimmed
  .to("string <= 60")
  .array()
  .moreThanLength(0)
  .narrow(
    (choices, ctx) =>
      (new Set(choices).size === choices.length &&
        (!choices.includes(NO_PRUNING) || choices.length === 1)) ||
      ctx.mustBe(`distinct choices, with "${NO_PRUNING}" on its own`),
  );

const checkPhoto = type(/^data:image\/(jpeg|png|webp);base64,/).narrow(
  (src, ctx) =>
    src.length <= MAX_CHECK_PHOTO_BYTES || ctx.mustBe("a photo under 800 KB"),
);

const checkNotes = type("string.trim")
  .to(`string <= ${MAX_CHECK_NOTES_LENGTH}`)
  .pipe((notes) => notes || null);

export const addHealthCheckInput = type({
  "+": "reject",
  /** Made by the browser, so a replayed offline save can't add the check twice. */
  id: "string.uuid",
  recordId: treeRecordId,
  date: checkDate,
  checkedByUid: memberUid,
  pruning: pruningDone,
  "photo?": checkPhoto.or("null"),
  "notes?": checkNotes.or("null"),
});
export type AddHealthCheckInput = typeof addHealthCheckInput.infer;

export const listHealthChecksInput = type({
  "+": "reject",
  recordId: treeRecordId,
});

/** Stored at trees/{recordId}/healthChecks/{id}. Checks are only ever added. */
export const healthCheckDocument = type({
  "+": "reject",
  id: "string >= 1",
  date: checkDate,
  checkedByUid: memberUid,
  pruning: "string[]",
  photo: "string | null",
  notes: "string | null",
  createdAt: "string.date.iso",
  createdBy: memberUid,
});
export type SavedHealthCheck = typeof healthCheckDocument.infer;
