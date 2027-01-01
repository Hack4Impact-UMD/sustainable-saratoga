import { type } from "arktype";
import type { Firestore } from "firebase-admin/firestore";
import { treeStatus } from "@repo/common";
import type { MapMarker, MapMarkersInput } from "@repo/common";

// Tree documents also hold their photos (up to 800 KB each), which the map
// never shows, so read only the fields a marker needs.
const markerFields = [
  "addressKey",
  "address",
  "lat",
  "lng",
  "treeNumber",
  "status",
  "responsibleMemberUid",
  "species",
  "eventPlantingDetails.year",
  "eventPlantingDetails.yearPlanted",
  "recordInformation.createdAt",
  "deletedAt",
];

const markerSource = type({
  addressKey: "string",
  address: "string >= 1",
  lat: "-90 <= number <= 90",
  lng: "-180 <= number <= 180",
  treeNumber: "number.integer >= 1",
  status: treeStatus,
  "responsibleMemberUid?": "string | null",
  "species?": "string | null",
  "eventPlantingDetails?": {
    "year?": "number.integer | null",
    "yearPlanted?": "number.integer | null",
  },
  recordInformation: { createdAt: "string.date.iso" },
  "deletedAt?": "string.date.iso",
});
type MarkerSource = typeof markerSource.infer & { id: string };

/** True when a tree document is a live map record. */
export function isLiveTree(data: unknown): boolean {
  const parsed = markerSource(data);
  return !(parsed instanceof type.errors) && !parsed.deletedAt;
}

/**
 * Ids whose tree documents are live by the same rule the map uses: the
 * document exists, passes marker validation, and is not deleted.
 */
export async function listLiveRecordIds(
  db: Firestore,
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const refs = ids.map((id) => db.collection("trees").doc(id));
  const snapshots = await db.getAll(...refs, { fieldMask: markerFields });
  const live = new Set<string>();
  for (const snapshot of snapshots) {
    if (!snapshot.exists) continue;
    const parsed = markerSource(snapshot.data());
    if (parsed instanceof type.errors || parsed.deletedAt) continue;
    live.add(snapshot.id);
  }
  return ids.filter((id) => live.has(id));
}

export async function listMapMarkers(
  db: Firestore,
  filters: MapMarkersInput,
): Promise<MapMarker[]> {
  const snapshot = await db
    .collection("trees")
    .select(...markerFields)
    .get();
  // One malformed document (for example, from an import) must not empty the
  // whole map: skip it and log why, so it can be fixed by hand.
  const docs: MarkerSource[] = [];
  for (const doc of snapshot.docs) {
    const parsed = markerSource(doc.data());
    if (parsed instanceof type.errors) {
      console.error(`Skipping invalid tree ${doc.id}: ${parsed.summary}`);
      continue;
    }
    if (parsed.deletedAt) continue;
    docs.push({ ...parsed, id: doc.id });
  }

  // Count trees per address key from the snapshot itself — avoids a separate
  // treeAddresses read. Skipped trees still count, so a valid tree sharing
  // their address keeps its "Tree #" label.
  const countMap = new Map<string, number>();
  for (const doc of snapshot.docs) {
    const addressKey: unknown = doc.data()["addressKey"];
    if (typeof addressKey === "string") {
      countMap.set(addressKey, (countMap.get(addressKey) ?? 0) + 1);
    }
  }

  const markers: MapMarker[] = docs.map((record) => {
    const treeCount = countMap.get(record.addressKey) ?? 1;
    const seasonYear =
      record.eventPlantingDetails?.year ??
      new Date(record.recordInformation.createdAt).getFullYear();
    const plantedYear = record.eventPlantingDetails?.yearPlanted ?? undefined;

    return {
      id: record.id,
      lat: record.lat,
      lng: record.lng,
      address: record.address,
      treeNumber: record.treeNumber,
      treeCount,
      recordType: "planting" as const,
      status: record.status,
      seasonYear,
      issuedBy: record.responsibleMemberUid ?? "unassigned",
      ...(record.species !== null && { species: record.species }),
      ...(plantedYear !== null && { plantedYear }),
    };
  });

  return markers.filter((marker) => matchesFilters(marker, filters));
}

function matchesFilters(marker: MapMarker, filters: MapMarkersInput): boolean {
  if (filters.status?.length && !filters.status.includes(marker.status)) {
    return false;
  }

  if (filters.year?.length && !filters.year.includes(marker.seasonYear)) {
    return false;
  }

  return true;
}
