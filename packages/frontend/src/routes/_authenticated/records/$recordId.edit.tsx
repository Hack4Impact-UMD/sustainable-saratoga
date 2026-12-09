import type { SavedTreeRecord } from "@repo/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useBlocker,
  useNavigate,
} from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RecordForm } from "@frontend/components/records/form/RecordForm.tsx";
import { RecordLoadError } from "@frontend/components/records/RecordLoadError.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import {
  contactErrors,
  focusFirstError,
  savedRecordToFormValues,
  toUpdateChanges,
} from "@frontend/components/records/form/recordFormValues.ts";
import type { RecordStatus } from "@frontend/components/records/form/recordFormValues.ts";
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
import { notify } from "@frontend/lib/notify.tsx";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";
import { trpc } from "@frontend/lib/trpc.ts";

export const Route = createFileRoute("/_authenticated/records/$recordId/edit")({
  component: EditRecordPage,
});

/** A record can only move along the pipeline it started in. */
const pipelines: Record<SavedTreeRecord["origin"], RecordStatus[]> = {
  requested: ["requested", "approved", "planted"],
  possible: ["possible", "approved", "planted"],
};

function EditRecordPage() {
  const { recordId } = Route.useParams();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const membersQuery = useQuery(trpc.people.activeMembers.queryOptions());

  let content;
  if (recordQuery.isPending || membersQuery.isPending) {
    content = <p className="type-body p-4 text-body-muted">Loading...</p>;
  } else if (recordQuery.isError) {
    content = (
      <RecordLoadError
        error={recordQuery.error}
        onRetry={() => void recordQuery.refetch()}
      />
    );
  } else {
    content = (
      <EditRecord
        key={recordQuery.data.id}
        saved={recordQuery.data}
        members={membersQuery.data ?? []}
      />
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      {content}
    </main>
  );
}

function EditRecord({
  saved,
  members,
}: {
  saved: SavedTreeRecord;
  members: MemberOption[];
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pinError, setPinError] = useState(false);
  // Every saved tree: address suggestions and context pins on the map.
  const markersQuery = useQuery(trpc.map.markers.queryOptions({}));
  const otherMarkers = (markersQuery.data ?? []).filter(
    (marker) => marker.id !== saved.id,
  );
  const suggestions = markerAddressSuggestions(otherMarkers);
  const record = useMemo(() => toTreeRecord(saved, members), [saved, members]);
  const initial = useMemo(
    () => savedRecordToFormValues(saved, record),
    [saved, record],
  );
  const form = useRecordForm(initial);
  const [checkContacts, setCheckContacts] = useState(false);
  const errors = checkContacts ? contactErrors(initial, form.values) : {};
  const countLabel =
    form.changedCount === 1
      ? "You changed 1 field"
      : `You changed ${form.changedCount} fields`;

  const update = useMutation(
    trpc.records.update.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.records.pathFilter());
        notify("success", "Changes saved", undefined, "Synced");
        await navigate({
          to: "/records/$recordId",
          params: { recordId: saved.id },
          ignoreBlocker: true,
        });
      },
      onError: (error) => notify("error", error.message),
    }),
  );

  const leave = useBlocker({
    shouldBlockFn: () => form.changedCount > 0,
    enableBeforeUnload: () => form.changedCount > 0,
    withResolver: true,
  });

  return (
    <>
      <div className="sticky top-0 z-20 grid h-14 grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-divider bg-surface px-4">
        <Link
          to="/records/$recordId"
          params={{ recordId: saved.id }}
          className="type-body-strong text-heading"
        >
          Cancel
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="type-body-strong font-display text-heading">
            Edit record
          </h1>
          <p className="type-caption truncate text-body-muted">
            {saved.address} · Tree #{saved.treeNumber}
          </p>
        </div>
        <Button
          type="button"
          disabled={
            form.changedCount === 0 ||
            update.isPending ||
            form.isProcessingPhotos
          }
          onClick={() => {
            // A new address clears the pin; the server needs one to save.
            if (!form.values.pin) {
              setPinError(true);
              return;
            }
            if (Object.keys(contactErrors(initial, form.values)).length > 0) {
              setCheckContacts(true);
              focusFirstError();
              return;
            }
            update.mutate({
              id: saved.id,
              changes: toUpdateChanges(initial, form.values),
            });
          }}
          className={`h-9 rounded-pill px-4 disabled:opacity-100 ${update.isPending ? "" : "disabled:bg-divider disabled:text-body-muted"}`}
        >
          {update.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
      {form.changedCount > 0 && (
        <p
          role="status"
          className="type-caption bg-selected px-4 py-2 text-primary"
        >
          {countLabel}
        </p>
      )}
      <RecordForm
        form={form}
        record={record}
        members={members}
        errors={errors}
        locationError={pinError}
        statuses={pipelines[saved.origin]}
        mapSlot={
          <RecordLocation
            editing
            status={form.values.status}
            suggestions={suggestions}
            backgroundMarkers={otherMarkers}
            disabled={update.isPending}
            pinError={pinError}
            value={{
              address: form.values.address,
              pin: form.values.pin,
              description: "",
              ownership: "",
            }}
            onChange={(next) => {
              form.setFields({ address: next.address, pin: next.pin });
              if (next.pin) setPinError(false);
            }}
          />
        }
      />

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
            Discard your changes?
          </DialogTitle>
          <DialogDescription className="type-body text-body">
            {countLabel}. Nothing has been saved yet.
          </DialogDescription>
          <Button
            type="button"
            onClick={() => leave.reset?.()}
            className="mt-2 h-touch rounded-pill"
          >
            Keep editing
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={update.isPending}
            onClick={() => leave.proceed?.()}
            className="h-touch rounded-pill text-primary"
          >
            Discard changes
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
