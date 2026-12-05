import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RecordFullMap } from "@frontend/components/records/RecordFullMap.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";
import { Button } from "@frontend/components/ui/button.tsx";
import type { TreeRecord } from "@repo/common";

export const Route = createFileRoute("/_authenticated/records/$recordId/map")({
  component: RecordMapPage,
});

function RecordMapPage() {
  const { recordId } = Route.useParams();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());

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
        <div className="flex flex-col items-center justify-center gap-4 p-8">
          <p role="alert" className="type-body text-body">
            Failed to load record.
          </p>
          <Button onClick={() => recordQuery.refetch()}>Retry</Button>
        </div>
      </main>
    );
  }

  if (!recordQuery.data) {
    return (
      <p role="alert" className="type-body p-4 text-body">
        Record not found.
        <Link to="/" className="type-link ml-1">
          Back to records
        </Link>
      </p>
    );
  }

  const savedRecord = recordQuery.data;
  const memberName = activeMembersQuery.isError
    ? null
    : (activeMembersQuery.data?.find(
        (m) => m.uid === savedRecord.responsibleMemberUid,
      )?.name ?? null);
  const record = toTreeRecord(savedRecord, memberName);

  // TODO: Load surrounding trees from backend records list endpoint
  const others: TreeRecord[] = [];

  return (
    <main className="mx-auto w-full max-w-md">
      <RecordFullMap record={record} others={others} />
    </main>
  );
}
