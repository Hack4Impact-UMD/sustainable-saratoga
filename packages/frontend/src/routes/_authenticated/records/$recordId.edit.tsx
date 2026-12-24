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
import { RecordScreen } from "@frontend/components/records/RecordScreen.tsx";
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
import { cn } from "cn";
import { DesktopRecordSummary } from "@frontend/components/records/RecordHeader.tsx";
import {
  outlinePill,
  primaryPill,
} from "@frontend/components/records/desktopButtons.ts";
import { notify } from "@frontend/lib/notify.tsx";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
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

  return <RecordScreen>{content}</RecordScreen>;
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
  const isDesktop = useIsDesktop();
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

  const saveDisabled =
    form.changedCount === 0 || update.isPending || form.isProcessingPhotos;
  const save = () => {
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
  };
  const desktopActions = (
    <div className="flex items-center gap-3">
      <Link
        to="/records/$recordId"
        params={{ recordId: saved.id }}
        className={outlinePill}
      >
        Cancel
      </Link>
      <button
        type="button"
        disabled={saveDisabled}
        onClick={save}
        className={cn(
          primaryPill,
          update.isPending
            ? "bg-primary-pressed"
            : "disabled:bg-divider disabled:text-body-muted",
        )}
      >
        {update.isPending ? "Saving…" : "Save changes"}
      </button>
    </div>
  );

  return (
    <>
      {isDesktop ? (
        <header className="mb-7 flex flex-col gap-5 border-b border-divider pb-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="type-h1 text-heading">Edit record</h1>
            {desktopActions}
          </div>
          <DesktopRecordSummary record={record} />
        </header>
      ) : (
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
            disabled={saveDisabled}
            onClick={save}
            className={`h-9 rounded-pill px-4 disabled:opacity-100 ${update.isPending ? "" : "disabled:bg-divider disabled:text-body-muted"}`}
          >
            {update.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      )}
      {form.changedCount > 0 && !isDesktop && (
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
      {isDesktop && <div className="flex justify-end">{desktopActions}</div>}

      <Dialog
        open={leave.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) leave.reset?.();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-[358px] gap-3 rounded-lg p-5 lg:max-w-120 lg:p-7"
        >
          <DialogTitle
            className={
              isDesktop
                ? "type-h1 text-heading"
                : "type-h3 font-display text-heading"
            }
          >
            Discard your changes?
          </DialogTitle>
          <DialogDescription className="type-body text-body">
            {countLabel}. Nothing has been saved yet.
          </DialogDescription>
          <div className="mt-2 flex flex-col gap-3 lg:mt-3 lg:flex-row-reverse lg:items-center lg:justify-between">
            <Button
              type="button"
              onClick={() => leave.reset?.()}
              className="h-touch rounded-pill lg:h-12 lg:px-6"
            >
              Keep editing
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={update.isPending}
              onClick={() => leave.proceed?.()}
              className="h-touch rounded-pill text-primary lg:border-transparent lg:bg-surface lg:px-2 lg:text-error lg:hover:bg-hover"
            >
              Discard changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
