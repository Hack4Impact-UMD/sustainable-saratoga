import type { SavedTreeRecord } from "@repo/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RecordForm } from "@frontend/components/records/form/RecordForm.tsx";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import {
  savedRecordToFormValues,
  toUpdateChanges,
} from "@frontend/components/records/form/recordFormValues.ts";
import type { RecordStatus } from "@frontend/components/records/form/recordFormValues.ts";
import { useRecordForm } from "@frontend/components/records/form/useRecordForm.ts";
import type { AddressSuggestion } from "@frontend/components/records/location/AddressSearch.tsx";
import { RecordLocation } from "@frontend/components/records/location/RecordLocation.tsx";
import { Button } from "@frontend/components/ui/button.tsx";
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
      <p role="alert" className="type-body p-4 text-body">
        Record not found.
      </p>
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
  const suggestions: AddressSuggestion[] = [
    ...new Map(
      otherMarkers.map((marker) => [
        marker.address.toLowerCase(),
        {
          address: marker.address,
          city: "Saratoga Springs",
          state: "NY",
          treeCount: marker.treeCount,
          hasHouseNumber: /^\d/.test(marker.address),
          location: { lat: marker.lat, lng: marker.lng },
        },
      ]),
    ).values(),
  ];
  const record = useMemo(() => toTreeRecord(saved, members), [saved, members]);
  const initial = useMemo(
    () => savedRecordToFormValues(saved, record),
    [saved, record],
  );
  const form = useRecordForm(initial);
  const countLabel =
    form.changedCount === 1
      ? "You changed 1 field"
      : `You changed ${form.changedCount} fields`;

  const update = useMutation(
    trpc.records.update.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.records.pathFilter());
        notify("success", "Record saved");
        await navigate({
          to: "/records/$recordId",
          params: { recordId: saved.id },
        });
      },
      onError: (error) => notify("error", error.message),
    }),
  );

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
          disabled={form.changedCount === 0 || update.isPending}
          onClick={() => {
            // A new address clears the pin; the server needs one to save.
            if (!form.values.pin) {
              setPinError(true);
              return;
            }
            update.mutate({
              id: saved.id,
              changes: toUpdateChanges(initial, form.values),
            });
          }}
          className="h-9 px-4"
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
    </>
  );
}
