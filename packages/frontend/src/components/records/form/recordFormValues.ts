import type {
  CreateTreeRecordInput,
  SavedTreeRecord,
  TreeRecord,
  UpdateTreeRecordInput,
} from "@repo/common";

export type RecordStatus = TreeRecord["status"];
export type FormPhoto = TreeRecord["photos"][number];

/**
 * Everything the edit/new form can change. Text-ish values are plain strings
 * ("" = empty) and choices are `string | null`, so inputs stay controlled.
 * Number-like fields (lawn space, year, Tree Toga number) are strings here;
 * convert them when building the save payload.
 */
export interface RecordFormValues {
  status: RecordStatus;
  /** Responsible member's UID; null means Unassigned. */
  responsible: string | null;

  address: string;
  /** Exact planting spot. Required again whenever the address changes. */
  pin: { lat: number; lng: number } | null;
  ownership: string | null;
  locationDescription: string;

  treeHost: string;
  email: string;
  phone: string;
  propertyOwner: string | null;

  treeLawnRowSpace: string;
  ifNotInRow: string | null;
  energyDirection: string | null;
  /** One question: a preset answer or the typed "Other" text. */
  wireConflict: string | null;
  preparationRequired: string;
  notes: string;

  spotFlagged: string | null;
  comingSoonSign: string | null;
  utilityMarked: string | null;
  readyToPlant: string | null;

  species: string | null;
  /** Set together with `species` by the picker. Not counted on its own. */
  scientificName: string | null;
  cultivar: string;

  photos: FormPhoto[];

  event: string | null;
  year: string | null;
  treeTogaNumber: string;
  plantingDate: string;
  plantedBy: string;
}

export type RecordFormErrors = Partial<Record<keyof RecordFormValues, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks the contact email and phone someone typed. Values left as they were
 * imported aren't checked, so an old record can still be saved.
 */
export function contactErrors(
  initial: RecordFormValues,
  values: RecordFormValues,
): RecordFormErrors {
  const errors: RecordFormErrors = {};
  const email = values.email.trim();
  if (email && email !== initial.email.trim() && !emailPattern.test(email)) {
    errors.email = "Enter a full email address, like name@example.org.";
  }
  const phone = values.phone.trim();
  const digits = phone.replace(/\D/g, "").length;
  if (
    phone &&
    phone !== initial.phone.trim() &&
    (!/^[\d\s()+.-]+$/.test(phone) || digits < 10 || digits > 15)
  ) {
    errors.phone = "Enter a phone number with area code, like 518-555-0123.";
  }
  return errors;
}

/** Moves focus to the first field showing an error. */
export function focusFirstError() {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
  );
}

/** Starting values for the "new record" form. */
export const emptyRecordFormValues: RecordFormValues = {
  status: "requested",
  responsible: null,
  address: "",
  pin: null,
  ownership: null,
  locationDescription: "",
  treeHost: "",
  email: "",
  phone: "",
  propertyOwner: null,
  treeLawnRowSpace: "",
  ifNotInRow: null,
  energyDirection: null,
  wireConflict: null,
  preparationRequired: "",
  notes: "",
  spotFlagged: null,
  comingSoonSign: null,
  utilityMarked: null,
  readyToPlant: null,
  species: null,
  scientificName: null,
  cultivar: "",
  photos: [],
  event: null,
  year: null,
  treeTogaNumber: "",
  plantingDate: "",
  plantedBy: "",
};

/** Map a saved record onto form values. Memoize the result in the caller. */
export function recordToFormValues(record: TreeRecord): RecordFormValues {
  const { location, contacts, siteAssessment: site } = record;
  const { plantingPreparation: prep, eventPlantingDetails: event } = record;

  return {
    status: record.status,
    responsible: record.responsible,

    address: [record.address, record.city, record.state].join(", "),
    pin: { lat: record.lat, lng: record.lng },
    ownership: location.ownership,
    locationDescription: location.description ?? "",

    treeHost: contacts.treeHost ?? "",
    email: contacts.email ?? "",
    phone: contacts.phone ?? "",
    propertyOwner: contacts.propertyOwner,

    // The number box shows "ft" itself, so drop it from the stored text.
    treeLawnRowSpace: (site.treeLawnRowSpace ?? "").replace(/\s*ft$/i, ""),
    ifNotInRow: site.ifNotInRow,
    energyDirection: site.energyDirection,
    wireConflict: site.wireConflict,
    preparationRequired: site.preparationRequired ?? "",
    notes: site.notes ?? "",

    spotFlagged: prep.spotFlagged,
    comingSoonSign: prep.comingSoonSign,
    utilityMarked: prep.utilityMarked,
    readyToPlant: prep.readyToPlant,

    species: record.species,
    scientificName: record.scientificName,
    cultivar: record.cultivar ?? "",

    photos: record.photos,

    event: event.event,
    year: event.year === null ? null : String(event.year),
    treeTogaNumber:
      event.treeTogaNumber === null ? "" : String(event.treeTogaNumber),
    plantingDate: (event.plantingDate ?? "").slice(0, 10),
    plantedBy: event.plantedBy ?? "",
  };
}

/** null, undefined and whitespace-only all mean "empty". */
function normalize(value: string | null | undefined): string {
  return value === null || value === undefined ? "" : value.trim();
}

function photoSignature(photos: FormPhoto[]): string {
  return JSON.stringify(photos.map((p) => [p.src, p.caption, p.takenAt]));
}

function isChanged(
  key: keyof RecordFormValues,
  initial: RecordFormValues,
  current: RecordFormValues,
): boolean {
  if (key === "pin") {
    return (
      initial.pin?.lat !== current.pin?.lat ||
      initial.pin?.lng !== current.pin?.lng
    );
  }
  if (key === "photos") {
    return photoSignature(initial.photos) !== photoSignature(current.photos);
  }
  if (key === "species") {
    // Species and its Latin name are one field to the person using the form.
    return (
      normalize(initial.species) !== normalize(current.species) ||
      normalize(initial.scientificName) !== normalize(current.scientificName)
    );
  }
  return (
    normalize(initial[key] as string | null) !==
    normalize(current[key] as string | null)
  );
}

/**
 * Fields whose current value differs from the initial one. A field edited back
 * to its original value is not changed.
 */
export function getChangedFields(
  initial: RecordFormValues,
  current: RecordFormValues,
): (keyof RecordFormValues)[] {
  return (Object.keys(initial) as (keyof RecordFormValues)[]).filter(
    (key) => key !== "scientificName" && isChanged(key, initial, current),
  );
}

/** Form values for a saved record. Memoize the result in the caller. */
export function savedRecordToFormValues(
  saved: SavedTreeRecord,
  record: TreeRecord,
): RecordFormValues {
  return {
    ...recordToFormValues(record),
    // The form tracks the member by UID; `record.responsible` is a name.
    responsible: saved.responsibleMemberUid,
  };
}

const orNull = (value: string | null) => value?.trim() || null;
const toInt = (value: string | null) =>
  value?.trim() ? Number.parseInt(value, 10) : null;

/**
 * The `changes` for records.update. The address and pin are sent only when
 * they changed: a new address must come with a new pin.
 */
export function toUpdateChanges(
  initial: RecordFormValues,
  values: RecordFormValues,
): UpdateTreeRecordInput["changes"] {
  const changes: UpdateTreeRecordInput["changes"] = {
    status: values.status,
    responsibleMemberUid: values.responsible,
    species: values.species,
    scientificName: values.scientificName,
    cultivar: orNull(values.cultivar),
    location: {
      ownership: values.ownership,
      description: orNull(values.locationDescription),
    },
    contacts: {
      treeHost: orNull(values.treeHost),
      email: orNull(values.email),
      phone: orNull(values.phone),
      propertyOwner: values.propertyOwner,
    },
    siteAssessment: {
      treeLawnRowSpace: values.treeLawnRowSpace.trim()
        ? `${values.treeLawnRowSpace.trim()} ft`
        : null,
      ifNotInRow: values.ifNotInRow,
      exposure: values.energyDirection,
      wireConflict: values.wireConflict,
      preparationRequired: orNull(values.preparationRequired),
      nextSteps: orNull(values.notes),
    },
    plantingPreparation: {
      spotFlagged: values.spotFlagged,
      comingSoonSign: values.comingSoonSign,
      utilityMarked: values.utilityMarked,
      readyToPlant: values.readyToPlant,
    },
    eventPlantingDetails: {
      event: values.event,
      year: toInt(values.year),
      treeTogaNumber: toInt(values.treeTogaNumber),
      plantingDate: orNull(values.plantingDate),
      plantedBy: orNull(values.plantedBy),
    },
    // New photos are saved as small JPEG data URLs (see compressPhoto.ts).
    // A blob: URL only exists in this browser, so never save one.
    photos: values.photos.filter((photo) => !photo.src.startsWith("blob:")),
  };

  if (values.address.trim() !== initial.address.trim()) {
    Object.assign(changes, parseFormAddress(values.address));
  }
  if (
    values.pin &&
    (values.pin.lat !== initial.pin?.lat || values.pin.lng !== initial.pin?.lng)
  ) {
    Object.assign(changes, { lat: values.pin.lat, lng: values.pin.lng });
  }
  return changes;
}

/**
 * Splits "street, city, state" from the right, so a street with its own
 * comma ("62 Phila St, Apt 2") stays whole. A missing city or state falls
 * back to Saratoga Springs, NY.
 */
export function parseFormAddress(text: string) {
  const parts = text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const [city = "Saratoga Springs", state = "NY"] =
    parts.length >= 3 ? parts.slice(-2) : parts.slice(1);
  const street = parts.length >= 3 ? parts.slice(0, -2) : parts.slice(0, 1);
  return { address: street.join(", "), city, state };
}

/** The records.create input for a new record. Needs an address and a pin. */
export function toCreateInput(
  values: RecordFormValues,
  pin: { lat: number; lng: number },
): CreateTreeRecordInput {
  const { status, ...changes } = toUpdateChanges(emptyRecordFormValues, values);
  return {
    ...changes,
    ...parseFormAddress(values.address),
    lat: pin.lat,
    lng: pin.lng,
    status: status === "possible" ? "possible" : "requested",
  };
}
