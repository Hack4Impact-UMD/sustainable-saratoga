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
};

export function SearchBar({
  query,
  activeFilterCount,
  onQueryChange,
  onFilterClick,
  activeFilters,
  onRemoveFilter,
}: SearchBarProps) {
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
            className={`type-body h-11 w-full rounded-pill border-line-subtle bg-surface pl-11.5 text-body shadow-1 placeholder:text-body-muted focus-visible:border-primary focus-visible:shadow-field-focus focus-visible:ring-0 ${query ? "pr-12" : "pr-4"}`}
          />

          {query.length > 0 && (
            <div className="absolute inset-y-0 right-2 z-10 flex items-center">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear search"
                onClick={() => onQueryChange("")}
              >
                <X />
              </Button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onFilterClick}
          aria-label={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""}`}
          className="relative grid size-12 shrink-0 place-items-center rounded-pill bg-surface text-icon-primary shadow-1 hover:bg-hover"
        >
          <Funnel aria-hidden="true" className="size-6" />

          {activeFilterCount > 0 && (
            <span className="type-badge absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-pill bg-primary text-on-primary">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Removable chips for selected filters */}
      {activeFilters.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {activeFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => onRemoveFilter(filter.id)}
              className="type-chip inline-flex items-center gap-1.5 rounded-pill border border-line-subtle bg-surface px-3 py-1 text-body shadow-1 hover:bg-hover"
              aria-label={`Remove ${filter.label} filter`}
            >
              {filter.label}
              <X aria-hidden="true" className="size-3.5 text-icon-primary" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
