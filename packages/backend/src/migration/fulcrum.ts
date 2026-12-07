import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type } from "arktype";
import type { Firestore } from "firebase-admin/firestore";
import {
  FULCRUM_IMPORT_UID,
  findTreeSpecies,
  treeDocument,
} from "@repo/common";
import type { TreeDocument, TreeStatus } from "@repo/common";
import { listActiveMembers } from "@backend/services/people.ts";
import { treeAddressKey } from "@backend/services/records.ts";

export type FulcrumApp = "planting" | "retrospective" | "pruning";
export type FulcrumRow = Record<string, string>;

export const fulcrumFiles: Record<FulcrumApp, string> = {
  planting:
    "sustainable_saratoga_2027_tree_planting/sustainable_saratoga_2027_tree_planting.csv",
  retrospective: "tree_toga_retrospective/tree_toga_retrospective.csv",
  pruning: "pruning/pruning.csv",
};

const appNames: Record<FulcrumApp, string> = {
  planting: "2027 Tree Planting",
  retrospective: "Tree Toga Retrospective",
  pruning: "Pruning",
};

const CITY = "Saratoga Springs";
const STATE = "NY";
const SARATOGA = { lat: 43.0831, lng: -73.7846 };
const MAX_KM_FROM_SARATOGA = 15;
/** Retrospective and pruning records this close together are the same tree. */
const SAME_TREE_METERS = 8;

export function parseCsv(text: string): FulcrumRow[] {
  const source = text.startsWith("﻿") ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source.charAt(i);
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (source.charAt(i + 1) === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source.charAt(i + 1) === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (quoted) throw new Error("A quoted field is never closed.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) return [];
  return body
    .filter((values) => values.some((value) => value !== ""))
    .map((values) =>
      Object.fromEntries(header.map((name, i) => [name, values[i] ?? ""])),
    );
}

export function toCsv(rows: readonly Record<string, string>[]): string {
  const first = rows[0];
  if (!first) return "";
  const columns = Object.keys(first);
  const quote = (raw: string) => {
    // A leading apostrophe keeps spreadsheets from running a cell as a formula.
    const value = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  };
  return [
    columns.join(","),
    ...rows.map((row) => columns.map((c) => quote(row[c] ?? "")).join(",")),
  ].join("\n");
}

interface FulcrumRecord {
  id: string;
  /** Oldest version first. */
  versions: FulcrumRow[];
  latest: FulcrumRow;
}

/** Each export row is one version of a record; keeps records whose last change isn't a delete. */
export function collapseHistory(rows: readonly FulcrumRow[]): {
  live: FulcrumRecord[];
  deleted: number;
  missingId: FulcrumRow[];
} {
  const byId = new Map<string, FulcrumRow[]>();
  const missingId: FulcrumRow[] = [];
  for (const row of rows) {
    const id = (row.fulcrum_id ?? "").trim();
    if (id) byId.set(id, [...(byId.get(id) ?? []), row]);
    else missingId.push(row);
  }
  const live: FulcrumRecord[] = [];
  let deleted = 0;
  for (const [id, versions] of byId) {
    versions.sort((a, b) => Number(a.version) - Number(b.version));
    const latest = versions.at(-1);
    if (!latest) continue;
    if (latest.change_type === "delete") deleted++;
    else live.push({ id, versions, latest });
  }
  return { live, deleted, missingId };
}

const zoneOffsets: Record<string, string> = {
  EDT: "-04:00",
  EST: "-05:00",
  UTC: "Z",
};

/** "2026-04-24 10:49:11 EDT" → ISO 8601, or null if unreadable. */
export function fulcrumTime(value: string | undefined): string | null {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([A-Z]{3})$/.exec(
    (value ?? "").trim(),
  );
  const offset = match?.[3] ? zoneOffsets[match[3]] : undefined;
  if (!match || !offset) return null;
  const date = new Date(`${match[1]}T${match[2]}${offset}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function clean(value: string | undefined): string | null {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text === "" ? null : text;
}

function withOther(
  value: string | undefined,
  other: string | undefined,
): string | null {
  const main = clean(value);
  const extra = clean(other);
  if (!main || /^other$/i.test(main)) return extra;
  return extra ? `${main}, ${extra}` : main;
}

function integer(value: string | undefined): number | null {
  const match = /\d+/.exec(value ?? "");
  const number = match ? Number(match[0]) : NaN;
  return Number.isSafeInteger(number) ? number : null;
}

function isoDate(value: string | undefined): string | null {
  const match = /^(\d{4})[-.](\d{2})[-.](\d{2})$/.exec((value ?? "").trim());
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function yesNo(value: string | undefined): string | null {
  const text = clean(value)?.toLowerCase();
  if (text === "yes") return "Yes";
  if (text === "no") return "No";
  return null;
}

function ownership(value: string | undefined): string | null {
  const text = clean(value) ?? "";
  if (/dpw/i.test(text)) return "DPW-controlled";
  if (/private/i.test(text)) return "Private";
  return null;
}

const directions: [RegExp, string][] = [
  [/^north\s*east$/i, "Northeast (NE)"],
  [/^north\s*west$/i, "Northwest (NW)"],
  [/^south\s*east$/i, "Southeast (SE)"],
  [/^south\s*west$/i, "Southwest (SW)"],
  [/^north$/i, "North (N)"],
  [/^south$/i, "South (S)"],
  [/^east$/i, "East (E)"],
  [/^west$/i, "West (W)"],
];

/** "Less than 25 feet,West" → exposure "West (W)" and the rest as a note. */
export function exposure(value: string | null): {
  exposure: string | null;
  note: string | null;
} {
  if (!value) return { exposure: null, note: null };
  const parts = value.split(",").map((part) => part.trim());
  let found: string | null = null;
  const rest: string[] = [];
  for (const part of parts) {
    const match = directions.find(([pattern]) => pattern.test(part));
    if (match && !found) found = match[1];
    else rest.push(part);
  }
  return {
    exposure: found,
    note: rest.length > 0 ? rest.join(", ") : null,
  };
}

export function wireConflict(value: string | null): string | null {
  if (!value) return null;
  if (/^will be clear of wires/i.test(value)) return "Clear as it matures";
  if (/^no conflicts?$/i.test(value)) return "No wires nearby";
  return value;
}

/** "6 ft" / "6 feet" / "6" → "6 ft"; anything else isn't a single width. */
export function feet(value: string | null): string | null {
  const match = /^(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')?$/i.exec(value ?? "");
  return match ? `${match[1]} ft` : null;
}

/** "Ohio buckeye: Early Glow" → species "Ohio buckeye", cultivar "Early Glow". */
export function speciesAndCultivar(value: string | null): {
  species: string | null;
  cultivar: string | null;
} {
  if (!value) return { species: null, cultivar: null };
  const [species = "", ...rest] = value.split(":");
  return {
    species: clean(species),
    cultivar: clean(rest.join(":")),
  };
}

function photoCount(value: string | undefined): number {
  return (value ?? "").split(",").filter((id) => id.trim() !== "").length;
}

export function importedTreeId(fulcrumId: string, attempt = 0): string {
  const hex = createHash("sha256")
    .update(
      attempt === 0
        ? `fulcrum:${fulcrumId}`
        : `fulcrum:${fulcrumId}:${attempt}`,
    )
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

function metersBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6_371_000;
}

export interface ImportMember {
  uid: string;
  name: string;
}

export interface ImportIssue {
  app: FulcrumApp;
  fulcrumId: string;
  fulcrumStatus: string;
  address: string;
  reason: string;
}

export interface PlannedTree {
  app: FulcrumApp;
  fulcrumId: string;
  /** Validated with a placeholder tree number; the writer assigns the real one. */
  doc: TreeDocument;
}

export interface ImportPlan {
  trees: PlannedTree[];
  skipped: ImportIssue[];
  flagged: ImportIssue[];
  counts: Record<FulcrumApp, { live: number; deleted: number }>;
  mergedPruning: number;
}

const plantingStatuses: Record<string, TreeStatus | null> = {
  Requested: "requested",
  Possible: "possible",
  Approved: "approved",
  "DPW List Approved": "approved",
  "Referred to City": "requested",
  "Referred to DPWCity": "requested",
  "Do Not Plant": null,
  "DPW List Do Not Plant": null,
  "Rejected by City": null,
};

const retrospectiveSkips = new Set(["Removed", "Dead", "replaced"]);
const pruningSkips = new Set(["Removed or died"]);

function plantingOrigin(record: FulcrumRecord): "requested" | "possible" {
  for (const version of record.versions) {
    if (version.status === "Requested") return "requested";
    if (version.status === "Possible") return "possible";
  }
  return record.latest.status === "DPW List Approved"
    ? "possible"
    : "requested";
}

interface Located {
  address: string;
  lat: number;
  lng: number;
  createdAt: string;
  lastEditedAt: string;
}

function locate(record: FulcrumRecord): Located | string {
  const row = record.latest;
  const house = clean(row.house_number);
  const street = clean(row.street_name);
  if (!street) return "No street name";
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  if (!row.latitude || !row.longitude || (lat === 0 && lng === 0)) {
    return "No GPS pin";
  }
  if (metersBetween(SARATOGA, { lat, lng }) > MAX_KM_FROM_SARATOGA * 1000) {
    return `GPS pin is more than ${MAX_KM_FROM_SARATOGA} km from Saratoga Springs`;
  }
  const first = record.versions[0] ?? row;
  const createdAt =
    fulcrumTime(first.created_at) ?? fulcrumTime(row.created_at);
  const lastEditedAt = fulcrumTime(row.updated_at) ?? createdAt;
  if (!createdAt || !lastEditedAt) return "Unreadable timestamps";
  return {
    address: house ? `${house} ${street}` : street,
    lat,
    lng,
    createdAt,
    lastEditedAt,
  };
}

function addressOf(row: FulcrumRow): string {
  return [clean(row.house_number), clean(row.street_name)]
    .filter(Boolean)
    .join(" ");
}

function issue(
  app: FulcrumApp,
  record: FulcrumRecord,
  reason: string,
): ImportIssue {
  return {
    app,
    fulcrumId: record.id,
    fulcrumStatus: record.latest.status ?? "",
    address: addressOf(record.latest),
    reason,
  };
}

function pruningLines(row: FulcrumRow): string[] {
  const lines = [`Pruning status: ${clean(row.status) ?? "none"}`];
  const tom = withOther(row.tom_year_pruned, row.tom_year_pruned_other);
  const rick = withOther(row.rick_year_pruned, row.rick_year_pruned_other);
  if (tom) lines.push(`Pruned (Tom): ${tom}`);
  if (rick) lines.push(`Pruned (Rick): ${rick}`);
  const notes = clean(row.notes);
  if (notes) lines.push(`Pruning notes: ${notes}`);
  return lines;
}

function inspectionLine(row: FulcrumRow): string | null {
  const parts = [
    ["height", clean(row.height)],
    ["DBH", clean(row.dbh_diameter_at_breast_height)],
    ["circumference", clean(row.circumference_at_breast_height)],
    ["crown width", clean(row.crown_width)],
    [
      "health",
      clean(row.health_dead_or_lost_leaves_also_use_this_for_removed_),
    ],
    ["damage", withOther(row.damage, row.damage_other)],
    ["mulch", clean(row.mulch)],
    [
      "stakes",
      withOther(row.stakes_other_objects, row.stakes_other_objects_other),
    ],
  ].filter((part): part is [string, string] => part[1] !== null);
  if (parts.length === 0) return null;
  const date = isoDate(row.date);
  return `Last inspection${date ? ` (${date})` : ""}: ${parts
    .map(([label, value]) => `${label} ${value}`)
    .join("; ")}`;
}

interface Draft {
  status: TreeStatus;
  origin: "requested" | "possible";
  species: string | null;
  cultivar: string | null;
  responsibleMemberUid: string | null;
  ownership: string | null;
  description: string | null;
  exposure: string | null;
  wireConflict: string | null;
  treeLawnRowSpace: string | null;
  preparationRequired: string | null;
  spotFlagged: string | null;
  readyToPlant: string | null;
  treeHost: string | null;
  propertyOwner: string | null;
  email: string | null;
  phone: string | null;
  event: string | null;
  year: number | null;
  treeTogaNumber: number | null;
  plantingDate: string | null;
  yearPlanted: number | null;
  plantedBy: string | null;
  notes: string | null;
  importNotes: string[];
}

function emptyDraft(status: TreeStatus, origin: Draft["origin"]): Draft {
  return {
    status,
    origin,
    species: null,
    cultivar: null,
    responsibleMemberUid: null,
    ownership: null,
    description: null,
    exposure: null,
    wireConflict: null,
    treeLawnRowSpace: null,
    preparationRequired: null,
    spotFlagged: null,
    readyToPlant: null,
    treeHost: null,
    propertyOwner: null,
    email: null,
    phone: null,
    event: null,
    year: null,
    treeTogaNumber: null,
    plantingDate: null,
    yearPlanted: null,
    plantedBy: null,
    notes: null,
    importNotes: [],
  };
}

function toDocument(
  id: string,
  app: FulcrumApp,
  record: FulcrumRecord,
  place: Located,
  draft: Draft,
): TreeDocument {
  const photos = photoCount(record.latest.photo ?? record.latest.photos);
  const importNotes = [
    `Imported from Fulcrum (${appNames[app]}), status: ${clean(record.latest.status) ?? "none"}`,
    ...draft.importNotes,
    ...(photos > 0
      ? [`${photos} photo${photos === 1 ? "" : "s"} stayed in Fulcrum`]
      : []),
  ];
  const nextSteps = [draft.notes, importNotes.join("\n")]
    .filter(Boolean)
    .join("\n\n");
  const address = { address: place.address, city: CITY, state: STATE };
  const knownSpecies = findTreeSpecies(draft.species);
  return treeDocument.assert({
    id,
    ...address,
    zip: null,
    addressKey: treeAddressKey(address),
    treeNumber: 1,
    lat: place.lat,
    lng: place.lng,
    origin: draft.origin,
    status: draft.status,
    species: knownSpecies?.species ?? draft.species,
    scientificName: knownSpecies?.scientificName ?? null,
    cultivar: draft.cultivar,
    responsibleMemberUid: draft.responsibleMemberUid,
    location: { ownership: draft.ownership, description: draft.description },
    siteAssessment: {
      exposure: draft.exposure,
      wireConflict: draft.wireConflict,
      treeLawnRowSpace: draft.treeLawnRowSpace,
      ifNotInRow: null,
      overheadUtilities: null,
      undergroundUtilities: null,
      crown: null,
      preparationRequired: draft.preparationRequired,
      nextSteps,
    },
    plantingPreparation: {
      spotFlagged: draft.spotFlagged,
      readyToPlant: draft.readyToPlant,
      comingSoonSign: null,
      utilityMarked: null,
      roots: null,
      needToPlant: null,
      notes: null,
    },
    photos: [],
    contacts: {
      treeHost: draft.treeHost,
      propertyOwner: draft.propertyOwner,
      email: draft.email,
      phone: draft.phone,
    },
    eventPlantingDetails: {
      event: draft.event,
      year: draft.year,
      treeTogaNumber: draft.treeTogaNumber,
      plantingDate: draft.plantingDate,
      yearPlanted: draft.yearPlanted,
      plantedBy: draft.plantedBy,
    },
    recordInformation: {
      createdAt: place.createdAt,
      createdBy: FULCRUM_IMPORT_UID,
      lastEditedAt: place.lastEditedAt,
      lastEditedBy: FULCRUM_IMPORT_UID,
    },
  });
}

function plantingDraft(
  record: FulcrumRecord,
  place: Located,
  status: TreeStatus,
  members: readonly ImportMember[],
  flag: (reason: string) => void,
): Draft {
  const row = record.latest;
  const origin =
    status === "requested" || status === "possible"
      ? status
      : plantingOrigin(record);
  const draft = emptyDraft(status, origin);
  const species = speciesAndCultivar(clean(row.tree_species));
  draft.species = species.species;
  draft.cultivar = clean(row.tree_cultivar) ?? species.cultivar;

  const responsible = clean(row.responsible_team_member);
  if (responsible) {
    const matches = members.filter(
      (m) => m.name.toLowerCase() === responsible.toLowerCase(),
    );
    const [member] = matches;
    if (member && matches.length === 1) draft.responsibleMemberUid = member.uid;
    else {
      draft.importNotes.push(`Responsible member in Fulcrum: ${responsible}`);
      if (matches.length > 1) {
        flag(
          `${matches.length} active members are named ${responsible}; left unassigned`,
        );
      }
    }
  }

  draft.description = clean(row.location_description);
  const notInRow = clean(row.if_not_in_row);
  draft.ownership = ownership(notInRow ?? undefined);
  if (notInRow && !draft.ownership)
    draft.importNotes.push(`If not in ROW: ${notInRow}`);

  const direction = exposure(
    withOther(row.energy_savings_direction, row.energy_savings_direction_other),
  );
  draft.exposure = direction.exposure;
  if (direction.note)
    draft.importNotes.push(`Energy savings: ${direction.note}`);
  draft.wireConflict = wireConflict(clean(row.wire_conflict));
  const lawn = clean(row.tree_lawn_row);
  draft.treeLawnRowSpace = feet(lawn);
  if (lawn && !draft.treeLawnRowSpace)
    draft.importNotes.push(`Tree lawn / ROW: ${lawn}`);
  const preparation = clean(row.preparation_required);
  draft.preparationRequired =
    preparation && /^none$/i.test(preparation) ? "None" : preparation;

  const prep = withOther(
    row.planting_preparation,
    row.planting_preparation_other,
  );
  if (prep && /flagged/i.test(prep)) draft.spotFlagged = "Yes";
  else if (prep) draft.importNotes.push(`Planting preparation: ${prep}`);
  draft.readyToPlant = yesNo(row.ready_to_plant);

  draft.treeHost = clean(row.tree_host_name);
  draft.email = clean(row.tree_host_email);
  draft.phone = clean(row.tree_host_phone);
  const owner = clean(row.property_owner_name_if_not_host);
  if (owner) {
    draft.propertyOwner = "Someone else";
    draft.importNotes.push(`Property owner: ${owner}`);
  } else if (draft.treeHost) draft.propertyOwner = "Same as host";

  draft.event = withOther(row.event, row.event_other);
  const year = integer(row.year);
  const createdYear = Number(place.createdAt.slice(0, 4));
  if (year !== null && year < createdYear && status !== "planted") {
    flag(
      `Event year ${year} is before the record was created (${createdYear}); left blank`,
    );
  } else draft.year = year;
  draft.treeTogaNumber = integer(row.tree_toga_number);
  draft.plantingDate = isoDate(row.planting_date);
  draft.plantedBy = withOther(row.planted_by, row.planted_by_other);
  draft.notes = clean(row.next_stepsgeneral_notes);
  return draft;
}

function retrospectiveDraft(record: FulcrumRecord): Draft {
  const row = record.latest;
  const draft = emptyDraft("planted", "requested");
  const species = speciesAndCultivar(withOther(row.species, row.species_other));
  draft.species = species.species;
  draft.cultivar = clean(row.cultivar_name) ?? species.cultivar;
  draft.description = clean(row.location_description);
  draft.ownership = ownership(row.city_row_or_private_property);
  draft.wireConflict = wireConflict(clean(row.wire_conflict));
  const lawn = clean(row.growing_space_tree_lawn_width);
  draft.treeLawnRowSpace = feet(lawn);
  if (lawn && !draft.treeLawnRowSpace)
    draft.importNotes.push(`Tree lawn width: ${lawn}`);

  draft.treeHost = clean(row.property_owner);
  if (draft.treeHost) draft.propertyOwner = "Same as host";
  const contact = clean(row.contact_person_if_different_from_owner);
  if (contact) draft.importNotes.push(`Contact person: ${contact}`);
  draft.phone = clean(row.phone_number);
  draft.email = clean(row.email_address);

  draft.yearPlanted = integer(row.year_planted);
  draft.year = draft.yearPlanted;
  draft.treeTogaNumber = integer(row.tree_toga_number);
  if (draft.treeTogaNumber !== null) draft.event = "Tree Toga";
  draft.plantingDate = isoDate(row.date_planted);
  draft.plantedBy = withOther(row.planted_by, row.planted_by_other);

  draft.notes = clean(row.additional_notes);
  const inspection = inspectionLine(row);
  if (inspection) draft.importNotes.push(inspection);
  const portrait = withOther(
    row.photos_2021_portrait_project,
    row.photos_2021_portrait_project_other,
  );
  if (portrait) draft.importNotes.push(`2021 portrait project: ${portrait}`);
  return draft;
}

function pruningDraft(record: FulcrumRecord): Draft {
  const row = record.latest;
  const draft = emptyDraft("planted", "requested");
  const species = speciesAndCultivar(withOther(row.species, row.species_other));
  draft.species = species.species;
  draft.cultivar = species.cultivar;
  draft.description = clean(row.location_description);
  draft.ownership = ownership(row.city_row_or_private_property);
  draft.treeHost = clean(row.prop_owner);
  if (draft.treeHost) draft.propertyOwner = "Same as host";
  draft.phone = clean(row.phone_number);
  draft.email = clean(row.email_address);
  draft.yearPlanted = integer(row.year_planted);
  draft.plantedBy = withOther(row.planted_by, row.planted_by_other);
  draft.importNotes.push(...pruningLines(row));
  return draft;
}

/** Listed species must be the same; vague names ("oak", "maple?") match by substring. */
function speciesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return true;
  const knownA = findTreeSpecies(a);
  const knownB = findTreeSpecies(b);
  if (knownA && knownB) return knownA === knownB;
  const x = a.toLowerCase().replace(/[?]/g, "").trim();
  const y = b.toLowerCase().replace(/[?]/g, "").trim();
  return x.includes(y) || y.includes(x);
}

export function planFulcrumImport(
  exports: Record<FulcrumApp, readonly FulcrumRow[]>,
  members: readonly ImportMember[],
): ImportPlan {
  const skipped: ImportIssue[] = [];
  const flagged: ImportIssue[] = [];
  const usedIds = new Set<string>();
  const nextId = (fulcrumId: string) => {
    let attempt = 0;
    let id = importedTreeId(fulcrumId);
    while (usedIds.has(id)) id = importedTreeId(fulcrumId, ++attempt);
    usedIds.add(id);
    return id;
  };

  const collapsed = {
    planting: collapseHistory(exports.planting),
    retrospective: collapseHistory(exports.retrospective),
    pruning: collapseHistory(exports.pruning),
  };
  const counts = {
    planting: {
      live: collapsed.planting.live.length,
      deleted: collapsed.planting.deleted,
    },
    retrospective: {
      live: collapsed.retrospective.live.length,
      deleted: collapsed.retrospective.deleted,
    },
    pruning: {
      live: collapsed.pruning.live.length,
      deleted: collapsed.pruning.deleted,
    },
  };

  interface Pending {
    app: FulcrumApp;
    record: FulcrumRecord;
    place: Located;
    draft: Draft;
  }
  const pending: Pending[] = [];

  for (const app of ["planting", "retrospective", "pruning"] as const) {
    for (const row of collapsed[app].missingId) {
      skipped.push(
        issue(app, { id: "", versions: [row], latest: row }, "No Fulcrum ID"),
      );
    }
  }

  for (const record of collapsed.planting.live) {
    const status = plantingStatuses[record.latest.status ?? ""];
    if (status === undefined) {
      skipped.push(issue("planting", record, "Unknown status"));
      continue;
    }
    if (status === null) {
      skipped.push(
        issue(
          "planting",
          record,
          "Status is not part of the planting pipeline",
        ),
      );
      continue;
    }
    const place = locate(record);
    if (typeof place === "string") {
      skipped.push(issue("planting", record, place));
      continue;
    }
    const draft = plantingDraft(record, place, status, members, (reason) =>
      flagged.push(issue("planting", record, reason)),
    );
    pending.push({ app: "planting", record, place, draft });
  }

  const retrospective: Pending[] = [];
  for (const record of collapsed.retrospective.live) {
    if (retrospectiveSkips.has(record.latest.status ?? "")) {
      skipped.push(
        issue("retrospective", record, "Tree removed, dead or replaced"),
      );
      continue;
    }
    const place = locate(record);
    if (typeof place === "string") {
      skipped.push(issue("retrospective", record, place));
      continue;
    }
    retrospective.push({
      app: "retrospective",
      record,
      place,
      draft: retrospectiveDraft(record),
    });
  }

  const pruning: { record: FulcrumRecord; place: Located }[] = [];
  for (const record of collapsed.pruning.live) {
    const place = locate(record);
    if (typeof place === "string") {
      skipped.push(issue("pruning", record, place));
      continue;
    }
    pruning.push({ record, place });
  }

  const pairs: {
    tree: Pending;
    prune: (typeof pruning)[number];
    meters: number;
  }[] = [];
  for (const prune of pruning) {
    const pruneSpecies = speciesAndCultivar(
      withOther(prune.record.latest.species, prune.record.latest.species_other),
    ).species;
    for (const tree of retrospective) {
      const meters = metersBetween(tree.place, prune.place);
      if (
        meters <= SAME_TREE_METERS &&
        speciesMatch(tree.draft.species, pruneSpecies)
      ) {
        pairs.push({ tree, prune, meters });
      }
    }
  }
  pairs.sort((a, b) => a.meters - b.meters);
  const mergedInto = new Map<Pending, FulcrumRecord>();
  const matchedPrunes = new Set<FulcrumRecord>();
  for (const { tree, prune } of pairs) {
    if (mergedInto.has(tree) || matchedPrunes.has(prune.record)) continue;
    mergedInto.set(tree, prune.record);
    matchedPrunes.add(prune.record);
    const row = prune.record.latest;
    tree.draft.importNotes.push(...pruningLines(row));
    tree.draft.yearPlanted ??= integer(row.year_planted);
    tree.draft.species ??= speciesAndCultivar(
      withOther(row.species, row.species_other),
    ).species;
    if (pruningSkips.has(row.status ?? "")) {
      flagged.push(
        issue(
          "retrospective",
          tree.record,
          "Pruning app marks this tree as removed or died",
        ),
      );
    }
  }
  pending.push(...retrospective);

  for (const prune of pruning) {
    if (matchedPrunes.has(prune.record)) continue;
    if (pruningSkips.has(prune.record.latest.status ?? "")) {
      skipped.push(issue("pruning", prune.record, "Tree removed or died"));
      continue;
    }
    pending.push({
      app: "pruning",
      record: prune.record,
      place: prune.place,
      draft: pruningDraft(prune.record),
    });
  }

  const planted = pending.filter((p) => p.app !== "planting");
  for (const request of pending.filter((p) => p.app === "planting")) {
    const near = planted.find(
      (tree) => metersBetween(tree.place, request.place) <= SAME_TREE_METERS,
    );
    if (near) {
      flagged.push(
        issue(
          "planting",
          request.record,
          `Within ${SAME_TREE_METERS} m of an existing tree (${appNames[near.app]} ${near.record.id}); imported both`,
        ),
      );
    }
  }

  const trees: PlannedTree[] = [];
  let mergedPruning = 0;
  for (const entry of pending) {
    const { app, record, place, draft } = entry;
    const merged = mergedInto.get(entry);
    try {
      trees.push({
        app,
        fulcrumId: record.id,
        doc: toDocument(nextId(record.id), app, record, place, draft),
      });
      if (merged) mergedPruning++;
    } catch (error) {
      const reason = `Invalid record: ${error instanceof Error ? error.message : String(error)}`;
      skipped.push(issue(app, record, reason));
      if (merged) {
        skipped.push(
          issue(
            "pruning",
            merged,
            `Merged into retrospective ${record.id}, which was skipped`,
          ),
        );
      }
    }
  }

  return { trees, skipped, flagged, counts, mergedPruning };
}

const addressGroup = type({
  count: "number.safe >= 0",
  nextTreeNumber: "number.safe >= 1",
});

/**
 * Writes planned trees, numbering them after any trees already stored at the
 * same address. Trees imported by an earlier run are left untouched.
 */
export async function writeFulcrumImport(
  db: Firestore,
  trees: readonly PlannedTree[],
  concurrency = 8,
): Promise<{ created: number; alreadyImported: number }> {
  const groups = new Map<string, PlannedTree[]>();
  for (const tree of trees) {
    groups.set(tree.doc.addressKey, [
      ...(groups.get(tree.doc.addressKey) ?? []),
      tree,
    ]);
  }

  let created = 0;
  let alreadyImported = 0;
  const writeGroup = async (addressKey: string, members: PlannedTree[]) => {
    members.sort((a, b) =>
      a.doc.recordInformation.createdAt.localeCompare(
        b.doc.recordInformation.createdAt,
      ),
    );
    const groupRef = db.collection("treeAddresses").doc(addressKey);
    const refs = members.map((tree) => db.collection("trees").doc(tree.doc.id));
    const result = await db.runTransaction(async (transaction) => {
      const groupSnapshot = await transaction.get(groupRef);
      const snapshots = await transaction.getAll(...refs);
      let { count, nextTreeNumber } = groupSnapshot.exists
        ? addressGroup.assert(groupSnapshot.data())
        : { count: 0, nextTreeNumber: 1 };
      let made = 0;
      let kept = 0;
      snapshots.forEach((snapshot, i) => {
        const tree = members[i];
        const ref = refs[i];
        if (!tree || !ref) return;
        if (snapshot.exists) {
          if (
            snapshot.get("recordInformation.createdBy") !== FULCRUM_IMPORT_UID
          ) {
            throw new Error(
              `Record ID ${tree.doc.id} is already used by a non-imported record.`,
            );
          }
          kept++;
          return;
        }
        transaction.create(
          ref,
          treeDocument.assert({ ...tree.doc, treeNumber: nextTreeNumber }),
        );
        nextTreeNumber++;
        count++;
        made++;
      });
      if (made > 0) transaction.set(groupRef, { count, nextTreeNumber });
      return { made, kept };
    });
    created += result.made;
    alreadyImported += result.kept;
  };

  // After a failure, workers finish their current group and take no new ones,
  // so nothing is still writing when the error is reported.
  const queue = [...groups];
  const failures: unknown[] = [];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (
        let next = queue.shift();
        next && failures.length === 0;
        next = queue.shift()
      ) {
        try {
          await writeGroup(...next);
        } catch (error) {
          failures.push(error);
        }
      }
    }),
  );
  const [failure] = failures;
  if (failures.length > 0) {
    throw new Error(
      `Import stopped after creating ${created} records: ${failure instanceof Error ? failure.message : String(failure)}`,
    );
  }
  return { created, alreadyImported };
}

export async function readFulcrumExport(
  dataDir: string,
): Promise<Record<FulcrumApp, FulcrumRow[]>> {
  const [planting, retrospective, pruning] = await Promise.all(
    [
      fulcrumFiles.planting,
      fulcrumFiles.retrospective,
      fulcrumFiles.pruning,
    ].map(async (file) => {
      try {
        return parseCsv(await readFile(join(dataDir, file), "utf8"));
      } catch (error) {
        throw new Error(
          `${file}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }),
  );
  return {
    planting: planting ?? [],
    retrospective: retrospective ?? [],
    pruning: pruning ?? [],
  };
}

export async function activeImportMembers(
  db: Firestore,
): Promise<ImportMember[]> {
  const members = await listActiveMembers(db);
  return members.map(({ uid, name }) => ({ uid, name }));
}
