import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RecordDetails } from "@frontend/components/records/RecordDetails.tsx";
import { HealthChecks } from "@frontend/components/records/checks/HealthChecks.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { toTreeRecord } from "@frontend/lib/recordTransform.ts";
import { RecordScreen } from "@frontend/components/records/RecordScreen.tsx";
import { RecordLoadError } from "@frontend/components/records/RecordLoadError.tsx";

export const Route = createFileRoute("/_authenticated/records/$recordId/")({
  component: RecordPage,
});

function RecordPage() {
  const { recordId } = Route.useParams();
  const recordQuery = useQuery(trpc.records.get.queryOptions({ id: recordId }));
  const activeMembersQuery = useQuery(trpc.people.activeMembers.queryOptions());

  if (recordQuery.isPending || activeMembersQuery.isPending) {
    return (
      <RecordScreen>
        <div className="flex items-center justify-center p-8">
          <p className="type-body text-body-muted">Loading...</p>
        </div>
      </RecordScreen>
    );
  }

  if (recordQuery.isError) {
    return (
      <RecordScreen>
        <RecordLoadError
          error={recordQuery.error}
          onRetry={() => void recordQuery.refetch()}
        />
      </RecordScreen>
    );
  }

  const savedRecord = recordQuery.data;
  const record = toTreeRecord(savedRecord, activeMembersQuery.data);

  return (
    <RecordScreen>
      <RecordDetails
        record={record}
        healthChecks={
          <HealthChecks
            record={record}
            members={activeMembersQuery.data}
            onRetryMembers={() => void activeMembersQuery.refetch()}
          />
        }
      />
    </RecordScreen>
  );
}
