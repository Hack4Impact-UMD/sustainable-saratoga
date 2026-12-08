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
import type { SavedTreeRecord } from "@repo/common";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

const saved = vi.hoisted((): SavedTreeRecord => ({
  id: "AAAA-0001",
  origin: "requested",
  status: "requested",
  address: "62 Phila St",
  city: "Saratoga Springs",
  state: "NY",
  zip: null,
  lat: 43.082886,
  lng: -73.784522,
  treeNumber: 1,
  treeCount: 1,
  species: null,
  scientificName: null,
  cultivar: null,
  responsibleMemberUid: "current-user",
  location: { ownership: null, description: "By the front walk" },
  siteAssessment: {
    exposure: null,
    wireConflict: null,
    treeLawnRowSpace: null,
    ifNotInRow: null,
    overheadUtilities: null,
    undergroundUtilities: null,
    crown: null,
    preparationRequired: null,
    nextSteps: null,
  },
  plantingPreparation: {
    spotFlagged: null,
    readyToPlant: null,
    comingSoonSign: null,
    utilityMarked: null,
    roots: null,
    needToPlant: null,
    notes: null,
  },
  photos: [],
  contacts: { treeHost: null, propertyOwner: null, email: null, phone: null },
  eventPlantingDetails: {
    event: null,
    year: null,
    treeTogaNumber: null,
    plantingDate: null,
    yearPlanted: null,
    plantedBy: null,
  },
  recordInformation: {
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: "current-user",
    lastEditedAt: "2026-01-01T00:00:00.000Z",
    lastEditedBy: "current-user",
  },
}));
const getState = vi.hoisted(() => ({ error: null as unknown }));
const updateRecord = vi.hoisted(() =>
  vi.fn<(input: unknown) => Promise<SavedTreeRecord>>(),
);

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
vi.mock("@frontend/lib/notify.tsx", () => ({
  notify: vi.fn<(variant: "success" | "error", message: string) => void>(),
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
      map: { markers: query("markers", []) },
      records: {
        get: {
          queryOptions: () => ({
            queryKey: ["record"],
            queryFn: () =>
              getState.error
                ? Promise.reject(getState.error)
                : Promise.resolve(saved),
          }),
        },
        update: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: updateRecord,
          }),
        },
        pathFilter: () => ({ queryKey: ["record"] }),
      },
    },
  };
});

afterEach(() => {
  getState.error = null;
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function renderEditRecord(heading = "Edit record") {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: ["/records/AAAA-0001/edit"],
    }),
    context: { auth },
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
  if (heading) await screen.findByRole("heading", { name: heading });
  return router;
}

function describeLocation(text: string) {
  fireEvent.change(
    screen.getByRole("textbox", { name: /Location description/ }),
    { target: { value: text } },
  );
}

describe("Edit record", () => {
  it("asks before discarding unsaved changes", async () => {
    const router = await renderEditRecord();
    describeLocation("Tree lawn by the front walk");

    fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
    expect(
      await screen.findByRole("dialog", { name: "Discard your changes?" }),
    ).toHaveTextContent("You changed 1 field. Nothing has been saved yet.");
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.state.location.pathname).toBe("/records/AAAA-0001/edit");
    expect(
      screen.getByRole("textbox", { name: /Location description/ }),
    ).toHaveValue("Tree lawn by the front walk");

    fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Discard changes" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/records/AAAA-0001"),
    );
    expect(updateRecord).not.toHaveBeenCalled();
  });

  it("leaves without asking when nothing changed", async () => {
    const router = await renderEditRecord();
    fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/records/AAAA-0001"),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("saves and returns to the record without asking", async () => {
    updateRecord.mockResolvedValue(saved);
    const router = await renderEditRecord();
    describeLocation("Tree lawn by the front walk");

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/records/AAAA-0001"),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(updateRecord).toHaveBeenCalledTimes(1);
  });

  it.each(["NOT_FOUND", "BAD_REQUEST"])(
    "says the record doesn't exist on %s",
    async (code) => {
      getState.error = Object.assign(new Error("Record not found."), {
        data: { code },
      });
      const router = await renderEditRecord("");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "This record doesn’t exist.",
      );
      expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
      fireEvent.click(screen.getByRole("link", { name: "Back to records" }));
      await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    },
  );

  it("offers a retry when loading fails", async () => {
    getState.error = new Error("Network error");
    await renderEditRecord("");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to load record.",
    );
    getState.error = null;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("heading", { name: "Edit record" }),
    ).toBeInTheDocument();
  });
});
