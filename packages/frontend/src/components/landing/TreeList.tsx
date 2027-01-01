import type { MapMarker } from "@repo/common";
import { List, MapIcon, SearchX } from "lucide-react";
import { useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";
import {
  SavedEmpty,
  SavedTabs,
} from "@frontend/components/landing/SavedView.tsx";
import type { RecordsView } from "@frontend/components/landing/SavedView.tsx";
import { TreeRow } from "@frontend/components/landing/TreeRow.tsx";
import { byAddress } from "@frontend/lib/recordSort.ts";

export type SheetState = "collapsed" | "partial" | "expanded";

interface TreeListProps {
  markers: MapMarker[] | undefined;
  isLoading: boolean;
  isError: boolean;
  selectedId?: string;
  sheet: SheetState;
  onSheetChange: (sheet: SheetState) => void;
  /** Member names by UID, once loaded. */
  memberNames?: ReadonlyMap<string, string>;
  /** Shown in the empty state while a search or filter is active. */
  onClearFilters?: () => void;
  view?: RecordsView;
  savedCount?: number | null;
  savedIds?: ReadonlySet<string>;
  savedPending?: boolean;
  savedError?: boolean;
  emptySavedCopy?: string;
  onViewChange?: (view: RecordsView) => void;
  /** Search text when the only active constraint is the search box. */
  searchOnly?: string;
  onClearSearch?: () => void;
}

export function TreeList({
  markers,
  isLoading,
  isError,
  selectedId,
  sheet,
  onSheetChange,
  memberNames,
  onClearFilters,
  view = "all",
  savedCount = null,
  savedIds,
  savedPending = false,
  savedError = false,
  emptySavedCopy,
  onViewChange,
  searchOnly,
  onClearSearch,
}: TreeListProps) {
  const records = (markers ?? []).toSorted(byAddress);

  function responsibleName(issuedBy: string): string | null {
    if (!memberNames) return null;
    if (issuedBy === "unassigned") return "Unassigned";
    return memberNames.get(issuedBy) ?? "Former member";
  }

  // Drag-to-snap: track the Y position where the drag started.
  const dragStartY = useRef<number | null>(null);
  const didDrag = useRef(false);

  function handleDragStart(e: PointerEvent<HTMLButtonElement>) {
    didDrag.current = false;
    dragStartY.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleDragEnd(e: PointerEvent<HTMLButtonElement>) {
    if (dragStartY.current === null) return;
    const delta = dragStartY.current - e.clientY;
    dragStartY.current = null;
    didDrag.current = Math.abs(delta) > 40;

    if (sheet === "collapsed" && delta > 40) onSheetChange("partial");
    else if (sheet === "partial" && delta > 40) onSheetChange("expanded");
    else if (sheet === "partial" && delta < -40) onSheetChange("collapsed");
    else if (sheet === "expanded" && delta < -40) onSheetChange("partial");
  }

  // Tap the handle to cycle states. e.detail === 0 means keyboard-triggered.
  function handleHandleTap(e: MouseEvent<HTMLButtonElement>) {
    const skipClick = didDrag.current && e.detail !== 0;
    didDrag.current = false;
    if (skipClick) return;
    if (sheet === "collapsed") onSheetChange("partial");
    else if (sheet === "partial") onSheetChange("expanded");
    else onSheetChange("partial");
  }

  const isExpanded = sheet === "expanded";
  const isCollapsed = sheet === "collapsed";

  return (
    <div
      className={`relative flex flex-col rounded-t-lg bg-surface shadow-sheet${isExpanded ? " flex-1 min-h-0" : isCollapsed ? " shrink-0" : " h-[57%] min-h-0 shrink-0"}`}
    >
      {/* Drag handle — drag up to expand, drag down to collapse */}
      <button
        type="button"
        className="mx-auto mt-2 mb-1 h-1 w-10 cursor-row-resize rounded-full bg-line-subtle touch-none"
        aria-label="Resize sheet"
        onPointerDown={handleDragStart}
        onPointerUp={handleDragEnd}
        onPointerCancel={() => {
          dragStartY.current = null;
        }}
        onClick={handleHandleTap}
      />

      {/* Header row — always visible */}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <h2 className="type-h2 text-heading">
          {view === "saved" ? "Saved" : "Records"}
          {!isLoading && !isError && ` (${records.length})`}
        </h2>

        <button
          type="button"
          onClick={() =>
            onSheetChange(
              isExpanded ? "partial" : isCollapsed ? "partial" : "expanded",
            )
          }
          className="type-control flex h-9 items-center gap-2 rounded-pill border border-line px-3 text-primary"
        >
          {isExpanded ? (
            <>
              <MapIcon aria-hidden="true" className="size-4.5" />
              Show map
            </>
          ) : (
            <>
              <List aria-hidden="true" className="size-4.5" />
              Expand list
            </>
          )}
        </button>
      </div>

      {!isCollapsed && onViewChange && (
        <SavedTabs
          view={view}
          savedCount={savedCount}
          onChange={onViewChange}
        />
      )}

      {/* List content — hidden when collapsed */}
      {!isCollapsed &&
        (view === "saved" &&
        !savedPending &&
        !savedError &&
        savedCount === 0 ? (
          <SavedEmpty
            copy={
              emptySavedCopy ??
              "Save trees you want to revisit: open a record, tap ⋮ and choose Save. Only you see what you've saved."
            }
            onShowAll={() => onViewChange?.("all")}
          />
        ) : isLoading ||
          savedPending ||
          isError ||
          savedError ||
          records.length === 0 ? (
          <ListStatus
            isLoading={isLoading || savedPending}
            isError={isError || savedError}
            onClearFilters={onClearFilters}
            searchOnly={searchOnly}
            onClearSearch={onClearSearch}
          />
        ) : (
          <ul className="flex-1 overflow-y-auto border-t border-divider">
            {records.map((marker) => (
              <li key={marker.id}>
                <TreeRow
                  marker={marker}
                  selectedId={selectedId}
                  responsible={responsibleName(marker.issuedBy)}
                  saved={savedIds?.has(marker.id) ?? false}
                />
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

/** Loading, error, or "no records match" message in place of the records. */
export function ListStatus({
  isLoading,
  isError,
  onClearFilters,
  searchOnly,
  onClearSearch,
}: {
  isLoading: boolean;
  isError: boolean;
  onClearFilters?: () => void;
  searchOnly?: string;
  onClearSearch?: () => void;
}) {
  if (isLoading) {
    return (
      <p className="type-body-sm px-4 py-8 text-center text-body-muted">
        Loading...
      </p>
    );
  }
  if (isError) {
    return (
      <p className="type-body-sm px-4 py-8 text-center text-error">
        The records couldn&apos;t load.
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <span className="mb-1 grid size-14 place-items-center rounded-full bg-pressed text-icon-primary">
        <SearchX aria-hidden="true" className="size-6" />
      </span>
      <p className="type-body-strong">No records match</p>
      <p className="type-body-sm text-body-muted">
        {searchOnly
          ? `Nothing matches "${searchOnly}".`
          : "Nothing matches the search and filters together."}
      </p>
      {searchOnly && onClearSearch ? (
        <button
          type="button"
          onClick={onClearSearch}
          className="type-btn-secondary mt-3 h-control rounded-pill border border-primary bg-surface px-6 text-primary hover:bg-hover"
        >
          Clear search
        </button>
      ) : (
        onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="type-btn-secondary mt-3 h-control rounded-pill border border-primary bg-surface px-6 text-primary hover:bg-hover"
          >
            Clear filters
          </button>
        )
      )}
    </div>
  );
}
