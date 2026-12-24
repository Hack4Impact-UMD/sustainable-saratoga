import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RecordFullMap } from "@frontend/components/records/RecordFullMap.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";
import { RecordLoadError } from "@frontend/components/records/RecordLoadError.tsx";

export const Route = createFileRoute("/_authenticated/records/$recordId/map")({
  component: RecordMapPage,
});

function RecordMapPage() {
  const { recordId } = Route.useParams();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());
  const othersQuery = useQuery(trpc.map.markers.queryOptions({}));

  if (recordQuery.isPending || activeMembersQuery.isPending) {
    return (
      <main className="mx-auto w-full max-w-md">
        <div className="flex items-center justify-center p-8">
          <p className="type-body text-body-muted">Loading...</p>
        </div>
      </main>
    );
  }

  if (recordQuery.isError) {
    return (
      <main className="mx-auto w-full max-w-md">
        <RecordLoadError
          error={recordQuery.error}
          onRetry={() => void recordQuery.refetch()}
        />
      </main>
    );
  }

  const savedRecord = recordQuery.data;
  const record = toTreeRecord(savedRecord, activeMembersQuery.data);

  return (
    <main className="mx-auto w-full max-w-md lg:max-w-none lg:pt-16 lg:pl-18">
      <RecordFullMap
        record={record}
        others={othersQuery.data ?? []}
        {...(othersQuery.isError && {
          onRetryOthers: () => void othersQuery.refetch(),
        })}
      />
    </main>
  );
}
