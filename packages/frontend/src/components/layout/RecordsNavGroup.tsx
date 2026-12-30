import { Link, useLocation } from "@tanstack/react-router";
import { Bookmark, ChevronDown, Map, Trash2 } from "lucide-react";
import { useState } from "react";
import type { SheetState } from "@frontend/components/landing/TreeList.tsx";
import { useSavedList } from "@frontend/lib/useSavedList.ts";

const menuItemClass = "flex h-12 w-full items-center gap-3 rounded-md px-3";

function savedSearch(
  pathname: string,
  search: unknown,
): { view: "saved"; sheet?: SheetState } {
  const sheet =
    typeof search === "object" &&
    search !== null &&
    "sheet" in search &&
    (search.sheet === "collapsed" ||
      search.sheet === "partial" ||
      search.sheet === "expanded")
      ? search.sheet
      : undefined;
  if (pathname !== "/" || sheet === undefined) return { view: "saved" };
  return { view: "saved", sheet: sheet === "collapsed" ? "partial" : sheet };
}

/** Records group shared by the phone drawer and the expanded desktop menu. */
export function RecordsNavGroup({
  isAdmin,
  onNavigate,
  showDeleted = true,
}: {
  isAdmin: boolean;
  onNavigate: () => void;
  /** Phone moves Recently deleted into this group. Desktop keeps it in Administration. */
  showDeleted?: boolean;
}) {
  const { pathname, search } = useLocation();
  const saved = useSavedList();
  const [open, setOpen] = useState(true);
  const view =
    pathname === "/" &&
    typeof search === "object" &&
    search !== null &&
    "view" in search &&
    search.view === "saved"
      ? "saved"
      : "all";
  const onRecords =
    (pathname === "/" || pathname.startsWith("/records/")) &&
    pathname !== "/records/recently-deleted";
  const allSelected = onRecords && !(pathname === "/" && view === "saved");
  const savedSelected = pathname === "/" && view === "saved";
  const deletedSelected = pathname === "/records/recently-deleted";
  const count = saved.isReady ? ` (${saved.count})` : "";

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`${menuItemClass} type-btn-secondary text-body hover:bg-hover`}
      >
        <Map aria-hidden="true" className="size-5 shrink-0 text-icon-primary" />
        <span className="flex-1 text-left">Records</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`}
        />
      </button>
      {open && (
        <div className="mt-1 space-y-1 pl-4">
          <Link
            to="/"
            search={{}}
            onClick={onNavigate}
            aria-current={allSelected ? "page" : undefined}
            className={`${menuItemClass} ${
              allSelected
                ? "type-btn-primary bg-selected text-primary"
                : "type-btn-secondary text-body hover:bg-hover"
            }`}
          >
            All records
          </Link>
          <Link
            to="/"
            search={savedSearch(pathname, search)}
            onClick={onNavigate}
            aria-current={savedSelected ? "page" : undefined}
            className={`${menuItemClass} ${
              savedSelected
                ? "type-btn-primary bg-selected text-primary"
                : "type-btn-secondary text-body hover:bg-hover"
            }`}
          >
            <Bookmark
              aria-hidden="true"
              className="size-5 shrink-0 text-icon-primary"
            />
            Saved{count}
          </Link>
          {isAdmin && showDeleted && (
            <Link
              to="/records/recently-deleted"
              onClick={onNavigate}
              aria-current={deletedSelected ? "page" : undefined}
              className={`${menuItemClass} ${
                deletedSelected
                  ? "type-btn-primary bg-selected text-body"
                  : "type-btn-secondary text-body hover:bg-hover"
              }`}
            >
              <Trash2
                aria-hidden="true"
                className="size-5 shrink-0 text-icon-primary"
              />
              Recently deleted
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
