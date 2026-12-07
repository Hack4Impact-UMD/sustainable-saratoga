import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RecordForm } from "@frontend/components/records/form/RecordForm.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import {
  emptyRecordFormValues,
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
      {membersQuery.isPending ? (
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
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const markersQuery = useQuery(trpc.map.markers.queryOptions({}));
  const markers = markersQuery.data ?? [];
  const suggestions = markerAddressSuggestions(markers);

  const uid = user?.uid;
  const initial = useMemo(
    () => ({
      ...emptyRecordFormValues,
      responsible: members.some((member) => member.uid === uid)
        ? (uid ?? null)
        : null,
    }),
    [members, uid],
  );
  const form = useRecordForm(initial);
  const { address, pin } = form.values;
  const filled = form.changedCount;

  const create = useMutation(
    trpc.records.create.mutationOptions({
      onSuccess: async (record) => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.records.pathFilter()),
          queryClient.invalidateQueries(trpc.map.pathFilter()),
        ]);
        notify("success", "Record created", {
          label: "View on map",
          onClick: () =>
            void navigate({ to: "/", search: { record: record.id } }),
        });
        await navigate({
          to: "/records/$recordId",
          params: { recordId: record.id },
          replace: true,
        });
      },
      onError: (error) => notify("error", error.message),
    }),
  );

  function leave() {
    void navigate({ to: "/" });
  }

  return (
    <>
      <div className="sticky top-0 z-20 grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-divider bg-surface px-4">
        <button
          type="button"
          onClick={() => (filled > 0 ? setConfirmingLeave(true) : leave())}
          className="type-body-strong justify-self-start text-heading"
        >
          Cancel
        </button>
        <h1 className="type-body-strong font-display text-heading">
          New record
        </h1>
        <Button
          type="button"
          disabled={!address.trim() || !pin || create.isPending}
          aria-label={create.isPending ? "Creating…" : undefined}
          onClick={() => {
            if (pin) create.mutate(toCreateInput(form.values, pin));
          }}
          className={`h-10 min-w-20 justify-self-end rounded-pill px-4 disabled:opacity-100 ${create.isPending ? "" : "disabled:bg-divider disabled:text-body-muted"}`}
        >
          {create.isPending ? <Spinner className="size-5" /> : "Create"}
        </Button>
      </div>

      <RecordForm
        form={form}
        members={members}
        isNew
        mapSlot={
          <RecordLocation
            status={form.values.status}
            suggestions={suggestions}
            backgroundMarkers={markers}
            disabled={create.isPending}
            value={{ address, pin, description: "", ownership: "" }}
            onChange={(next) =>
              form.setFields({ address: next.address, pin: next.pin })
            }
          />
        }
      />

      <Dialog open={confirmingLeave} onOpenChange={setConfirmingLeave}>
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
            onClick={() => setConfirmingLeave(false)}
            className="mt-2 h-touch rounded-pill"
          >
            Keep editing
          </Button>
          <button
            type="button"
            onClick={leave}
            className="type-btn-secondary h-touch text-error"
          >
            Discard record
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
