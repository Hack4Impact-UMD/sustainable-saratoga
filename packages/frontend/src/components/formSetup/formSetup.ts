import { DEFAULT_PRUNING_OPTIONS, NO_PRUNING, treeSpecies } from "@repo/common";
import type { TreeStatus } from "@repo/common";
import { fieldGuidance as g } from "@frontend/components/records/fieldGuidance.ts";
import {
  eventOptions,
  eventYearOptions,
  exposureOptions,
  ifNotInRowOptions,
  ownershipOptions,
  propertyOwnerOptions,
  wireConflictOptions,
} from "@frontend/components/records/form/recordFormOptions.ts";

export type AnswerType =
  | "short"
  | "paragraph"
  | "single"
  | "multiple"
  | "yesNo"
  | "member"
  | "number"
  | "date"
  | "photo";

export type ChoiceDisplay = "radio" | "dropdown" | "searchable";
export type MemberList = "all" | "admins" | "volunteers";

/** Built-in fields: always on the form, with only some settings editable. */
export type FieldLock =
  | "status"
  | "responsible"
  | "address"
  | "checkDate"
  | "checkedBy"
  | "checkPhotos"
  | "pruning"
  | "checkNotes";

export interface SetupField {
  id: string;
  label: string;
  guidance: string;
  type: AnswerType;
  options: string[];
  allowOther: boolean;
  display: ChoiceDisplay;
  memberList: MemberList;
  multiplePeople: boolean;
  unit: string;
  min: string;
  max: string;
  placeholder: string;
  required: boolean;
  hidden: boolean;
  lock?: FieldLock;
}

export interface SetupSection {
  id: string;
  title: string;
  guidance: string;
  hidden: boolean;
  builtIn?: "status" | "checks";
  fields: SetupField[];
}

export interface StatusSetting {
  id: string;
  label: string;
  color: string;
  builtIn?: TreeStatus;
}

export interface FormSetup {
  sections: SetupSection[];
  statuses: StatusSetting[];
}

export const GUIDANCE_MAX = 200;
export const UNTITLED_SECTION = "Untitled section";
export const SHORT_ANSWER_MAX = 100;

export const answerTypeGroups: { label: string; types: AnswerType[] }[] = [
  { label: "Text", types: ["short", "paragraph"] },
  { label: "Choices", types: ["single", "multiple", "yesNo", "member"] },
  { label: "Other", types: ["number", "date", "photo"] },
];

export const answerTypeNames: Record<AnswerType, string> = {
  short: "Short answer",
  paragraph: "Paragraph",
  single: "Single choice",
  multiple: "Select multiple",
  yesNo: "Yes / No",
  member: "Member",
  number: "Number",
  date: "Date",
  photo: "Photo",
};

/** Pin colors offered for statuses, in palette order. */
export const pinPalette = [
  "#4a8bd0",
  "#f2994a",
  "#a88bdb",
  "#8dc53f",
  "#e06b5f",
  "#3fb8af",
  "#f2c94c",
  "#e58bc0",
  "#b88a5e",
  "#a3a9a4",
] as const;

export const builtInStatusLabels: Record<TreeStatus, string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

let nextId = 0;
export function newId(prefix: string): string {
  nextId += 1;
  return `${prefix}-${Date.now().toString(36)}-${nextId}`;
}

export function blankField(overrides: Partial<SetupField> = {}): SetupField {
  return {
    id: newId("field"),
    label: "",
    guidance: "",
    type: "single",
    options: ["Option 1"],
    allowOther: false,
    display: "radio",
    memberList: "all",
    multiplePeople: false,
    unit: "",
    min: "",
    max: "",
    placeholder: "",
    required: false,
    hidden: false,
    ...overrides,
  };
}

function seedField(
  id: string,
  label: string,
  type: AnswerType,
  overrides: Partial<SetupField> = {},
): SetupField {
  return blankField({ id, label, type, options: [], ...overrides });
}

function seedSection(
  id: string,
  title: string,
  fields: SetupField[],
  overrides: Partial<SetupSection> = {},
): SetupSection {
  return { id, title, guidance: "", hidden: false, fields, ...overrides };
}

/**
 * The record form as it is built today, used until the backend stores a setup.
 */
export function seedFormSetup(): FormSetup {
  return {
    statuses: [
      {
        id: "requested",
        label: "Requested",
        color: "#4a8bd0",
        builtIn: "requested",
      },
      {
        id: "possible",
        label: "Possible",
        color: "#f2994a",
        builtIn: "possible",
      },
      {
        id: "approved",
        label: "Approved",
        color: "#a88bdb",
        builtIn: "approved",
      },
      { id: "planted", label: "Planted", color: "#8dc53f", builtIn: "planted" },
    ],
    sections: [
      seedSection(
        "status-assignment",
        "Status & assignment",
        [
          seedField("status", "Status", "single", {
            lock: "status",
            required: true,
            guidance:
              "Where the tree is in the pipeline: Requested, Possible, Approved or Planted.",
          }),
          seedField("responsible", "Responsible member", "member", {
            lock: "responsible",
          }),
        ],
        { builtIn: "status" },
      ),
      seedSection("location", "Location", [
        seedField("address", "Address", "short", {
          lock: "address",
          required: true,
          guidance: g.address,
        }),
        seedField(
          "location-description",
          "Location description & landmarks",
          "paragraph",
          {
            guidance: g.locationDescription,
            placeholder: "e.g. Tree lawn, right of the front walk",
          },
        ),
        seedField("ownership", "DPW or private", "single", {
          guidance: g.ownership,
          options: [...ownershipOptions],
        }),
      ]),
      seedSection("contacts", "Contacts", [
        seedField("tree-host", "Tree host name", "short", {
          guidance: g.treeHost,
        }),
        seedField("email", "Email", "short", { guidance: g.email }),
        seedField("phone", "Phone", "short", { guidance: g.phone }),
        seedField("property-owner", "Property owner", "single", {
          guidance: g.propertyOwner,
          options: [...propertyOwnerOptions],
        }),
      ]),
      seedSection("site-assessment", "Site assessment", [
        seedField("row-space", "Tree lawn / right-of-way space", "number", {
          guidance: g.treeLawnRowSpace,
          unit: "ft",
        }),
        seedField("if-not-in-row", "Placement if not in ROW", "single", {
          guidance: g.ifNotInRow,
          options: [...ifNotInRowOptions],
        }),
        seedField("exposure", "Exposure (energy-savings direction)", "single", {
          guidance: g.exposure,
          options: [...exposureOptions],
          display: "dropdown",
        }),
        seedField("wire-conflict", "Wire conflict", "single", {
          guidance: g.wireConflict,
          options: [...wireConflictOptions],
          allowOther: true,
        }),
        seedField("preparation", "Preparation required", "short", {
          guidance: g.preparationRequired,
        }),
        seedField("notes", "Next steps / general notes", "paragraph", {
          guidance: g.notes,
        }),
      ]),
      seedSection("planting-preparation", "Planting preparation", [
        seedField("spot-flagged", "Planting spot flagged", "yesNo", {
          guidance: g.spotFlagged,
        }),
        seedField("coming-soon-sign", "Coming Soon sign placed", "yesNo", {
          guidance: g.comingSoonSign,
        }),
        seedField("utilities-marked", "Utilities marked", "yesNo", {
          guidance: g.utilitiesMarked,
        }),
        seedField("ready-to-plant", "Ready to plant", "yesNo", {
          guidance: g.readyToPlant,
        }),
      ]),
      seedSection("tree-details", "Tree details", [
        seedField("species", "Species", "single", {
          guidance: g.species,
          options: treeSpecies.map((tree) => tree.species),
          display: "searchable",
        }),
        seedField("cultivar", "Cultivar", "short", {
          guidance: g.cultivar,
          placeholder: "e.g. Red Sunset",
        }),
      ]),
      seedSection("photos", "Photos", [
        seedField("photos", "Photos", "photo", { guidance: "" }),
      ]),
      seedSection("event-planting", "Event & planting details", [
        seedField("event", "Event", "single", {
          guidance: g.event,
          options: [...eventOptions],
          display: "dropdown",
        }),
        seedField("event-year", "Event Year", "single", {
          guidance: g.eventYear,
          options: eventYearOptions(),
          display: "dropdown",
        }),
        seedField("tree-toga-number", "Tree Toga number", "number", {
          guidance: g.treeTogaNumber,
          placeholder: "e.g. 114",
        }),
        seedField("planting-date", "Planting date", "date", {
          guidance: g.plantingDate,
        }),
        seedField("planted-by", "Planted by", "short", {
          guidance: g.plantedBy,
          placeholder: "e.g. Sustainable Saratoga",
        }),
      ]),
      seedSection(
        "checks",
        "Pruning & health checks",
        [
          seedField("check-date", "Date", "date", {
            lock: "checkDate",
            required: true,
          }),
          seedField("checked-by", "Checked by", "member", {
            lock: "checkedBy",
            required: true,
            guidance: g.checkedBy,
          }),
          seedField("check-photos", "Photos", "photo", { lock: "checkPhotos" }),
          seedField("pruning", "Pruning done", "multiple", {
            lock: "pruning",
            required: true,
            guidance: g.pruningDone,
            options: DEFAULT_PRUNING_OPTIONS.filter(
              (option) => option !== NO_PRUNING,
            ),
            display: "dropdown",
          }),
          seedField("check-notes", "Notes", "paragraph", {
            lock: "checkNotes",
            guidance: g.checkNotes,
          }),
        ],
        {
          builtIn: "checks",
          guidance:
            "Built into every record. Volunteers add a check from the record's details after each pruning or health visit.",
        },
      ),
    ],
  };
}

export function isLockedSection(section: SetupSection): boolean {
  return section.builtIn !== undefined;
}

export function fieldCountLabel(section: SetupSection): string {
  const count = section.fields.length;
  const hidden = section.fields.filter((field) => field.hidden).length;
  const base = `${count} ${count === 1 ? "field" : "fields"}`;
  return hidden > 0 ? `${base} · ${hidden} hidden` : base;
}

export function findField(
  setup: FormSetup,
  fieldId: string,
): { section: SetupSection; field: SetupField; index: number } | null {
  for (const section of setup.sections) {
    const index = section.fields.findIndex((field) => field.id === fieldId);
    const field = section.fields[index];
    if (field) return { section, field, index };
  }
  return null;
}

/** Text answers can be kept when a field changes to one of these types. */
const keepsAnswers: Record<AnswerType, AnswerType[]> = {
  short: ["paragraph"],
  paragraph: ["short"],
  single: ["multiple", "short", "paragraph"],
  multiple: [],
  yesNo: ["single", "multiple", "short", "paragraph"],
  member: [],
  number: ["short", "paragraph"],
  date: ["short", "paragraph"],
  photo: [],
};

export function typeChangeKeepsAnswers(from: AnswerType, to: AnswerType) {
  return from === to || keepsAnswers[from].includes(to);
}

function hashCount(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return 20 + (hash % 200);
}

/**
 * PLACEHOLDER until the backend reports real numbers: how many records have an
 * answer for this field. Fields added in this session have none.
 */
export function placeholderAnswerCount(
  saved: FormSetup,
  fieldId: string,
): number {
  return findField(saved, fieldId) ? hashCount(fieldId) : 0;
}

/** PLACEHOLDER: records with an answer in any of the section's saved fields. */
export function placeholderSectionAnswerCount(
  saved: FormSetup,
  section: SetupSection,
): number {
  return Math.max(
    0,
    ...section.fields.map((field) => placeholderAnswerCount(saved, field.id)),
  );
}

export interface SetupErrors {
  /** By field id. */
  fields: Record<string, FieldErrors>;
  /** By section id. */
  sections: Record<string, string>;
  /** By status id. */
  statuses: Record<string, string>;
}

export interface FieldErrors {
  label?: string;
  options?: Record<number, string>;
  optionsSummary?: string;
  range?: string;
}

function optionErrors(options: string[]): Record<number, string> {
  const errors: Record<number, string> = {};
  const seen = new Set<string>();
  options.forEach((option, index) => {
    const key = option.trim().toLowerCase();
    if (!key) {
      errors[index] = "Add a choice or remove it.";
    } else if (seen.has(key)) {
      errors[index] = `“${option.trim()}” is already an option.`;
    }
    seen.add(key);
  });
  return errors;
}

export function validateSetup(setup: FormSetup): SetupErrors {
  const errors: SetupErrors = { fields: {}, sections: {}, statuses: {} };

  for (const section of setup.sections) {
    if (!section.title.trim())
      errors.sections[section.id] = "Add a section title";
    for (const field of section.fields) {
      const fieldErrors: FieldErrors = {};
      if (!field.label.trim()) fieldErrors.label = "Add a label";
      if (
        (field.type === "single" || field.type === "multiple") &&
        field.lock !== "status"
      ) {
        const options = optionErrors(
          field.lock === "pruning"
            ? [...field.options, NO_PRUNING]
            : field.options,
        );
        if (Object.keys(options).length > 0) {
          fieldErrors.options = options;
          if (field.lock === "pruning") {
            fieldErrors.optionsSummary = Object.values(options).some(
              (message) => message.startsWith("Add"),
            )
              ? "Options can't be blank."
              : "Each option needs a different name.";
          }
        }
      }
      if (
        field.type === "number" &&
        field.min.trim() &&
        field.max.trim() &&
        Number(field.min) > Number(field.max)
      ) {
        fieldErrors.range = "Min can't be more than Max.";
      }
      if (Object.keys(fieldErrors).length > 0) {
        errors.fields[field.id] = fieldErrors;
      }
    }
  }

  const seen = new Set<string>();
  for (const status of setup.statuses) {
    const key = status.label.trim().toLowerCase();
    if (!key) errors.statuses[status.id] = "Every status needs a label.";
    else if (seen.has(key)) {
      errors.statuses[status.id] = "Each status needs a different label.";
    }
    seen.add(key);
  }

  return errors;
}

export function errorCount(errors: SetupErrors): number {
  return (
    Object.keys(errors.fields).length +
    Object.keys(errors.sections).length +
    Object.keys(errors.statuses).length
  );
}

/** Ids in screen order, for opening the first problem. */
export function firstProblem(
  setup: FormSetup,
  errors: SetupErrors,
): { kind: "field" | "section"; id: string } | null {
  for (const section of setup.sections) {
    if (errors.sections[section.id]) return { kind: "section", id: section.id };
    for (const field of section.fields) {
      const statusProblem =
        field.lock === "status" && Object.keys(errors.statuses).length > 0;
      if (errors.fields[field.id] || statusProblem) {
        return { kind: "field", id: field.id };
      }
    }
  }
  return null;
}

function fieldSignature(field: SetupField, sectionId: string, index: number) {
  return JSON.stringify({ ...field, sectionId, index });
}

/**
 * How many fields and sections differ from the saved setup: added, removed,
 * edited or moved. Status edits count as a change to the Status field.
 */
export function changeCount(saved: FormSetup, draft: FormSetup): number {
  const before = new Map<string, string>();
  saved.sections.forEach((section) =>
    section.fields.forEach((field, index) =>
      before.set(field.id, fieldSignature(field, section.id, index)),
    ),
  );
  const changed = new Set<string>();
  const seen = new Set<string>();
  draft.sections.forEach((section) =>
    section.fields.forEach((field, index) => {
      seen.add(field.id);
      if (before.get(field.id) !== fieldSignature(field, section.id, index)) {
        changed.add(field.id);
      }
    }),
  );
  before.forEach((_, id) => {
    if (!seen.has(id)) changed.add(id);
  });
  if (JSON.stringify(saved.statuses) !== JSON.stringify(draft.statuses)) {
    changed.add("status");
  }

  const savedSections = new Map(
    saved.sections.map((section, index) => [
      section.id,
      JSON.stringify({ ...section, fields: undefined, index }),
    ]),
  );
  let sectionChanges = 0;
  draft.sections.forEach((section, index) => {
    if (
      savedSections.get(section.id) !==
      JSON.stringify({ ...section, fields: undefined, index })
    ) {
      sectionChanges += 1;
    }
    savedSections.delete(section.id);
  });
  return changed.size + sectionChanges + savedSections.size;
}

export const memberListOptions: { value: MemberList; label: string }[] = [
  { value: "all", label: "All members" },
  { value: "admins", label: "Admins" },
  { value: "volunteers", label: "Volunteers" },
];

export function memberListName(list: MemberList) {
  return memberListOptions.find((option) => option.value === list)?.label ?? "";
}

export const statusGlyphs = {
  requested: "R",
  possible: "P",
  approved: "A",
  planted: "check",
} as const;
