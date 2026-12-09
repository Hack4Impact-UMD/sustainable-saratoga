import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createFileRoute,
  useBlocker,
  useNavigate,
} from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RecordForm } from "@frontend/components/records/form/RecordForm.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import {
  contactErrors,
  emptyRecordFormValues,
  focusFirstError,
  parseFormAddress,
  toCreateInput,
} from "@frontend/components/records/form/recordFormValues.ts";
import { useRecordForm } from "@frontend/components/records/form/useRecordForm.ts";
import { markerAddressSuggestions } from "@frontend/components/records/location/types.ts";
import { RecordLocation } from "@frontend/components/records/location/RecordLocation.tsx";
import { Button } from "@frontend/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@frontend/components/ui/dialog.tsx";
import { Spinner } from "@frontend/components/ui/spinner.tsx";
import { notify } from "@frontend/lib/notify.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";

export const Route = createFileRoute("/_authenticated/records/new")({
  component: NewRecordPage,
});

function NewRecordPage() {
  const membersQuery = useQuery(trpc.people.activeMembers.queryOptions());

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      {membersQuery.isLoading ? (
        <p className="type-body p-4 text-body-muted">Loading...</p>
      ) : (
        <NewRecord members={membersQuery.data ?? []} />
      )}
    </main>
  );
}

function NewRecord({ members }: { members: MemberOption[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const markersQuery = useQuery(trpc.map.markers.queryOptions({}));
  const markers = markersQuery.data ?? [];
  const suggestions = markerAddressSuggestions(markers);

  const uid = user?.uid ?? null;
  const initial = useMemo(
    () => ({ ...emptyRecordFormValues, responsible: uid }),
    [uid],
  );
  const form = useRecordForm(initial);
  const [checkContacts, setCheckContacts] = useState(false);
  const errors = checkContacts ? contactErrors(initial, form.values) : {};
  const { address, pin } = form.values;
  const parsedAddress = parseFormAddress(address);
  const filled = form.changedCount;
  const countQuery = useQuery(
    trpc.records.countAtAddress.queryOptions(
      parsedAddress.address ? parsedAddress : skipToken,
    ),
  );

  const create = useMutation(
    trpc.records.create.mutationOptions({
      onSuccess: async (record) => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.records.pathFilter()),
          queryClient.invalidateQueries(trpc.map.pathFilter()),
        ]);
        notify(
          "success",
          "Record created",
          {
            label: "View on map",
            onClick: () =>
              void navigate({ to: "/", search: { record: record.id } }),
          },
          "Synced",
        );
        await navigate({
          to: "/records/$recordId",
          params: { recordId: record.id },
          replace: true,
          ignoreBlocker: true,
        });
      },
      onError: (error) => notify("error", error.message),
    }),
  );

  const leave = useBlocker({
    shouldBlockFn: () => filled > 0,
    enableBeforeUnload: () => filled > 0,
    withResolver: true,
  });

  return (
    <>
      <div className="sticky top-0 z-20 grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-divider bg-surface px-4">
        <button
          type="button"
          disabled={create.isPending}
          onClick={() => void navigate({ to: "/" })}
          className="type-body-strong justify-self-start text-heading disabled:text-body-muted"
        >
          Cancel
        </button>
        <h1 className="type-body-strong font-display text-heading">
          New record
        </h1>
        <Button
          type="button"
          disabled={
            !parsedAddress.address ||
            !pin ||
            create.isPending ||
            form.isProcessingPhotos
          }
          aria-label={create.isPending ? "Creating…" : undefined}
          onClick={() => {
            if (Object.keys(contactErrors(initial, form.values)).length > 0) {
              setCheckContacts(true);
              focusFirstError();
              return;
            }
            if (pin) create.mutate(toCreateInput(form.values, pin));
          }}
          className={`h-10 min-w-20 justify-self-end rounded-pill px-4 disabled:opacity-100 ${create.isPending ? "" : "disabled:bg-divider disabled:text-body-muted"}`}
        >
          {create.isPending ? <Spinner className="size-5" /> : "Create"}
        </Button>
      </div>

      <fieldset disabled={create.isPending} className="min-w-0">
        <RecordForm
          form={form}
          members={members}
          errors={errors}
          isNew
          mapSlot={
            <RecordLocation
              status={form.values.status}
              suggestions={suggestions}
              backgroundMarkers={markers}
              treeCount={countQuery.data?.count}
              disabled={create.isPending}
              value={{ address, pin, description: "", ownership: "" }}
              onChange={(next) =>
                form.setFields({ address: next.address, pin: next.pin })
              }
            />
          }
        />
      </fieldset>

      <Dialog
        open={leave.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) leave.reset?.();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-[358px] gap-3 rounded-lg p-5"
        >
          <DialogTitle className="type-h3 font-display text-heading">
            Leave this new record?
          </DialogTitle>
          <DialogDescription className="type-body text-body">
            You’ve filled in {filled} {filled === 1 ? "field" : "fields"}. If
            you leave now, this record won’t be saved.
          </DialogDescription>
          <Button
            type="button"
            onClick={() => leave.reset?.()}
            className="mt-2 h-touch rounded-pill"
          >
            Keep editing
          </Button>
          <button
            type="button"
            disabled={create.isPending}
            onClick={() => leave.proceed?.()}
            className="type-btn-secondary h-touch text-error disabled:text-body-muted"
          >
            Discard record
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
