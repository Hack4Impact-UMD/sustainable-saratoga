import { type } from "arktype";
import { describe, expect, it } from "vitest";
import { savedListDocument } from "@common/savedList.ts";

describe("savedListDocument", () => {
  it("accepts a list of record ids", () => {
    expect(savedListDocument({ recordIds: ["7A21-6495"] })).toEqual({
      recordIds: ["7A21-6495"],
    });
  });

  it("rejects unknown keys and invalid ids", () => {
    expect(savedListDocument({ recordIds: ["nope"], uid: "x" })).toBeInstanceOf(
      type.errors,
    );
  });
});
