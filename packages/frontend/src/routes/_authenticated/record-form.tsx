import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { useEffect } from "react";
import { FormSetupPage } from "@frontend/components/formSetup/FormSetupPage.tsx";
import { trpc } from "@frontend/lib/trpc.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";

/** Admin-only Customize record form. Volunteers are sent back to the map. */
export const Route = createFileRoute("/_authenticated/record-form")({
  component: RecordFormSetupRoute,
});

function RecordFormSetupRoute() {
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
          Couldn’t load your account.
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

  return <FormSetupPage />;
}
