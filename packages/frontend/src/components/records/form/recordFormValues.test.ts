import { describe, expect, it } from "vitest";
import {
  contactErrors,
  emptyRecordFormValues,
  parseFormAddress,
} from "@frontend/components/records/form/recordFormValues.ts";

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

describe("contactErrors", () => {
  const typed = (email: string, phone: string) => ({
    ...emptyRecordFormValues,
    email,
    phone,
  });

  it("accepts blank and well-formed contacts", () => {
    expect(contactErrors(emptyRecordFormValues, typed("", ""))).toEqual({});
    expect(
      contactErrors(
        emptyRecordFormValues,
        typed("host@example.org", "(518) 555-0123"),
      ),
    ).toEqual({});
  });

  it("flags a malformed email and phone", () => {
    expect(
      contactErrors(emptyRecordFormValues, typed("not-an-email", "abc")),
    ).toEqual({
      email: "Enter a full email address, like name@example.org.",
      phone: "Enter a phone number with area code, like 518-555-0123.",
    });
    expect(
      contactErrors(emptyRecordFormValues, typed("", "555-0123")),
    ).toHaveProperty("phone");
  });

  it("leaves unchanged imported values alone", () => {
    const imported = typed("see notes", "call office");
    expect(contactErrors(imported, imported)).toEqual({});
  });
});
