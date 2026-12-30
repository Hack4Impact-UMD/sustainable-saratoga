import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { DeleteRecordControl } from "@frontend/components/records/DeleteRecordControl.tsx";
import { RecordDetails } from "@frontend/components/records/RecordDetails.tsx";
import { HealthChecks } from "@frontend/components/records/checks/HealthChecks.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";
import { RecordLoadError } from "@frontend/components/records/RecordLoadError.tsx";
import { useAuth } from "@frontend/lib/useAuth.ts";

export const Route = createFileRoute("/_authenticated/records/$recordId/")({
  component: RecordPage,
});

function RecordPage() {
  const { recordId } = Route.useParams();
  const { user } = useAuth();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());
  const profileQuery = useQuery(trpc.users.me.queryOptions());
  const canDelete =
    profileQuery.data?.session.uid === user?.uid &&
    profileQuery.data?.profile?.role === "admin";

  if (
    recordQuery.isPending ||
    activeMembersQuery.isPending ||
    profileQuery.isPending
  ) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
        <div className="flex items-center justify-center p-8">
          <p className="type-body text-body-muted">Loading...</p>
        </div>
      </main>
    );
  }

  if (recordQuery.isError) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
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
    <main className="mx-auto min-h-dvh w-full max-w-md bg-surface">
      <RecordDetails
        record={record}
        actions={
          <DeleteRecordControl recordId={record.id} canDelete={canDelete} />
        }
        healthChecks={
          <HealthChecks
            record={record}
            members={activeMembersQuery.data}
            onRetryMembers={() => void activeMembersQuery.refetch()}
          />
        }
      />
    </main>
  );
}
