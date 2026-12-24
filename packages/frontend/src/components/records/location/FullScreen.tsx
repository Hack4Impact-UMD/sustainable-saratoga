import type { ReactNode } from "react";
import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@frontend/components/ui/dialog.tsx";

/** Full-screen layer for the address search and place-pin screens. */
export function FullScreen({
  label,
  children,
  onBack,
  besideDesktopMenu = false,
}: {
  label: string;
  children: ReactNode;
  onBack?: () => void;
  /** Leaves the desktop top bar and side menu showing. */
  besideDesktopMenu?: boolean;
}) {
  if (typeof document === "undefined") return null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onBack?.();
      }}
    >
      <DialogContent
        showCloseButton={false}
        overlayClassName={besideDesktopMenu ? "lg:opacity-0" : undefined}
        className={cn(
          "fixed inset-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 font-sans ring-0 sm:max-w-none",
          besideDesktopMenu && "lg:top-16 lg:left-18 lg:h-auto lg:w-auto",
        )}
      >
        <DialogTitle render={<span />} className="sr-only">
          {label}
        </DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
