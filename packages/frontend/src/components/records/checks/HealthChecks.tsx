import { useQuery } from "@tanstack/react-query";
import { ImageIcon, Plus } from "lucide-react";
import { useState } from "react";
import type { TreeRecord } from "@repo/common";
import { AddCheckDialog } from "@frontend/components/records/checks/AddCheckDialog.tsx";
import { Field, FieldList } from "@frontend/components/records/Field.tsx";
import { fieldGuidance as g } from "@frontend/components/records/fieldGuidance.ts";
import type { MemberOption } from "@frontend/components/records/form/RecordFormPickers.tsx";
import { Button } from "@frontend/components/ui/button.tsx";
import { formatDate } from "@frontend/lib/formatDate.ts";
import { trpc } from "@frontend/lib/trpc.ts";

/** Body of the record page's "Pruning & health checks" section (D154). */
export function HealthChecks({
  record,
  members,
  onRetryMembers,
}: {
  record: Pick<TreeRecord, "id" | "address" | "species">;
  /** Undefined when the member list failed to load. */
  members: readonly MemberOption[] | undefined;
  onRetryMembers: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const checksQuery = useQuery(
    trpc.records.healthChecks.queryOptions({ recordId: record.id }),
  );
  const nameOf = (uid: string) =>
    members
      ? (members.find((member) => member.uid === uid)?.name ?? "Former member")
      : null;

  const addButton = (dashed: boolean) =>
    members ? (
      <Button
        type="button"
        variant="outline"
        onClick={() => setAdding(true)}
        className={
          dashed
            ? "type-btn-secondary h-12 w-full rounded-pill border-dashed border-primary bg-surface px-4 text-primary hover:bg-hover"
            : "type-btn-secondary h-11 shrink-0 rounded-pill border-primary bg-surface px-4 text-primary hover:bg-hover"
        }
      >
        <Plus aria-hidden="true" className="size-5" />
        Add check
      </Button>
    ) : (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="type-body-sm text-error">
          Couldn’t load members, so checks can’t be added yet.
        </p>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-pill px-4"
          onClick={onRetryMembers}
        >
          Try again
        </Button>
      </div>
    );

  let content;
  if (checksQuery.isPending) {
    content = <p className="type-body text-body-muted">Loading checks…</p>;
  } else if (checksQuery.isError) {
    content = (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="type-body text-error">
          Couldn’t load the checks.
        </p>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-pill px-4"
          onClick={() => void checksQuery.refetch()}
        >
          Try again
        </Button>
      </div>
    );
  } else if (checksQuery.data.length === 0) {
    content = (
      <div className="flex flex-col gap-3">
        <p className="type-body text-body-muted">No checks yet.</p>
        {addButton(true)}
      </div>
    );
  } else {
    const checks = checksQuery.data;
    content = (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className="type-body-sm text-body">
            {checks.length === 1 ? "1 check" : `${checks.length} checks`} ·
            newest first
          </p>
          {addButton(false)}
        </div>
        <ol aria-label="Checks, newest first">
          {checks.map((check, index) => {
            const date = formatDate(check.date);
            return (
              <li
                key={check.id}
                className="flex gap-4 border-b border-divider py-5 first:pt-1 last:border-b-0 last:pb-0"
              >
                {check.photo ? (
                  <img
                    src={check.photo}
                    alt={`Check on ${date}`}
                    className="size-20 shrink-0 rounded-md border border-divider object-cover sm:size-30"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="grid size-20 shrink-0 place-items-center rounded-md border border-divider bg-pressed text-icon-secondary sm:size-30"
                  >
                    <ImageIcon className="size-6" />
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <h3 className="flex items-center gap-2">
                    <span className="type-body-strong text-heading">
                      {date}
                    </span>
                    {index === 0 && (
                      <span className="type-caption rounded-pill bg-selected px-2 py-0.5 font-bold text-primary">
                        Latest
                      </span>
                    )}
                  </h3>
                  <FieldList>
                    <Field
                      label="Checked by"
                      info={g.checkedBy}
                      value={nameOf(check.checkedByUid)}
                    />
                    <Field
                      label="Pruning done"
                      info={g.pruningDone}
                      value={check.pruning.join(", ")}
                    />
                    <Field
                      label="Notes"
                      info={g.checkNotes}
                      value={check.notes}
                      wide
                    />
                  </FieldList>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <>
      {content}
      <AddCheckDialog
        record={record}
        members={members ?? []}
        open={adding}
        onOpenChange={setAdding}
      />
    </>
  );
}
