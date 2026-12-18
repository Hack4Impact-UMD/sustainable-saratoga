import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "@frontend/lib/formatDate.ts";

describe("formatDate", () => {
  it("formats a calendar date in UTC", () => {
    expect(formatDate("2026-09-14")).toBe("Sep 14, 2026");
  });

  it("returns null for empty values and passes through unparseable ones", () => {
    expect(formatDate(null)).toBeNull();
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });
});

describe("formatDateTime", () => {
  it("formats an ISO timestamp in UTC", () => {
    const formatted = formatDateTime("2026-12-04T19:11:00.000Z")?.replaceAll(
      "\u202f",
      " ",
    );
    expect(formatted).toBe("Dec 4, 2026, 7:11 PM");
  });

  it("returns null for empty values and passes through unparseable ones", () => {
    expect(formatDateTime(null)).toBeNull();
    expect(formatDateTime("nope")).toBe("nope");
  });
});
