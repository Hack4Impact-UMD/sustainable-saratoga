import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RecordDetails } from "@frontend/components/records/RecordDetails.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";

export const Route = createFileRoute("/_authenticated/records/$recordId/")({
  component: RecordPage,
});

function RecordPage() {
  const { recordId } = Route.useParams();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());

  if (recordQuery.isPending || activeMembersQuery.isPending) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
        <div className="flex items-center justify-center p-8">
          <p className="type-body text-body-muted">Loading...</p>
        </div>
      </main>
    );
  }

  if (recordQuery.isError || !recordQuery.data) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
        <p role="alert" className="type-body p-4 text-body">
          Record not found.
          <Link to="/" className="type-link ml-1">
            Back to records
          </Link>
        </p>
      </main>
    );
  }

  const savedRecord = recordQuery.data;
  const memberName =
    activeMembersQuery.data?.find(
      (m) => m.uid === savedRecord.responsibleMemberUid,
    )?.name ?? null;
  const record = toTreeRecord(savedRecord, memberName);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      <RecordDetails record={record} />
    </main>
  );
}
