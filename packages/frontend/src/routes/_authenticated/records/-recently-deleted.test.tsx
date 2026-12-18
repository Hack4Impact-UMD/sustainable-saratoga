import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

const profileState = vi.hoisted(() => ({
  role: "admin" as "admin" | "volunteer",
}));

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));

vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    users: {
      me: {
        queryOptions: () => ({
          queryKey: ["users", "me"],
          queryFn: () =>
            Promise.resolve({
              session: { uid: "current-user" },
              profile: {
                firstName: "Dana",
                lastName: "Ruiz",
                email: "dana@example.com",
                role: profileState.role,
                status: "active",
              },
            }),
        }),
      },
    },
    people: {
      activeMembers: {
        queryOptions: () => ({
          queryKey: ["people", "activeMembers"],
          queryFn: () => Promise.resolve([]),
        }),
      },
    },
    records: {
      listDeleted: {
        queryOptions: () => ({
          queryKey: ["records", "listDeleted"],
          queryFn: () => Promise.resolve([]),
        }),
      },
    },
    map: {
      markers: {
        queryOptions: () => ({
          queryKey: ["map", "markers"],
          queryFn: () => Promise.resolve([]),
        }),
      },
    },
  },
}));

function renderRoute(role: "admin" | "volunteer") {
  profileState.role = role;
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: ["/records/recently-deleted"],
    }),
    context: { auth },
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} context={{ auth }} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("/records/recently-deleted route", () => {
  it("allows admins to render the page", async () => {
    const router = renderRoute("admin");
    expect(
      await screen.findByRole("heading", { name: /Recently deleted/ }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/records/recently-deleted");
  });

  it("redirects volunteers to the records page", async () => {
    const router = renderRoute("volunteer");
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
  });
});
