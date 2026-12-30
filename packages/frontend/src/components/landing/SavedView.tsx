import { Menu } from "@base-ui/react/menu";
import { Bookmark, Check, ChevronDown, List } from "lucide-react";

export type RecordsView = "all" | "saved";

/** Filled bookmark shown after a saved record's title. */
export function SavedBookmark() {
  return (
    <>
      <Bookmark
        aria-hidden="true"
        className="size-4 shrink-0 fill-current text-primary"
      />
      <span className="sr-only">, saved</span>
    </>
  );
}

const tabClass =
  "type-control h-9 rounded-pill px-4 focus-visible:outline-2 focus-visible:outline-offset-2";

/** Phone tabs that switch between all records and the saved list. */
export function SavedTabs({
  view,
  savedCount,
  onChange,
}: {
  view: RecordsView;
  savedCount: number | null;
  onChange: (view: RecordsView) => void;
}) {
  return (
    <div
      className="flex gap-2 px-4 pb-3"
      role="tablist"
      aria-label="Records view"
    >
      <button
        type="button"
        role="tab"
        aria-selected={view === "all"}
        className={`${tabClass} ${
          view === "all"
            ? "bg-selected text-primary"
            : "border border-line text-body"
        }`}
        onClick={() => onChange("all")}
      >
        All records
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === "saved"}
        className={`${tabClass} ${
          view === "saved"
            ? "bg-selected text-primary"
            : "border border-line text-body"
        }`}
        onClick={() => onChange("saved")}
      >
        Saved{savedCount === null ? "" : ` (${savedCount})`}
      </button>
    </div>
  );
}

const headerButtonClass =
  "type-btn-secondary flex h-11 items-center gap-2 whitespace-nowrap rounded-pill border border-primary bg-surface px-4 text-primary hover:bg-hover";

/** Desktop menu for All records, Saved, and the table view. */
export function RecordsViewMenu({
  view,
  allCount,
  savedCount,
  onViewChange,
  onShowTable,
}: {
  view: RecordsView;
  allCount: number | null;
  savedCount: number | null;
  onViewChange: (view: RecordsView) => void;
  onShowTable?: () => void;
}) {
  const label =
    view === "saved"
      ? `Saved${savedCount === null ? "" : ` (${savedCount})`}`
      : "All records";

  return (
    <Menu.Root>
      <Menu.Trigger type="button" className={headerButtonClass}>
        <List aria-hidden="true" className="size-5" />
        {label}
        <ChevronDown aria-hidden="true" className="size-4" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          className="z-50"
        >
          <Menu.Popup className="w-57 rounded-md border border-line bg-surface py-1 shadow-2 outline-none">
            <Menu.RadioGroup
              value={view}
              onValueChange={(value: RecordsView) => onViewChange(value)}
            >
              <Menu.RadioItem
                value="all"
                closeOnClick
                className="type-body flex h-12 cursor-pointer items-center gap-3 px-3 text-body outline-none data-highlighted:bg-hover data-checked:font-bold data-checked:text-primary"
              >
                <span className="flex-1">
                  All records{allCount === null ? "" : ` (${allCount})`}
                </span>
                <Menu.RadioItemIndicator>
                  <Check aria-hidden="true" className="size-5" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
              <Menu.RadioItem
                value="saved"
                closeOnClick
                className="type-body flex h-12 cursor-pointer items-center gap-3 px-3 text-body outline-none data-highlighted:bg-hover data-checked:font-bold data-checked:text-primary"
              >
                <span className="flex-1">
                  Saved{savedCount === null ? "" : ` (${savedCount})`}
                </span>
                <Menu.RadioItemIndicator>
                  <Check aria-hidden="true" className="size-5" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            </Menu.RadioGroup>
            {onShowTable && (
              <>
                <Menu.Separator className="my-1 h-px bg-divider" />
                <Menu.Item
                  className="type-body flex h-12 cursor-pointer items-center px-3 text-body outline-none data-highlighted:bg-hover"
                  onClick={onShowTable}
                >
                  Open table view
                </Menu.Item>
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** Empty saved list, or the existing no-match state. */
export function SavedEmpty({
  copy,
  onShowAll,
}: {
  copy: string;
  onShowAll: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <span className="mb-1 grid size-14 place-items-center rounded-full bg-pressed text-icon-primary">
        <Bookmark aria-hidden="true" className="size-6" />
      </span>
      <p className="type-body-strong text-heading">No saved records yet</p>
      <p className="type-body-sm text-body-muted">{copy}</p>
      <button
        type="button"
        onClick={onShowAll}
        className="type-btn-secondary mt-3 h-control rounded-pill border border-primary bg-surface px-6 text-primary hover:bg-hover"
      >
        Show all records
      </button>
    </div>
  );
}
