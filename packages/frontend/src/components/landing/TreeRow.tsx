import type { MapMarker } from "@repo/common";
import { ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { SavedBookmark } from "@frontend/components/landing/SavedView.tsx";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";

const statusLabels: Record<MapMarker["status"], string> = {
  requested: "Requested",
  possible: "Possible",
  approved: "Approved",
  planted: "Planted",
};

interface TreeRowProps {
  marker: MapMarker;
  selectedId?: string;
  /** Responsible member's name; omitted while members are loading. */
  responsible?: string | null;
  saved?: boolean;
}

export function TreeRow({
  marker,
  selectedId,
  responsible,
  saved = false,
}: TreeRowProps) {
  const navigate = useNavigate();
  const isSelected = marker.id === selectedId;
  const rowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isSelected) {
      rowRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isSelected]);

  function handleClick() {
    void navigate({
      to: "/records/$recordId",
      params: { recordId: marker.id },
    });
  }

  return (
    <button
      ref={rowRef}
      type="button"
      onClick={handleClick}
      className={`flex h-16 w-full items-center gap-3 border-b border-divider pr-3 pl-4 text-left hover:bg-hover${isSelected ? " bg-hover" : ""}`}
    >
      <StatusPin status={marker.status} width={24} selected={isSelected} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="type-supporting flex min-w-0 items-center gap-1.5 font-medium text-heading">
          <span className="truncate">{marker.address}</span>
          {marker.treeCount > 1 && (
            <span className="shrink-0 whitespace-pre">
              {" · Tree #"}
              {marker.treeNumber}
            </span>
          )}
          {saved && <SavedBookmark />}
        </span>
        <span className="type-caption truncate text-body-muted">
          {statusLabels[marker.status]}
          {responsible && ` · ${responsible}`}
        </span>
      </div>
      <ChevronRight size={22} className="shrink-0 text-icon-secondary" />
    </button>
  );
}
