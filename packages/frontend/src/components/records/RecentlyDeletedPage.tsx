import type { DeletedTreeRecord } from "@repo/common";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@frontend/components/ui/button.tsx";
import { formatDateTime } from "@frontend/lib/formatDate.ts";
import { notify } from "@frontend/lib/notify.tsx";
import { trpc } from "@frontend/lib/trpc.ts";

/** Admin list of soft-deleted records, each with Restore. */
export function RecentlyDeletedPage() {
  const listQuery = useQuery(trpc.records.listDeleted.queryOptions());
  const deleted = listQuery.data ?? [];

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      <header className="border-b border-divider">
        <div className="flex h-14 items-center gap-2 pr-4 pl-1">
          <Link
            to="/"
            aria-label="Back to records"
            className="grid size-11 shrink-0 place-items-center rounded-pill text-icon-primary hover:bg-hover"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Link>
          <h1 className="type-h2 min-w-0 flex-1 truncate">
            Recently deleted
            {!listQuery.isPending &&
              !listQuery.isError &&
              ` (${deleted.length})`}
          </h1>
        </div>
      </header>

      {listQuery.isPending ? (
        <output className="type-body block p-4 text-body">
          Loading deleted records...
        </output>
      ) : listQuery.isError ? (
        <div className="flex items-start gap-2 p-4 text-error">
          <p role="alert" className="type-body">
            The list couldn&apos;t load.
          </p>
          <button
            type="button"
            className="type-link min-h-11 min-w-11 shrink-0"
            onClick={() => void listQuery.refetch()}
          >
            Retry
          </button>
        </div>
      ) : deleted.length > 0 ? (
        <>
          <p className="type-caption mx-4 mt-3 rounded-md bg-pressed px-3 py-2 text-body-muted">
            Restoring puts a record back with its photos, health checks and
            history.
          </p>
          <ul
            aria-label="Recently deleted records"
            className="divide-y divide-divider"
          >
            {deleted.map((record) => (
              <DeletedRow key={record.id} record={record} />
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 px-6 pt-24 text-center">
          <div className="mb-2 grid size-12 place-items-center rounded-pill bg-pressed">
            <Trash2 aria-hidden="true" className="size-6 text-icon-primary" />
          </div>
          <p className="type-body-strong text-heading">
            No recently deleted records
          </p>
          <p className="type-body-sm text-body-muted">
            Deleted records will show up here so you can restore them.
          </p>
        </div>
      )}
    </main>
  );
}

function DeletedRow({ record }: { record: DeletedTreeRecord }) {
  const queryClient = useQueryClient();
  const when = formatDateTime(record.deletedAt);
  const restore = useMutation(
    trpc.records.restore.mutationOptions({
      networkMode: "always",
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.records.pathFilter()),
          queryClient.invalidateQueries(trpc.map.pathFilter()),
          queryClient.invalidateQueries(trpc.savedList.pathFilter()),
        ]);
        notify("success", "Record restored.");
      },
      onError: (err) => notify("error", err.message),
    }),
  );

  return (
    <li className="flex min-h-18 items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="type-body-strong truncate text-heading">
          {record.address}
        </p>
        <p className="type-caption truncate text-body-muted">
          {record.species ?? "Species not recorded"}
          {` · Tree #${record.treeNumber}`}
        </p>
        <p className="type-caption text-body-muted">
          Deleted{when ? ` ${when}` : ""} by {record.deletedBy}
        </p>
      </div>
      <Button
        type="button"
        variant="secondary"
        className="h-9 shrink-0 px-4 text-primary"
        aria-busy={restore.isPending}
        onClick={() => {
          if (restore.isPending) return;
          restore.mutate({ id: record.id });
        }}
      >
        <RotateCcw aria-hidden="true" className="size-4" />
        {restore.isPending ? "Restoring…" : "Restore"}
      </Button>
    </li>
  );
}
