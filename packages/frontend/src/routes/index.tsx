import type { MapMarker as MapMarkerData, TreeStatus } from "@repo/common";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { FilterSheet } from "@frontend/components/filters/FilterSheet.tsx";
import { MapOverlays } from "@frontend/components/map/MapOverlays.tsx";
import { MapView } from "@frontend/components/map/MapView.tsx";
import { matchesSearch } from "@frontend/lib/search.ts";
import { useMapCamera } from "@frontend/components/map/useMapCamera.ts";
import {
  FilterChips,
  SearchBar,
} from "@frontend/components/search/SearchBar.tsx";
import {
  RecordsPanel,
  RecordsTable,
} from "@frontend/components/landing/DesktopRecords.tsx";
import { TreeList } from "@frontend/components/landing/TreeList.tsx";
import type { SheetState } from "@frontend/components/landing/TreeList.tsx";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";
import {
  DEFAULT_FILTERS,
  STATUSES,
  allStatusesSelected,
  countActiveFilters,
  matchesMembers,
  toMarkerQueryInput,
} from "@frontend/lib/filters.ts";
import type { Filters } from "@frontend/lib/filters.ts";
import { rememberLandingSearch } from "@frontend/lib/landingView.ts";
import { trpc } from "@frontend/lib/trpc.ts";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
import { useSavedList } from "@frontend/lib/useSavedList.ts";
import type { RecordsView } from "@frontend/components/landing/SavedView.tsx";

/** Keeps only a non-empty record ID from the root route's search params. */
export function validateSearch(search: Record<string, unknown>): {
  record?: string;
  sheet?: SheetState;
  view?: "saved";
} {
  const record = search["record"];
  const rawSheet = search["sheet"];
  const view = search["view"] === "saved" ? ("saved" as const) : undefined;

  const sheet: SheetState | undefined =
    rawSheet === "collapsed" ||
    rawSheet === "expanded" ||
    rawSheet === "partial"
      ? rawSheet
      : undefined;

  return {
    ...(typeof record === "string" && record.length > 0 ? { record } : {}),
    ...(sheet === undefined ? {} : { sheet }),
    ...(view === undefined ? {} : { view }),
  };
}

export const Route = createFileRoute("/")({
  validateSearch,
  beforeLoad: ({ context, location }) => {
    if (!context.auth.isAuthed) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
  },
  component: Home,
});

const STATUS_LABEL: Record<TreeStatus, string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

/** Loads map records and composes the map with its overlay controls. */
function Home() {
  const navigate = useNavigate();
  const { record, sheet = "partial", view: viewParam } = Route.useSearch();
  const view: RecordsView = viewParam === "saved" ? "saved" : "all";
  const isDesktop = useIsDesktop();
  const saved = useSavedList();
  const allMarkersQuery = useQuery(trpc.map.markers.queryOptions({}));
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recenterCount, setRecenterCount] = useState(0);
  const [appliedFilters, setAppliedFilters] =
    useState<Filters>(DEFAULT_FILTERS);
  const markersQuery = useQuery(
    trpc.map.markers.queryOptions(toMarkerQueryInput(appliedFilters)),
  );
  const membersQuery = useQuery(trpc.people.activeMembers.queryOptions());
  const memberNames = useMemo(
    () =>
      membersQuery.data &&
      new Map(membersQuery.data.map(({ uid, name }) => [uid, name])),
    [membersQuery.data],
  );

  const activeFilters = [
    ...(appliedFilters.years.length > 0
      ? [
          {
            id: "year",
            label: `Year: ${appliedFilters.years.toSorted((a, b) => b - a).join(", ")}`,
          },
        ]
      : []),
    ...(allStatusesSelected(appliedFilters.statuses)
      ? []
      : [
          {
            id: "status",
            label: `Status: ${STATUSES.filter((status) =>
              appliedFilters.statuses.includes(status),
            )
              .map((status) => STATUS_LABEL[status])
              .join(", ")}`,
          },
        ]),
    ...(appliedFilters.members.length > 0
      ? [
          {
            id: "member",
            label: `Responsible: ${appliedFilters.members
              .map((member) =>
                member === "unassigned"
                  ? "Unassigned"
                  : (memberNames?.get(member) ?? "Former member"),
              )
              .join(", ")}`,
          },
        ]
      : []),
  ];

  function removeFilter(id: string) {
    setAppliedFilters((current) => ({
      ...current,
      ...(id === "year" && { years: [] }),
      ...(id === "status" && { statuses: [...STATUSES] }),
      ...(id === "member" && { members: [] }),
    }));
  }

  const isFiltering =
    query.trim() !== "" || countActiveFilters(appliedFilters) > 0;

  function clearFilters() {
    setQuery("");
    setAppliedFilters(DEFAULT_FILTERS);
  }

  useEffect(() => {
    rememberLandingSearch({
      ...(view === "saved" ? { view: "saved" } : {}),
      sheet,
    });
  }, [view, sheet]);

  const searchOnly =
    query.trim() !== "" && countActiveFilters(appliedFilters) === 0
      ? query.trim()
      : undefined;

  function changeView(next: RecordsView) {
    void navigate({
      to: "/",
      search: (prev) => ({
        sheet: prev.sheet ?? "partial",
        ...(prev.record === undefined ? {} : { record: prev.record }),
        ...(next === "saved" ? { view: "saved" as const } : {}),
      }),
    });
  }

  const markers =
    appliedFilters.statuses.length === 0
      ? []
      : (markersQuery.data ?? []).filter(
          (marker) =>
            matchesSearch(marker, query) &&
            matchesMembers(marker, appliedFilters.members) &&
            (view !== "saved" || saved.ids.has(marker.id)),
        );
  const selectedMarker = findSelectedMarker(markers, record);

  /** Writes the selected marker ID to the URL search state. */
  function handleMarkerSelect(id: string) {
    void navigate({
      to: "/",
      search: (prev) => ({
        sheet: prev.sheet ?? "partial",
        record: id,
        ...(prev.view === "saved" ? { view: "saved" as const } : {}),
      }),
      resetScroll: false,
    });
  }

  /** Updates the sheet state param while preserving other params. */
  function handleSheetChange(newSheet: SheetState) {
    void navigate({
      to: "/",
      search: (prev) => ({
        sheet: newSheet,
        ...(prev.record === undefined ? {} : { record: prev.record }),
        ...(prev.view === "saved" ? { view: "saved" as const } : {}),
      }),
    });
  }

  const filterSheet = (
    <FilterSheet
      open={isFilterOpen}
      onClose={() => setIsFilterOpen(false)}
      applied={appliedFilters}
      onApply={setAppliedFilters}
      query={query}
      savedIds={view === "saved" ? saved.ids : undefined}
    />
  );

  const listProps = {
    markers,
    isLoading: markersQuery.isPending,
    isError: markersQuery.isError,
    memberNames,
    onClearFilters: isFiltering ? clearFilters : undefined,
    view,
    allCount: allMarkersQuery.data?.length ?? null,
    savedCount: saved.isReady ? saved.count : null,
    savedIds: saved.isReady ? saved.ids : undefined,
    savedPending: view === "saved" && saved.isPending,
    savedError: view === "saved" && saved.isError,
    onViewChange: changeView,
    searchOnly,
    onClearSearch: searchOnly ? () => setQuery("") : undefined,
  };

  if (isDesktop) {
    const records = listProps;
    const searchBar = (
      <SearchBar
        inlineFilter
        query={query}
        activeFilterCount={countActiveFilters(appliedFilters)}
        activeFilters={activeFilters}
        onQueryChange={setQuery}
        onFilterClick={() => setIsFilterOpen(true)}
        onRemoveFilter={removeFilter}
      />
    );

    return (
      <main className="flex h-dvh pt-16 pl-18">
        {sheet === "expanded" ? (
          <RecordsTable
            {...records}
            onShowMap={() => handleSheetChange("partial")}
            search={
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-100">{searchBar}</div>
                <FilterChips filters={activeFilters} onRemove={removeFilter} />
              </div>
            }
          />
        ) : (
          <>
            <div className="relative min-w-0 flex-1">
              <MapView
                markers={markers}
                selectedId={selectedMarker?.id}
                onMarkerSelect={handleMarkerSelect}
                renderMarker={renderDesktopMarker}
              >
                <RecordCamera
                  marker={selectedMarker}
                  recenterCount={recenterCount}
                />
                <MapOverlays showNewRecord={false} />
              </MapView>
              <div className="absolute top-6 left-6 z-20 w-100 max-w-[calc(100%-3rem)]">
                {searchBar}
                <FilterChips
                  filters={activeFilters}
                  onRemove={removeFilter}
                  className="mt-3"
                />
              </div>
            </div>
            <RecordsPanel
              {...records}
              selectedId={selectedMarker?.id}
              onSelect={(id) =>
                id === selectedMarker?.id
                  ? setRecenterCount((count) => count + 1)
                  : handleMarkerSelect(id)
              }
              onShowTable={() => handleSheetChange("expanded")}
              className="w-[clamp(26rem,50%,43.75rem)] border-l border-divider"
            />
          </>
        )}
        {filterSheet}
      </main>
    );
  }

  return (
    <main
      className={`relative flex h-dvh flex-col ${sheet === "expanded" ? "pt-16" : ""}`}
    >
      {sheet !== "expanded" && (
        <div className="min-h-0 flex-1">
          <MapView
            markers={markers}
            selectedId={selectedMarker?.id}
            onMarkerSelect={handleMarkerSelect}
            renderMarker={renderMarker}
          >
            <RecordCamera marker={selectedMarker} />
            <MapOverlays
              onNewRecord={() => void navigate({ to: "/records/new" })}
            />
          </MapView>
        </div>
      )}

      <TreeList
        {...listProps}
        selectedId={selectedMarker?.id}
        sheet={sheet}
        onSheetChange={handleSheetChange}
      />

      <div className="absolute top-4 right-4 left-17 z-50">
        <SearchBar
          query={query}
          activeFilterCount={countActiveFilters(appliedFilters)}
          activeFilters={activeFilters}
          onQueryChange={setQuery}
          onFilterClick={() => setIsFilterOpen(true)}
          onRemoveFilter={removeFilter}
        />
      </div>

      {filterSheet}
    </main>
  );
}

/** Finds the marker represented by the optional URL record ID. */
export function findSelectedMarker(
  markers: MapMarkerData[],
  record: string | undefined,
): MapMarkerData | undefined {
  return markers.find((marker) => marker.id === record);
}

/** Pans the map to the marker selected by the URL, and again on each recenter. */
function RecordCamera({
  marker,
  recenterCount = 0,
}: {
  marker?: MapMarkerData;
  recenterCount?: number;
}) {
  const { panTo } = useMapCamera();

  useEffect(() => {
    if (marker) {
      panTo({ lat: marker.lat, lng: marker.lng });
    }
  }, [marker, panTo, recenterCount]);

  return null;
}

/** Draws a record's status pin, enlarged when it is the selected record. */
function renderMarker(marker: MapMarkerData, selected: boolean) {
  return (
    <StatusPin
      status={marker.status}
      width={selected ? 36 : 28}
      selected={selected}
    />
  );
}

/** Desktop pins also name the selected record's address above the pin. */
function renderDesktopMarker(marker: MapMarkerData, selected: boolean) {
  return (
    <span className="flex flex-col items-center gap-1.5">
      {selected && (
        <span className="type-badge rounded-input bg-surface px-3 py-1.5 whitespace-nowrap text-heading shadow-1">
          {marker.address}
        </span>
      )}
      {renderMarker(marker, selected)}
    </span>
  );
}
