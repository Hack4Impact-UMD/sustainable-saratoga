import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RecordForm } from "@frontend/components/records/form/RecordForm.tsx";
import {
  emptyRecordFormValues,
  recordToFormValues,
} from "@frontend/components/records/form/recordFormValues.ts";
import type {
  RecordFormErrors,
  RecordFormValues,
} from "@frontend/components/records/form/recordFormValues.ts";
import { useRecordForm } from "@frontend/components/records/form/useRecordForm.ts";
import type { TreeRecord } from "@repo/common";
import { getSampleRecord } from "@frontend/lib/sampleRecords.ts";

function TestRecordForm({
  initialValues = emptyRecordFormValues,
  record,
  errors,
}: {
  initialValues?: RecordFormValues;
  record?: TreeRecord;
  errors?: RecordFormErrors;
}) {
  const form = useRecordForm(initialValues);
  return (
    <>
      <output data-testid="changed-count">{form.changedCount}</output>
      <RecordForm form={form} record={record} errors={errors} />
    </>
  );
}

describe("RecordForm", () => {
  afterEach(cleanup);

  it("renders the E1 sections and fields, including automatic record information", () => {
    const record = getSampleRecord("maple-ln");
    if (!record) throw new Error("Sample record not found");

    render(
      <TestRecordForm
        initialValues={recordToFormValues(record)}
        record={record}
      />,
    );

    for (const section of [
      "Status & assignment",
      "Location",
      "Contacts",
      "Site assessment",
      "Planting preparation",
      "Tree details",
      "Photos (6)",
      "Event & planting details",
      "Record information",
    ]) {
      expect(
        screen.getByRole("heading", {
          name:
            section === "Record information" ? /Record information/ : section,
        }),
      ).toBeInTheDocument();
    }

    expect(screen.getByRole("combobox", { name: "Status" })).toHaveAttribute(
      "aria-required",
      "true",
    );
    expect(
      screen.getByRole("button", { name: /^Responsible member: / }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Address")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Location description & landmarks"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: "DPW or private" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Tree host name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Phone")).toHaveAttribute("type", "tel");
    expect(
      screen.getByRole("radiogroup", { name: "Property owner" }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Tree lawn / right-of-way space"),
    ).toBeInTheDocument();
    expect(screen.getByText("ft")).toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: "Placement if not in ROW" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: "Exposure (energy-savings direction)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Other answer" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Preparation required")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Next steps / general notes"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: "Planting spot flagged" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Species: / }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Cultivar")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add photos" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Event" })).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Event Year" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Tree Toga number")).toBeInTheDocument();
    expect(screen.getByLabelText("Planting date")).toHaveAttribute(
      "type",
      "date",
    );
    expect(screen.getByLabelText("Planted by")).toBeInTheDocument();
    expect(screen.getByText("Automatic")).toBeInTheDocument();
  });

  it("updates controls and exposes errors on grouped choices", () => {
    render(
      <TestRecordForm
        errors={{
          ownership: "Choose an ownership type",
          wireConflict: "Choose a wire conflict option",
        }}
      />,
    );

    const ownership = screen.getByRole("radiogroup", {
      name: "DPW or private",
    });
    expect(ownership).toHaveAttribute("aria-invalid", "true");
    const ownershipErrorId = ownership.getAttribute("aria-describedby");
    if (!ownershipErrorId) throw new Error("Missing ownership error link");
    expect(document.getElementById(ownershipErrorId)).toHaveTextContent(
      "Choose an ownership type",
    );

    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "7 Lincoln Ave" },
    });
    expect(screen.getByTestId("changed-count")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("radio", { name: "DPW-controlled" }));
    expect(screen.getByTestId("changed-count")).toHaveTextContent("2");

    fireEvent.change(screen.getByRole("textbox", { name: "Other answer" }), {
      target: { value: "Tree near overhead line" },
    });
    expect(screen.getByTestId("changed-count")).toHaveTextContent("3");

    const wireGroup = screen.getByRole("radiogroup", { name: "Wire conflict" });
    expect(wireGroup).toHaveAttribute("aria-invalid", "true");
    expect(
      within(wireGroup).getByRole("textbox", { name: "Other answer" }),
    ).toHaveAttribute("aria-invalid", "true");
  });

  it("opens Contacts when it shows an error, even after it was closed", () => {
    const { rerender } = render(<TestRecordForm />);
    fireEvent.click(screen.getByRole("button", { name: "Contacts" }));
    expect(
      screen.queryByRole("textbox", { name: /^Email/ }),
    ).not.toBeInTheDocument();

    rerender(<TestRecordForm errors={{ email: "Enter a full email" }} />);

    expect(screen.getByRole("textbox", { name: /^Email/ })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("opens Location when the map slot shows an error", () => {
    function WithMapSlot({ locationError }: { locationError: boolean }) {
      const form = useRecordForm(emptyRecordFormValues);
      return (
        <RecordForm
          form={form}
          mapSlot={<p>Pin map</p>}
          locationError={locationError}
        />
      );
    }
    const { rerender } = render(<WithMapSlot locationError={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Location" }));
    expect(screen.queryByText("Pin map")).not.toBeInTheDocument();

    rerender(<WithMapSlot locationError />);

    expect(screen.getByText("Pin map")).toBeInTheDocument();
  });

  it("keeps the photo picker mounted while Photos is closed", () => {
    render(<TestRecordForm />);
    const input = screen.getByTestId("photo-file-input");
    fireEvent.click(screen.getByRole("button", { name: "Photos" }));
    expect(screen.getByTestId("photo-file-input")).toBe(input);
  });

  it("preserves a preset wire conflict when the Other answer receives focus", () => {
    render(
      <TestRecordForm
        initialValues={{
          ...emptyRecordFormValues,
          wireConflict: "Wire conflict",
        }}
      />,
    );

    const otherAnswer = screen.getByRole("textbox", { name: "Other answer" });
    fireEvent.focus(otherAnswer);

    expect(otherAnswer).toHaveValue("Wire conflict");
    expect(screen.getByTestId("changed-count")).toHaveTextContent("0");
  });
});
