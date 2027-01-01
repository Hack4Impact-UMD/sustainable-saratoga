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
import { DeleteRecordControl } from "@frontend/components/records/DeleteRecordControl.tsx";

const deleteRecord = vi.hoisted(() =>
  vi.fn<(input: { id: string }) => Promise<{ id: string }>>(),
);
const restoreRecord = vi.hoisted(() =>
  vi.fn<(input: { id: string }) => Promise<{ id: string }>>(),
);
const notify = vi.hoisted(() =>
  vi.fn<
    (
      variant: "success" | "error",
      message: string,
      action?: { label: string; onClick: () => void },
    ) => void
  >(),
);

vi.mock("@frontend/lib/notify.tsx", () => ({ notify }));
vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    records: {
      delete: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: deleteRecord,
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
    savedList: {
      list: {
        queryOptions: () => ({
          queryKey: ["savedList"],
          queryFn: () => Promise.resolve([]),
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
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderControl() {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <p>Map</p>,
  });
  const recordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/records/$recordId",
    component: () => <DeleteRecordControl recordId="AAAA-0001" canDelete />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, recordRoute]),
    history: createMemoryHistory({ initialEntries: ["/records/AAAA-0001"] }),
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
  await screen.findByRole("button", { name: "More actions" });
  return router;
}

async function openDelete() {
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Delete record" }),
  );
}

describe("DeleteRecordControl", () => {
  it("asks for confirmation, then deletes, returns to the map, and offers Undo", async () => {
    deleteRecord.mockResolvedValue({ id: "AAAA-0001" });
    const router = await renderControl();

    await openDelete();
    expect(
      await screen.findByRole("alertdialog", { name: "Delete this record?" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(deleteRecord).toHaveBeenCalledWith(
      { id: "AAAA-0001" },
      expect.anything(),
    );
    expect(router.state.location.pathname).toBe("/");
    expect(notify).toHaveBeenCalledWith(
      "success",
      "Record moved to Recently deleted",
      {
        label: "Undo",
        onClick: expect.any(Function),
      },
    );
  });

  it("restores immediately when Undo is pressed", async () => {
    deleteRecord.mockResolvedValue({ id: "AAAA-0001" });
    restoreRecord.mockResolvedValue({ id: "AAAA-0001" });
    await renderControl();

    await openDelete();
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await act(async () => {
      await Promise.resolve();
    });

    const action = notify.mock.calls[0]?.[2];
    action?.onClick();
    await act(async () => {
      await Promise.resolve();
    });
    expect(restoreRecord).toHaveBeenCalledWith(
      { id: "AAAA-0001" },
      expect.anything(),
    );
  });

  it("closes the dialog without deleting when Cancel is pressed", async () => {
    await renderControl();
    await openDelete();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(deleteRecord).not.toHaveBeenCalled();
  });
});
