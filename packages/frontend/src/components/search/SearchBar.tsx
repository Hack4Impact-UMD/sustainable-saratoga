import { Funnel, Search, X } from "lucide-react";
import { Button } from "@frontend/components/ui/button.tsx";
import { Input } from "@frontend/components/ui/input.tsx";

type SearchBarProps = {
  query: string;
  activeFilterCount: number;
  onQueryChange: (query: string) => void;
  onFilterClick: () => void;
  activeFilters: { id: string; label: string }[];
  onRemoveFilter: (id: string) => void;
  /** Desktop: the filter button sits inside the search field and the chips render separately. */
  inlineFilter?: boolean;
};

export function SearchBar({
  query,
  activeFilterCount,
  onQueryChange,
  onFilterClick,
  activeFilters,
  onRemoveFilter,
  inlineFilter = false,
}: SearchBarProps) {
  const filterButton = (
    <button
      type="button"
      onClick={onFilterClick}
      aria-label={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""}`}
      className={
        inlineFilter
          ? "relative grid size-9 shrink-0 place-items-center rounded-pill text-icon-primary hover:bg-hover"
          : "relative grid size-12 shrink-0 place-items-center rounded-pill bg-surface text-icon-primary shadow-1 hover:bg-hover"
      }
    >
      <Funnel
        aria-hidden="true"
        className={inlineFilter ? "size-5" : "size-6"}
      />

      {activeFilterCount > 0 && (
        <span
          className={`type-badge absolute flex items-center justify-center rounded-pill bg-primary text-on-primary ${inlineFilter ? "-top-0.5 -right-0.5 size-4 text-[11px]" : "-top-1 -right-1 size-5"}`}
        >
          {activeFilterCount}
        </span>
      )}
    </button>
  );

  return (
    <div className="w-full">
      <div className="flex items-center gap-2">
        <div className="relative h-11 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 z-10 size-5.5 -translate-y-1/2 text-icon-primary"
          />

          <Input
            type="text"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search records"
            aria-label="Search trees"
            className={`type-body h-11 w-full rounded-pill border-line-subtle bg-surface pl-11.5 text-body shadow-1 placeholder:text-body-muted focus-visible:border-primary focus-visible:shadow-field-focus focus-visible:ring-0 ${inlineFilter ? (query ? "pr-22" : "pr-13") : query ? "pr-12" : "pr-4"}`}
          />

          {(query.length > 0 || inlineFilter) && (
            <div className="absolute inset-y-0 right-2 z-10 flex items-center gap-1">
              {query.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Clear search"
                  onClick={() => onQueryChange("")}
                >
                  <X />
                </Button>
              )}
              {inlineFilter && filterButton}
            </div>
          )}
        </div>

        {!inlineFilter && filterButton}
      </div>

      {!inlineFilter && (
        <FilterChips
          filters={activeFilters}
          onRemove={onRemoveFilter}
          className="mt-2"
        />
      )}
    </div>
  );
}

/** Removable chips for selected filters. */
export function FilterChips({
  filters,
  onRemove,
  className = "",
}: {
  filters: { id: string; label: string }[];
  onRemove: (id: string) => void;
  className?: string;
}) {
  if (filters.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {filters.map((filter) => (
        <button
          key={filter.id}
          type="button"
          onClick={() => onRemove(filter.id)}
          className="type-chip inline-flex items-center gap-1.5 rounded-pill border border-line-subtle bg-surface px-3 py-1 text-body shadow-1 hover:bg-hover"
          aria-label={`Remove ${filter.label} filter`}
        >
          {filter.label}
          <X aria-hidden="true" className="size-3.5 text-icon-primary" />
        </button>
      ))}
    </div>
  );
}
