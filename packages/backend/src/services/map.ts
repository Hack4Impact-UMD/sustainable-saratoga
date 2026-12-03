import type { Firestore } from "firebase-admin/firestore";
import { treeDocument } from "@repo/common";
import type { MapMarker, MapMarkersInput } from "@repo/common";

export async function listMapMarkers(
  db: Firestore,
  filters: MapMarkersInput,
): Promise<MapMarker[]> {
  const snapshot = await db.collection("trees").get();
  const docs = snapshot.docs.map((doc) => treeDocument.assert(doc.data()));

  // Count trees per address key from the snapshot itself — avoids a separate
  // treeAddresses read and guarantees treeCount >= 1 for every listed tree.
  const countMap = new Map<string, number>();
  for (const doc of docs) {
    countMap.set(doc.addressKey, (countMap.get(doc.addressKey) ?? 0) + 1);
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
