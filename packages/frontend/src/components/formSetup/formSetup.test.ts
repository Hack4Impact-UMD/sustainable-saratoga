import { describe, expect, it } from "vitest";
import {
  blankField,
  changeCount,
  errorCount,
  fieldCountLabel,
  placeholderAnswerCount,
  seedFormSetup,
  typeChangeKeepsAnswers,
  validateSetup,
} from "@frontend/components/formSetup/formSetup.ts";
import type { SetupField } from "@frontend/components/formSetup/formSetup.ts";

function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`Nothing at ${index}`);
  return item;
}

function field(
  setup: ReturnType<typeof seedFormSetup>,
  id: string,
): SetupField {
  const found = setup.sections
    .flatMap((section) => section.fields)
    .find((f) => f.id === id);
  if (!found) throw new Error(`No field ${id}`);
  return found;
}

describe("seedFormSetup", () => {
  it("starts from today's record form with no problems", () => {
    const setup = seedFormSetup();

    expect(setup.sections.map((section) => section.title)).toEqual([
      "Status & assignment",
      "Location",
      "Contacts",
      "Site assessment",
      "Planting preparation",
      "Tree details",
      "Photos",
      "Event & planting details",
      "Pruning & health checks",
    ]);
    expect(errorCount(validateSetup(setup))).toBe(0);
  });
});

describe("validateSetup", () => {
  it("reports blank labels, repeated choices and a reversed range", () => {
    const setup = seedFormSetup();
    const section = at(setup.sections, 1);
    const choice = blankField({
      id: "choice",
      label: "",
      options: ["Oak", "oak", ""],
    });
    const number = blankField({
      id: "size",
      label: "Size",
      type: "number",
      min: "9",
      max: "2",
    });
    section.fields.push(choice, number);

    const errors = validateSetup(setup);

    expect(errors.fields.choice).toEqual({
      label: "Add a label",
      options: {
        1: "“oak” is already an option.",
        2: "Add a choice or remove it.",
      },
    });
    expect(errors.fields.size).toEqual({
      range: "Min can't be more than Max.",
    });
  });

  it("reports blank section titles and repeated status labels", () => {
    const setup = seedFormSetup();
    at(setup.sections, 2).title = " ";
    setup.statuses.push({ id: "extra", label: "planted", color: "#3fb8af" });

    const errors = validateSetup(setup);

    expect(errors.sections[at(setup.sections, 2).id]).toBe(
      "Add a section title",
    );
    expect(errors.statuses.extra).toBe("Each status needs a different label.");
  });
});

describe("changeCount", () => {
  it("counts each edited, moved or added field once", () => {
    const saved = seedFormSetup();
    const draft = structuredClone(saved);
    expect(changeCount(saved, draft)).toBe(0);

    field(draft, "status").guidance = "New guidance";
    at(draft.statuses, 0).color = "#e06b5f";
    expect(changeCount(saved, draft)).toBe(1);

    at(at(draft.sections, 2).fields, 0).label = "Renamed";
    expect(changeCount(saved, draft)).toBe(2);

    at(draft.sections, 1).fields.push(blankField({ label: "New" }));
    expect(changeCount(saved, draft)).toBe(3);
  });
});

describe("answers", () => {
  it("keeps answers only for compatible type changes", () => {
    expect(typeChangeKeepsAnswers("short", "paragraph")).toBe(true);
    expect(typeChangeKeepsAnswers("short", "number")).toBe(false);
    expect(typeChangeKeepsAnswers("yesNo", "single")).toBe(true);
  });

  it("has no answers for fields added in this session", () => {
    const saved = seedFormSetup();
    expect(placeholderAnswerCount(saved, "status")).toBeGreaterThan(0);
    expect(placeholderAnswerCount(saved, "new-field")).toBe(0);
  });

  it("labels field and hidden counts", () => {
    const setup = seedFormSetup();
    const section = at(setup.sections, 3);
    at(section.fields, 0).hidden = true;
    expect(fieldCountLabel(section)).toBe(
      `${section.fields.length} fields · 1 hidden`,
    );
  });
});
