import type { DeletedTreeRecord } from "@repo/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecentlyDeletedPage } from "@frontend/components/records/RecentlyDeletedPage.tsx";

const listState = vi.hoisted(() => ({
  rows: [] as DeletedTreeRecord[],
}));
const restoreRecord = vi.hoisted(() =>
  vi.fn<(input: { id: string }) => Promise<{ id: string }>>(),
);
const notify = vi.hoisted(() =>
  vi.fn<(variant: "success" | "error", message: string) => void>(),
);

vi.mock("@frontend/lib/notify.tsx", () => ({ notify }));
vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    records: {
      listDeleted: {
        queryOptions: () => ({
          queryKey: ["records", "listDeleted"],
          queryFn: () => Promise.resolve(listState.rows),
        }),
      },
      restore: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: restoreRecord,
        }),
      },
      pathFilter: () => ({ queryKey: ["records"] }),
    },
    map: { pathFilter: () => ({ queryKey: ["map"] }) },
    savedList: { pathFilter: () => ({ queryKey: ["savedList"] }) },
  },
}));

afterEach(() => {
  listState.rows = [];
  cleanup();
  vi.clearAllMocks();
});

async function renderPage() {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
  });
  const deletedRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/records/recently-deleted",
    component: RecentlyDeletedPage,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, deletedRoute]),
    history: createMemoryHistory({
      initialEntries: ["/records/recently-deleted"],
    }),
  });
  await act(() => router.load());
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: /Recently deleted/ });
}

describe("RecentlyDeletedPage", () => {
  it("shows an empty state when nothing is deleted", async () => {
    await renderPage();
    expect(
      await screen.findByRole("heading", { name: "Recently deleted (0)" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("No recently deleted records"),
    ).toBeInTheDocument();
  });

  it("lists deleted records with when, who, and Restore", async () => {
    listState.rows = [
      {
        id: "AAAA-0001",
        address: "62 Phila St",
        city: "Saratoga Springs",
        state: "NY",
        species: "Red maple",
        treeNumber: 1,
        deletedAt: "2026-12-04T19:11:00.000Z",
        deletedBy: "Ada Admin",
      },
    ];
    restoreRecord.mockResolvedValue({ id: "AAAA-0001" });
    await renderPage();

    expect(
      await screen.findByRole("heading", { name: "Recently deleted (1)" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("62 Phila St")).toBeInTheDocument();
    expect(screen.getByText(/Ada Admin/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(restoreRecord).toHaveBeenCalledWith(
      { id: "AAAA-0001" },
      expect.anything(),
    );
    expect(notify).toHaveBeenCalledWith("success", "Record restored.");
  });
});
