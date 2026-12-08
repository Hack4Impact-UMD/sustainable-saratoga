import { describe, expect, it } from "vitest";
import { parseFormAddress } from "@frontend/components/records/form/recordFormValues.ts";

describe("parseFormAddress", () => {
  it("keeps commas inside the street", () => {
    expect(
      parseFormAddress("62 Phila St, Apt 2, Saratoga Springs, NY"),
    ).toEqual({
      address: "62 Phila St, Apt 2",
      city: "Saratoga Springs",
      state: "NY",
    });
  });

  it("falls back to Saratoga Springs, NY for a missing or blank locality", () => {
    const fallback = { city: "Saratoga Springs", state: "NY" };
    expect(parseFormAddress("62 Phila St")).toEqual({
      address: "62 Phila St",
      ...fallback,
    });
    expect(parseFormAddress("62 Phila St, ")).toEqual({
      address: "62 Phila St",
      ...fallback,
    });
    expect(parseFormAddress(" , ")).toEqual({ address: "", ...fallback });
  });

  it("reads a two-part address as street and city", () => {
    expect(parseFormAddress("62 Phila St, Ballston Spa")).toEqual({
      address: "62 Phila St",
      city: "Ballston Spa",
      state: "NY",
    });
  });
});
