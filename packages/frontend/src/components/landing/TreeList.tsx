import type { MapMarker } from "@repo/common";
import { List, Plus } from "lucide-react";
import { useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { TreeRow } from "@frontend/components/landing/TreeRow.tsx";

export type SheetState = "collapsed" | "partial" | "expanded";

function compareText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/** "12 Maple Hollow Ln" sorts by street, then house number, then tree number. */
function byAddress(a: MapMarker, b: MapMarker): number {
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

interface TreeListProps {
  markers: MapMarker[] | undefined;
  isLoading: boolean;
  isError: boolean;
  selectedId?: string;
  sheet: SheetState;
  onSheetChange: (sheet: SheetState) => void;
  /** Member names by UID, once loaded. */
  memberNames?: ReadonlyMap<string, string>;
}

export function TreeList({
  markers,
  isLoading,
  isError,
  selectedId,
  sheet,
  onSheetChange,
  memberNames,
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
          Records{!isLoading && !isError && ` (${records.length})`}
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
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="1"
                  y="3"
                  width="14"
                  height="10"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path d="M1 6h14" stroke="currentColor" strokeWidth="1.5" />
              </svg>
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

      {/* List content — hidden when collapsed */}
      {!isCollapsed &&
        (isLoading ? (
          <p className="type-body-sm px-4 py-8 text-center text-body-muted">
            Loading...
          </p>
        ) : isError ? (
          <p className="type-body-sm px-4 py-8 text-center text-error">
            The records couldn&apos;t load.
          </p>
        ) : records.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
            <p className="type-body-strong">No records match</p>
            <p className="type-body-sm text-body-muted">
              Nothing matches the search and filters together.
            </p>
          </div>
        ) : (
          <ul className="flex-1 overflow-y-auto border-t border-divider">
            {records.map((marker) => (
              <li key={marker.id}>
                <TreeRow
                  marker={marker}
                  selectedId={selectedId}
                  responsible={responsibleName(marker.issuedBy)}
                />
              </li>
            ))}
          </ul>
        ))}

      {/* Add record */}
      <div
        className={`px-4 pb-4 pt-2${isCollapsed ? " border-t border-line-subtle" : ""}`}
      >
        <Link
          to="/records/new"
          className="flex h-control w-full items-center justify-center gap-2 rounded-pill border-2 border-primary bg-surface type-btn-secondary text-primary hover:bg-hover"
        >
          <Plus size={20} aria-hidden="true" />
          Add record
        </Link>
      </div>
    </div>
  );
}
