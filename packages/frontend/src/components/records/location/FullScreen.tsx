import type { ReactNode } from "react";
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
}: {
  label: string;
  children: ReactNode;
  onBack?: () => void;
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
        className="fixed inset-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 font-sans ring-0 sm:max-w-none"
      >
        <DialogTitle render={<span />} className="sr-only">
          {label}
        </DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
