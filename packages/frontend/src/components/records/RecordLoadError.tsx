import { Link } from "@tanstack/react-router";
import { Button } from "@frontend/components/ui/button.tsx";

/** No record has this ID, or the ID isn't a valid one (a mistyped link). */
function isMissing(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "data" in error &&
    typeof error.data === "object" &&
    error.data !== null &&
    "code" in error.data &&
    (error.data.code === "NOT_FOUND" || error.data.code === "BAD_REQUEST")
  );
}

/** Shown when a record can't be loaded: missing records can't be retried. */
export function RecordLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
      {isMissing(error) ? (
        <>
          <p role="alert" className="type-body text-body">
            This record doesn’t exist. It may have been deleted, or the link may
            be wrong.
          </p>
          <Link to="/" className="type-link">
            Back to records
          </Link>
        </>
      ) : (
        <>
          <p role="alert" className="type-body text-body">
            Failed to load record.
          </p>
          <Button onClick={onRetry}>Retry</Button>
        </>
      )}
    </div>
  );
}
