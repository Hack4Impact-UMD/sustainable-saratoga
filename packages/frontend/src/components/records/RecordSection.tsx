import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@frontend/components/ui/collapsible.tsx";

const CLOSED_SECTIONS_KEY = "record-details-closed-sections";

function readClosedSections(): string[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(CLOSED_SECTIONS_KEY) ?? "[]",
    );
    return Array.isArray(stored)
      ? stored.filter((key) => typeof key === "string")
      : [];
  } catch {
    return [];
  }
}

function rememberSection(key: string, open: boolean) {
  const closed = readClosedSections().filter((other) => other !== key);
  if (!open) closed.push(key);
  try {
    localStorage.setItem(CLOSED_SECTIONS_KEY, JSON.stringify(closed));
  } catch {
    // Storage can be unavailable (private browsing); the section still toggles.
  }
}

interface RecordSectionProps {
  title: string;
  children: React.ReactNode;
  /** Keeps the section open or closed across records, under this key. */
  rememberAs?: string;
  /** Starting state when the section isn't remembered. */
  defaultOpen?: boolean;
  /** Holds the section open, e.g. while it shows a validation error. */
  forceOpen?: boolean;
  /** Keeps the contents mounted while closed, so their state survives. */
  keepMounted?: boolean;
}

/** One collapsible section: full-width gray title bar, white content. */
export function RecordSection({
  title,
  children,
  rememberAs,
  defaultOpen = true,
  forceOpen = false,
  keepMounted = false,
}: RecordSectionProps) {
  const [open, setOpen] = useState(() =>
    rememberAs ? !readClosedSections().includes(rememberAs) : defaultOpen,
  );

  return (
    <Collapsible
      open={open || forceOpen}
      onOpenChange={(next) => {
        setOpen(next);
        if (rememberAs) rememberSection(rememberAs, next);
      }}
      className="border-t border-divider first:border-t-0"
    >
      <h2 className="m-0">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 bg-pressed h-[57px] px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset">
          <span className="type-h2 text-heading">{title}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-6 shrink-0 text-icon-primary transition-transform group-data-panel-open:rotate-180"
          />
        </CollapsibleTrigger>
      </h2>
      <CollapsiblePanel
        keepMounted={keepMounted}
        className="bg-surface px-4 py-4"
      >
        {children}
      </CollapsiblePanel>
    </Collapsible>
  );
}
