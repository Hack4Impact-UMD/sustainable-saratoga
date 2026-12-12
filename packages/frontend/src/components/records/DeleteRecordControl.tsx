import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@frontend/components/ui/button.tsx";
import { notify } from "@frontend/lib/notify.tsx";
import { trpc } from "@frontend/lib/trpc.ts";

/**
 * Admin-only delete control at the bottom of a record. Confirming soft-deletes
 * the record, returns to the map, and offers Undo.
 */
export function DeleteRecordControl({ recordId }: { recordId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restore = useMutation(
    trpc.records.restore.mutationOptions({
      networkMode: "always",
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.records.pathFilter()),
          queryClient.invalidateQueries(trpc.map.pathFilter()),
        ]);
        notify("success", "Record restored.");
      },
      onError: (err) => notify("error", err.message),
    }),
  );

  const remove = useMutation(
    trpc.records.delete.mutationOptions({
      networkMode: "always",
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.records.pathFilter()),
          queryClient.invalidateQueries(trpc.map.pathFilter()),
        ]);
        setOpen(false);
        void navigate({ to: "/" });
        notify("success", "Record deleted", {
          label: "Undo",
          onClick: () => restore.mutate({ id: recordId }),
        });
      },
      onError: (err) => setError(err.message),
    }),
  );

  const pending = remove.isPending;

  function dismiss() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  return (
    <>
      <button
        type="button"
        className="type-btn-secondary flex h-11 w-full items-center justify-center gap-2 text-error hover:bg-error-tint"
        onClick={() => setOpen(true)}
      >
        <Trash2 aria-hidden="true" className="size-4" />
        Delete record
      </button>

      <Dialog.Root
        open={open}
        disablePointerDismissal={pending}
        onOpenChange={(nextOpen) => {
          if (nextOpen || pending) return;
          dismiss();
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-scrim" />
          <Dialog.Popup
            initialFocus={() => confirmRef.current ?? true}
            render={<div role="alertdialog" />}
            className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-md bg-surface p-4 shadow-2 outline-none"
          >
            <Dialog.Title className="type-h3 text-heading">
              Are you sure?
            </Dialog.Title>
            <Dialog.Description className="type-body mt-2 text-body">
              This record will move to Recently deleted. You can restore it from
              there.
            </Dialog.Description>
            {error && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 text-error"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0"
                />
                <span className="type-body">{error}</span>
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <Button
                ref={confirmRef}
                type="button"
                aria-disabled={pending}
                aria-busy={pending}
                className="h-11 w-full bg-error text-on-primary hover:bg-error"
                onClick={() => {
                  if (pending) return;
                  setError(null);
                  remove.mutate({ id: recordId });
                }}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                {pending ? "Deleting…" : "Delete"}
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-disabled={pending}
                className="h-11 w-full"
                onClick={dismiss}
              >
                Cancel
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
