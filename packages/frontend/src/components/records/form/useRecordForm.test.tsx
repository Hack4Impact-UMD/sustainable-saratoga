import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { emptyRecordFormValues } from "@frontend/components/records/form/recordFormValues.ts";
import type { FormPhoto } from "@frontend/components/records/form/recordFormValues.ts";
import { useRecordForm } from "@frontend/components/records/form/useRecordForm.ts";

describe("useRecordForm changed count", () => {
  it("counts changed fields, groups species with its Latin name, and resets when values are restored", () => {
    const initialValues = { ...emptyRecordFormValues };
    const { result } = renderHook(() => useRecordForm(initialValues));

    expect(result.current.changedCount).toBe(0);

    act(() => {
      result.current.setFields({
        status: "approved",
        species: "Red maple",
        scientificName: "Acer rubrum",
      });
    });
    expect(result.current.changedCount).toBe(2);

    act(() => result.current.setField("status", initialValues.status));
    expect(result.current.changedCount).toBe(1);

    act(() => {
      result.current.setFields({ species: null, scientificName: null });
    });
    expect(result.current.changedCount).toBe(0);
  });

  it("counts photo changes once, including changes to a photo date", () => {
    const initialValues = { ...emptyRecordFormValues };
    const { result } = renderHook(() => useRecordForm(initialValues));
    const photo: FormPhoto = {
      src: "/tree.jpg",
      caption: "Tree",
      takenAt: "2026-09-14",
    };

    act(() => result.current.setField("photos", [photo]));
    expect(result.current.changedCount).toBe(1);

    act(() =>
      result.current.setField("photos", [{ ...photo, takenAt: "2026-09-15" }]),
    );
    expect(result.current.changedCount).toBe(1);

    act(() => result.current.setField("photos", initialValues.photos));
    expect(result.current.changedCount).toBe(0);
  });
});
