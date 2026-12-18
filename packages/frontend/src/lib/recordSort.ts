import type { MapMarker } from "@repo/common";

export const STATUS_LABEL: Record<MapMarker["status"], string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

function compareText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/** "12 Maple Hollow Ln" sorts by street, then house number, then tree number. */
export function byAddress(a: MapMarker, b: MapMarker): number {
  const [streetA, houseA] = splitAddress(a.address);
  const [streetB, houseB] = splitAddress(b.address);
  return (
    compareText(streetA, streetB) ||
    compareText(houseA, houseB) ||
    a.treeNumber - b.treeNumber
  );
}

function splitAddress(address: string): [street: string, house: string] {
  const match = /^(\d\S*)\s+(.+)$/.exec(address.trim());
  return match?.[1] && match[2] ? [match[2], match[1]] : [address, ""];
}

export function responsibleName(
  memberNames: ReadonlyMap<string, string> | undefined,
  issuedBy: string,
): string | null {
  if (!memberNames) return null;
  if (issuedBy === "unassigned") return "Unassigned";
  return memberNames.get(issuedBy) ?? "Former member";
}

export type SortColumn = "address" | "status" | "assigned" | "species" | "year";
export type SortDirection = "asc" | "desc";
export interface Sort {
  column: SortColumn;
  direction: SortDirection;
}

/** Sorts records by a table column; blank values stay at the bottom either way. */
export function sortRecords(
  markers: MapMarker[],
  sort: Sort | null,
  memberNames?: ReadonlyMap<string, string>,
): MapMarker[] {
  const byDefault = markers.toSorted(byAddress);
  if (!sort) return byDefault;
  const sign = sort.direction === "asc" ? 1 : -1;
  if (sort.column === "address") {
    return byDefault.toSorted((a, b) => sign * byAddress(a, b));
  }
  if (sort.column === "year") {
    return byDefault.toSorted((a, b) => sign * (a.seasonYear - b.seasonYear));
  }
  const value = (marker: MapMarker) =>
    sort.column === "status"
      ? STATUS_LABEL[marker.status]
      : sort.column === "species"
        ? (marker.species ?? "")
        : (responsibleName(memberNames, marker.issuedBy) ?? "");
  return byDefault.toSorted((a, b) => {
    const [valueA, valueB] = [value(a), value(b)];
    if (!valueA || !valueB) return Number(!valueA) - Number(!valueB);
    return (
      sign *
      valueA.localeCompare(valueB, undefined, {
        numeric: true,
        sensitivity: "base",
      })
    );
  });
}
