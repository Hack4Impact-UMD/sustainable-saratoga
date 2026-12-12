import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { useEffect } from "react";
import { RecentlyDeletedPage } from "@frontend/components/records/RecentlyDeletedPage.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";

/**
 * Admin-only Recently deleted list. Volunteers who open the URL are sent
 * back to the map, matching the People page.
 */
export const Route = createFileRoute(
  "/_authenticated/records/recently-deleted",
)({
  component: RecentlyDeletedRoute,
});

function RecentlyDeletedRoute() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const profileQuery = useQuery(trpc.users.me.queryOptions());
  const isAdmin =
    profileQuery.data?.session.uid === user?.uid &&
    profileQuery.data?.profile?.role === "admin";

  useEffect(() => {
    if (profileQuery.isSuccess && !isAdmin) {
      void navigate({ to: "/" });
    }
  }, [isAdmin, navigate, profileQuery.isSuccess]);

  if (profileQuery.isPending) {
    return <output>Loading account...</output>;
  }

  if (profileQuery.isError) {
    return (
      <main className="mx-auto w-full max-w-md p-4">
        <p role="alert" className="flex items-center gap-2 text-error">
          <AlertCircle aria-hidden="true" className="size-5" />
          Couldn&apos;t load your account.
        </p>
        <button
          type="button"
          className="type-link min-h-11 min-w-11"
          onClick={() => void profileQuery.refetch()}
        >
          Retry
        </button>
      </main>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return <RecentlyDeletedPage />;
}
