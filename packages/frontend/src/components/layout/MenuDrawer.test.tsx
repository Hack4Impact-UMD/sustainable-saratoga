import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MenuDrawer } from "@frontend/components/layout/MenuDrawer.tsx";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

const profileState = vi.hoisted(() => ({
  role: "admin" as "admin" | "volunteer",
}));

vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    savedList: {
      list: {
        queryOptions: () => ({
          queryKey: ["savedList"],
          queryFn: () => Promise.resolve(["AAAA-0001"]),
        }),
      },
      save: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: () => Promise.resolve({ id: "AAAA-0001", saved: true }),
        }),
      },
      unsave: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: () => Promise.resolve({ id: "AAAA-0001", saved: false }),
        }),
      },
      pathFilter: () => ({ queryKey: ["savedList"] }),
    },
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
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderMenu(role: "admin" | "volunteer") {
  profileState.role = role;
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <MenuDrawer
          open
          onClose={() => {}}
          onSignOut={() => {}}
          signOutPending={false}
        />
        <Outlet />
      </>
    ),
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
  });
  const deletedRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/records/recently-deleted",
  });
  const peopleRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/people",
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, deletedRoute, peopleRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await act(() => router.load());
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  await screen.findByRole("navigation", { name: "Main menu" });
}

describe("MenuDrawer", () => {
  it("shows Recently deleted to admins", async () => {
    await renderMenu("admin");
    const deleted = await screen.findByRole("link", {
      name: "Recently deleted",
    });
    const people = screen.getByRole("link", { name: "People & invitations" });
    expect(deleted).toHaveAttribute("href", "/records/recently-deleted");
    expect(deleted).toHaveClass("px-3");
    expect(people).toHaveClass("px-3");
    expect(deleted.className).toContain("gap-3");
    expect(people.className).toContain("gap-3");
  });

  it("shows Saved with the live count", async () => {
    await renderMenu("volunteer");
    expect(
      await screen.findByRole("link", { name: "Saved (1)" }),
    ).toHaveAttribute("href", "/?view=saved");
  });

  it("hides Recently deleted from volunteers", async () => {
    await renderMenu("volunteer");
    expect(
      screen.queryByRole("link", { name: "Recently deleted" }),
    ).not.toBeInTheDocument();
  });
});
