import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CreateTreeRecordInput } from "@repo/common";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";
import { notify } from "@frontend/lib/notify.tsx";

const createRecord = vi.hoisted(() =>
  vi.fn<(input: CreateTreeRecordInput) => Promise<{ id: string }>>(),
);

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
vi.mock("@frontend/lib/notify.tsx", () => ({
  notify:
    vi.fn<
      (
        variant: "success" | "error",
        message: string,
        action?: { label: string; onClick: () => void },
      ) => void
    >(),
}));
vi.mock("@frontend/components/map/MapView.tsx", async () => {
  const { MapView } = await import("@frontend/components/map/testing.ts");
  return { MapView };
});
vi.mock("@frontend/lib/trpc.ts", () => {
  const query = (key: string, data: unknown) => ({
    queryOptions: () => ({
      queryKey: [key],
      queryFn: () => Promise.resolve(data),
    }),
  });
  return {
    trpc: {
      users: {
        me: query("me", {
          session: { uid: "current-user" },
          profile: {
            firstName: "Dana",
            lastName: "Ruiz",
            email: "dana@example.com",
            role: "admin",
            status: "active",
          },
        }),
      },
      people: {
        activeMembers: query("members", [
          { uid: "current-user", name: "Dana Ruiz", role: "admin" },
        ]),
      },
      map: {
        markers: query("markers", [
          {
            id: "AAAA-0001",
            lat: 43.082886,
            lng: -73.784522,
            address: "62 Phila St",
            treeNumber: 1,
            treeCount: 1,
            recordType: "planting",
            status: "planted",
            seasonYear: 2026,
            issuedBy: "unassigned",
          },
        ]),
        pathFilter: () => ({ queryKey: ["markers"] }),
      },
      records: {
        get: {
          queryOptions: () => ({
            queryKey: ["record"],
            queryFn: () => new Promise(() => {}),
          }),
        },
        countAtAddress: {
          queryOptions: (input: unknown) => ({
            queryKey: ["count", input],
            queryFn:
              typeof input === "symbol"
                ? input
                : () =>
                    Promise.resolve({
                      count: 1,
                      nextTreeNumber: 2,
                      existingRecordId: "AAAA-0001",
                    }),
          }),
        },
        create: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: createRecord,
          }),
        },
        pathFilter: () => ({ queryKey: ["record"] }),
      },
    },
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function renderNewRecord() {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/records/new"] }),
    context: { auth },
  });
  await act(() => router.load());
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "New record" });
  return router;
}

describe("New record", () => {
  it("creates the record once it has an address and a pin", async () => {
    createRecord.mockResolvedValue({ id: "BBBB-0002" });
    const router = await renderNewRecord();
    const create = screen.getByRole("button", { name: "Create" });
    expect(create).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Requested/ })).toBeChecked();
    expect(
      screen.getByRole("button", { name: "Responsible member: Dana Ruiz" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Possible/ }));
    fireEvent.click(await screen.findByLabelText("Address *"));
    fireEvent.change(screen.getByRole("searchbox", { name: /address/i }), {
      target: { value: "62 Phi" },
    });
    fireEvent.click(screen.getByRole("button", { name: /62 Phila St/ }));
    fireEvent.click(screen.getByRole("button", { name: "Use this spot" }));
    await screen.findByLabelText("Saved pin map preview", undefined, {
      timeout: 2000,
    });
    expect(screen.getByText(/already at this address/)).toBeInTheDocument();
    expect(create).toBeEnabled();

    fireEvent.click(create);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/records/BBBB-0002"),
    );
    expect(createRecord.mock.calls[0]?.[0]).toMatchObject({
      address: "62 Phila St",
      city: "Saratoga Springs",
      state: "NY",
      lat: 43.082886,
      lng: -73.784522,
      status: "possible",
      responsibleMemberUid: "current-user",
    });
    expect(notify).toHaveBeenCalledWith(
      "success",
      "Record created",
      expect.objectContaining({ label: "View on map" }),
      "Synced",
    );

    const created = vi
      .mocked(notify)
      .mock.calls.find(([, message]) => message === "Record created");
    act(() => created?.[2]?.onClick());
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toMatchObject({
      record: "BBBB-0002",
    });
  });

  it("asks before leaving a record with fields filled in", async () => {
    const router = await renderNewRecord();
    fireEvent.click(screen.getByRole("radio", { name: /Possible/ }));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      await screen.findByRole("dialog", { name: "Leave this new record?" }),
    ).toHaveTextContent("You’ve filled in 1 field.");
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.state.location.pathname).toBe("/records/new");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Discard record" }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(createRecord).not.toHaveBeenCalled();
  });

  it("leaves right away when nothing was filled in", async () => {
    const router = await renderNewRecord();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
