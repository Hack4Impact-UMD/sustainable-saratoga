import { type } from "arktype";
import { describe, expect, it } from "vitest";
import {
  MAX_CHECK_PHOTO_BYTES,
  addHealthCheckInput,
} from "@common/healthCheck.ts";

const valid = {
  id: "0b6d7a0e-7c2f-4f39-9a51-2f0d3c8e5b14",
  recordId: "7A21-6495",
  date: "2026-09-14",
  checkedByUid: "member-1",
  pruning: ["Remove dead branches", "Trim tree"],
};

describe("addHealthCheckInput", () => {
  it("accepts a check and tidies the notes", () => {
    expect(
      addHealthCheckInput({ ...valid, notes: "  Looks healthy " }),
    ).toEqual({ ...valid, notes: "Looks healthy" });
    expect(addHealthCheckInput({ ...valid, notes: "   " })).toMatchObject({
      notes: null,
    });
    expect(
      addHealthCheckInput({ ...valid, pruning: ["None"], photo: null }),
    ).not.toBeInstanceOf(type.errors);
  });

  it.each([
    ["no pruning choice", { pruning: [] }],
    ["a repeated choice", { pruning: ["Trim tree", "Trim tree"] }],
    ["None with other work", { pruning: ["None", "Trim tree"] }],
    ["a blank choice", { pruning: ["  "] }],
    ["an impossible date", { date: "2026-02-30" }],
    ["a month past 12", { date: "2026-13-01" }],
    ["a day past 31", { date: "2026-09-32" }],
    ["a check ID that isn't a UUID", { id: "check-1" }],
    ["a date with a time", { date: "2026-09-14T10:00:00Z" }],
    ["a bad record ID", { recordId: "../trees" }],
    ["a photo that isn't an image", { photo: "https://example.com/a.jpg" }],
    [
      "an oversized photo",
      {
        photo: `data:image/jpeg;base64,${"A".repeat(MAX_CHECK_PHOTO_BYTES)}`,
      },
    ],
    ["notes that are too long", { notes: "x".repeat(2001) }],
    ["an unknown field", { inspector: "Pat" }],
  ])("rejects %s", (_name, change) => {
    expect(addHealthCheckInput({ ...valid, ...change })).toBeInstanceOf(
      type.errors,
    );
  });
});
