import { Menu } from "@base-ui/react/menu";
import type { MapMarker } from "@repo/common";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  MapIcon,
  Plus,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import {
  RecordsViewMenu,
  SavedBookmark,
  SavedEmpty,
} from "@frontend/components/landing/SavedView.tsx";
import type { RecordsView } from "@frontend/components/landing/SavedView.tsx";
import { ListStatus } from "@frontend/components/landing/TreeList.tsx";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";
import {
  STATUS_LABEL,
  byAddress,
  responsibleName,
  sortRecords,
} from "@frontend/lib/recordSort.ts";
import type {
  Sort,
  SortColumn,
  SortDirection,
} from "@frontend/lib/recordSort.ts";

interface RecordsProps {
  markers: MapMarker[];
  isLoading: boolean;
  isError: boolean;
  /** Member names by UID, once loaded. */
  memberNames?: ReadonlyMap<string, string>;
  onClearFilters?: () => void;
  view?: RecordsView;
  allCount?: number | null;
  savedCount?: number | null;
  savedIds?: ReadonlySet<string>;
  savedPending?: boolean;
  savedError?: boolean;
  emptySavedCopy?: string;
  onViewChange?: (view: RecordsView) => void;
  searchOnly?: string;
  onClearSearch?: () => void;
}

function recordLabel(marker: MapMarker): string {
  return marker.treeCount > 1
    ? `${marker.address} · Tree #${marker.treeNumber}`
    : marker.address;
}

function RecordsHeading({
  count,
  title = "Records",
  className,
  children,
}: {
  count: number | null;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className,
      )}
    >
      <h1 className="type-h1 whitespace-nowrap text-heading">
        {title}
        {count !== null && ` (${count})`}
      </h1>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void navigate({ to: "/records/new" })}
          className="type-btn-primary flex h-11 items-center gap-2 whitespace-nowrap rounded-pill bg-primary px-5 text-on-primary hover:bg-primary-hover active:bg-primary-pressed"
        >
          <Plus aria-hidden="true" className="size-5" />
          New record
        </button>
        <button
          type="button"
          disabled // Export isn't built yet
          className={headerButtonClass}
        >
          <Download aria-hidden="true" className="size-5" />
          Export
        </button>
        {children}
      </div>
    </div>
  );
}

const headerButtonClass =
  "type-btn-secondary flex h-11 items-center gap-2 whitespace-nowrap rounded-pill border border-primary bg-surface px-4 text-primary enabled:hover:bg-hover disabled:cursor-not-allowed disabled:border-line disabled:text-disabled";

/** "Records (N)" list beside the desktop map. */
export function RecordsPanel({
  markers,
  isLoading,
  isError,
  memberNames,
  onClearFilters,
  view = "all",
  allCount = null,
  savedCount = null,
  savedIds,
  savedPending = false,
  savedError = false,
  emptySavedCopy,
  onViewChange,
  searchOnly,
  onClearSearch,
  selectedId,
  onSelect,
  onShowTable,
  className,
}: RecordsProps & {
  selectedId?: string;
  onSelect: (id: string) => void;
  onShowTable: () => void;
  className?: string;
}) {
  const records = markers.toSorted(byAddress);
  const ready = !isLoading && !isError && !savedPending && !savedError;
  const emptySaved = view === "saved" && ready && savedCount === 0;

  return (
    <section
      aria-label="Records"
      className={cn("flex min-h-0 flex-col bg-surface", className)}
    >
      <RecordsHeading
        title={view === "saved" ? "Saved" : "Records"}
        count={ready ? records.length : null}
        className="border-b border-divider py-6 pr-7 pl-7"
      >
        {onViewChange && (
          <RecordsViewMenu
            view={view}
            allCount={allCount}
            savedCount={savedCount}
            onViewChange={onViewChange}
            onShowTable={onShowTable}
          />
        )}
      </RecordsHeading>

      {emptySaved ? (
        <SavedEmpty
          copy={
            emptySavedCopy ??
            "Save trees you want to revisit: open a record, choose ⋮ and Save. Only you see what you've saved."
          }
          onShowAll={() => onViewChange?.("all")}
        />
      ) : !ready || records.length === 0 ? (
        <ListStatus
          isLoading={isLoading || savedPending}
          isError={isError || savedError}
          onClearFilters={onClearFilters}
          searchOnly={searchOnly}
          onClearSearch={onClearSearch}
        />
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {records.map((marker) => (
            <li key={marker.id}>
              <PanelRow
                marker={marker}
                selected={marker.id === selectedId}
                responsible={responsibleName(memberNames, marker.issuedBy)}
                saved={savedIds?.has(marker.id) ?? false}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PanelRow({
  marker,
  selected,
  responsible,
  saved,
  onSelect,
}: {
  marker: MapMarker;
  selected: boolean;
  responsible: string | null;
  saved: boolean;
  onSelect: (id: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected) {
      rowRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selected]);

  return (
    <div
      ref={rowRef}
      className={cn(
        "flex h-[73px] items-center border-b border-divider",
        selected && "bg-pressed shadow-row-selected",
      )}
    >
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        onClick={() => onSelect(marker.id)}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-4 self-stretch pl-6 text-left",
          !selected && "hover:bg-hover",
        )}
      >
        <StatusPin status={marker.status} width={24} selected={selected} />
        <span className="flex min-w-0 flex-col">
          <span className="type-h3 flex min-w-0 items-center gap-1.5 text-heading">
            <span className="truncate">{recordLabel(marker)}</span>
            {saved && <SavedBookmark />}
          </span>
          <span className="type-body-sm truncate text-body-muted">
            {STATUS_LABEL[marker.status]}
            {responsible && ` · ${responsible}`}
          </span>
        </span>
      </button>
      <Link
        to="/records/$recordId"
        params={{ recordId: marker.id }}
        aria-label={`Open ${recordLabel(marker)}`}
        className="mr-4 grid size-11 shrink-0 place-items-center rounded-pill text-icon-secondary hover:bg-hover"
      >
        <ChevronRight aria-hidden="true" className="size-5.5" />
      </Link>
    </div>
  );
}

interface SortOption {
  direction: SortDirection;
  label: string;
  icon: LucideIcon;
}

const A_TO_Z: SortOption[] = [
  { direction: "asc", label: "A to Z", icon: ArrowDown },
  { direction: "desc", label: "Z to A", icon: ArrowUp },
];

const COLUMNS: {
  id: SortColumn;
  label: string;
  options: SortOption[];
  className: string;
}[] = [
  {
    id: "address",
    label: "Address & tree",
    options: A_TO_Z,
    className: "w-[33%]",
  },
  { id: "status", label: "Status", options: A_TO_Z, className: "w-[15%]" },
  {
    id: "assigned",
    label: "Assigned to",
    options: A_TO_Z,
    className: "w-[17%]",
  },
  { id: "species", label: "Species", options: A_TO_Z, className: "w-[19%]" },
  {
    id: "year",
    label: "Year",
    options: [
      { direction: "desc", label: "Newest to oldest", icon: ArrowDown },
      { direction: "asc", label: "Oldest to newest", icon: ArrowUp },
    ],
    className: "w-24",
  },
];

/** Full-width sortable records table that replaces the desktop map. */
export function RecordsTable({
  markers,
  isLoading,
  isError,
  memberNames,
  onClearFilters,
  view = "all",
  allCount = null,
  savedCount = null,
  savedIds,
  savedPending = false,
  savedError = false,
  emptySavedCopy,
  onViewChange,
  searchOnly,
  onClearSearch,
  onShowMap,
  search,
}: RecordsProps & {
  onShowMap: () => void;
  /** Search field and filter chips. */
  search: ReactNode;
}) {
  const [sort, setSort] = useState<Sort | null>(null);
  const records = sortRecords(markers, sort, memberNames);
  const ready = !isLoading && !isError && !savedPending && !savedError;
  const emptySaved = view === "saved" && ready && savedCount === 0;

  return (
    <section
      aria-label="Records"
      className="flex min-h-0 flex-1 flex-col bg-surface"
    >
      <div className="px-7 pt-6 pb-5">
        <RecordsHeading
          title={view === "saved" ? "Saved" : "Records"}
          count={ready ? records.length : null}
        >
          {onViewChange && (
            <RecordsViewMenu
              view={view}
              allCount={allCount}
              savedCount={savedCount}
              onViewChange={onViewChange}
            />
          )}
          <button
            type="button"
            onClick={onShowMap}
            className={headerButtonClass}
          >
            <MapIcon aria-hidden="true" className="size-5" />
            Back to map
          </button>
        </RecordsHeading>
        <div className="mt-4">{search}</div>
      </div>

      {emptySaved ? (
        <SavedEmpty
          copy={
            emptySavedCopy ??
            "Save trees you want to revisit: open a record, choose ⋮ and Save. Only you see what you've saved."
          }
          onShowAll={() => onViewChange?.("all")}
        />
      ) : !ready || records.length === 0 ? (
        <div className="border-t border-divider">
          <ListStatus
            isLoading={isLoading || savedPending}
            isError={isError || savedError}
            onClearFilters={onClearFilters}
            searchOnly={searchOnly}
            onClearSearch={onClearSearch}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full table-fixed border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-pressed">
              <tr className="h-13 border-y border-divider">
                <th className="w-[78px]">
                  <span className="sr-only">Status pin</span>
                </th>
                {COLUMNS.map((column) => (
                  <SortHeader
                    key={column.id}
                    column={column}
                    sort={sort}
                    onSortChange={setSort}
                  />
                ))}
                <th className="w-14">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((marker) => (
                <tr
                  key={marker.id}
                  className="relative h-[61px] border-b border-divider hover:bg-hover focus-within:shadow-row-focus"
                >
                  <td className="pl-7">
                    <StatusPin status={marker.status} width={24} />
                  </td>
                  <td className="truncate pr-4">
                    <Link
                      to="/records/$recordId"
                      params={{ recordId: marker.id }}
                      aria-label={recordLabel(marker)}
                      className="type-h3 text-heading outline-none after:absolute after:inset-0"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{recordLabel(marker)}</span>
                        {savedIds?.has(marker.id) && <SavedBookmark />}
                      </span>
                    </Link>
                  </td>
                  <td className="type-body truncate pr-4 text-body">
                    {STATUS_LABEL[marker.status]}
                  </td>
                  <td className="type-body truncate pr-4 text-body">
                    {responsibleName(memberNames, marker.issuedBy)}
                  </td>
                  <td className="type-body truncate pr-4 text-body">
                    {marker.species}
                  </td>
                  <td className="type-body pr-4 text-body tabular-nums">
                    {marker.seasonYear}
                  </td>
                  <td>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-5.5 text-icon-secondary"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SortHeader({
  column,
  sort,
  onSortChange,
}: {
  column: (typeof COLUMNS)[number];
  sort: Sort | null;
  onSortChange: (sort: Sort | null) => void;
}) {
  const direction = sort?.column === column.id ? sort.direction : null;
  const HeaderIcon =
    direction === "asc"
      ? ArrowUp
      : direction === "desc"
        ? ArrowDown
        : ChevronDown;

  return (
    <th
      className={column.className}
      aria-label={column.label}
      aria-sort={
        direction === "asc"
          ? "ascending"
          : direction === "desc"
            ? "descending"
            : undefined
      }
    >
      <Menu.Root>
        <Menu.Trigger
          className={cn(
            "type-body-sm -ml-2 inline-flex h-9 items-center gap-1.5 rounded-md px-2 font-bold text-body hover:bg-hover data-popup-open:bg-selected",
            direction && "text-primary",
          )}
        >
          {column.label}
          <HeaderIcon aria-hidden="true" className="size-4" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            side="bottom"
            align={column.id === "year" ? "end" : "start"}
            sideOffset={8}
            className="z-50"
          >
            <Menu.Popup className="w-65 rounded-md border border-divider bg-surface p-2 shadow-2 outline-none">
              <Menu.Group>
                <Menu.GroupLabel className="type-body-sm px-3 pt-2 pb-2 font-bold text-body">
                  Sort by {column.label}
                </Menu.GroupLabel>
                <Menu.RadioGroup
                  value={direction}
                  onValueChange={(value: SortDirection) =>
                    onSortChange({ column: column.id, direction: value })
                  }
                >
                  {column.options.map(
                    ({ direction: value, label, icon: Icon }) => (
                      <Menu.RadioItem
                        key={value}
                        value={value}
                        closeOnClick
                        className="type-body flex h-12 cursor-default items-center gap-3 rounded-md px-3 text-body outline-none data-checked:bg-selected data-checked:font-bold data-checked:text-primary data-highlighted:bg-hover data-checked:data-highlighted:bg-selected"
                      >
                        <Icon aria-hidden="true" className="size-4.5" />
                        <span className="flex-1">{label}</span>
                        <Menu.RadioItemIndicator>
                          <Check aria-hidden="true" className="size-5" />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                    ),
                  )}
                </Menu.RadioGroup>
              </Menu.Group>
              <Menu.Separator className="mx-1 my-1 h-px bg-divider" />
              <Menu.Item
                onClick={() => onSortChange(null)}
                className="type-body flex h-12 cursor-default items-center gap-3 rounded-md px-3 text-body outline-none data-highlighted:bg-hover"
              >
                <X aria-hidden="true" className="size-4.5" />
                Clear sort
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </th>
  );
}
