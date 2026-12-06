import type { MapMarker } from "@repo/common";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";

const statusLabels: Record<MapMarker["status"], string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

/**
 * Formats a kebab-case or slug ID into a proper name.
 * "dana-ruiz" → "Dana Ruiz"
 */
function formatName(raw: string): string {
  return raw
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

interface TreeRowProps {
  marker: MapMarker;
  selectedId?: string;
}

export function TreeRow({ marker, selectedId }: TreeRowProps) {
  const navigate = useNavigate();
  const isSelected = marker.id === selectedId;

  function handleClick() {
    void navigate({
      to: "/records/$recordId",
      params: { recordId: marker.id },
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`flex h-16 w-full items-center gap-3 border-b border-divider pr-3 pl-4 text-left hover:bg-hover${isSelected ? " bg-hover" : ""}`}
    >
      <StatusPin status={marker.status} width={24} selected={isSelected} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="type-supporting flex font-medium text-heading">
          <span className="truncate">{marker.address}</span>
          {marker.treeCount > 1 && (
            <span className="shrink-0 whitespace-pre">
              {" · Tree #"}
              {marker.treeNumber}
            </span>
          )}
        </span>
        <span className="type-caption truncate text-body-muted">
          {statusLabels[marker.status]} · {formatName(marker.issuedBy)}
        </span>
      </div>
      <ChevronRight size={22} className="shrink-0 text-icon-secondary" />
    </button>
  );
}
