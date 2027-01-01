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
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MapMarker, SavedTreeRecord } from "@repo/common";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";
import type { MapViewProps } from "@frontend/components/map/testing.ts";
import { notify } from "@frontend/lib/notify.tsx";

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
  location: { ownership: null, description: null },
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

const marker = (id: string, address: string, lat: number, lng: number) =>
  ({
    id,
    lat,
    lng,
    address,
    treeNumber: 1,
    treeCount: 1,
    recordType: "planting",
    status: "approved",
    seasonYear: 2026,
    issuedBy: "Sustainable Saratoga",
  }) satisfies MapMarker;

const markers = vi.hoisted(() => [] as MapMarker[]);
const drag = vi.hoisted(() => ({ to: { lat: 0, lng: 0 } }));

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
vi.mock("@frontend/lib/notify.tsx", () => ({
  notify: vi.fn<(variant: "success" | "error", message: string) => void>(),
}));
vi.mock("@frontend/components/map/MapView.tsx", async () => {
  const { MapView: Stub } = await import("@frontend/components/map/testing.ts");
  return {
    MapView: (props: MapViewProps) => (
      <>
        <Stub {...props} />
        {props.onCenterChange && (
          <button type="button" onClick={() => props.onCenterChange?.(drag.to)}>
            Drag map
          </button>
        )}
      </>
    ),
  };
});
vi.mock("@frontend/lib/trpc.ts", () => {
  const query = (key: string, data: () => unknown) => ({
    queryOptions: (input?: unknown) => ({
      queryKey: [key, input],
      queryFn:
        typeof input === "symbol" ? input : () => Promise.resolve(data()),
    }),
  });
  return {
    trpc: {
      users: {
        me: query("me", () => ({
          session: { uid: "current-user" },
          profile: {
            firstName: "Dana",
            lastName: "Ruiz",
            email: "dana@example.com",
            role: "admin",
            status: "active",
          },
        })),
      },
      people: {
        activeMembers: query("members", () => [
          { uid: "current-user", name: "Dana Ruiz", role: "admin" },
        ]),
      },
      map: { markers: query("markers", () => markers) },
      records: {
        get: query("record", () => saved),
        countAtAddress: query("count", () => ({
          count: 0,
          nextTreeNumber: 1,
          existingRecordId: null,
        })),
        create: { mutationOptions: (options: object) => options },
        update: { mutationOptions: (options: object) => options },
        pathFilter: () => ({ queryKey: ["record"] }),
      },
    },
  };
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  markers.splice(
    0,
    markers.length,
    marker("near", "60 Phila St", saved.lat + 0.00005, saved.lng),
    marker("far", "9 Lincoln Ave", 43.0789, -73.7801),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function renderAt(path: string, heading: string) {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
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
  await screen.findByRole("heading", { name: heading });
}

async function openMovePin() {
  await renderAt("/records/AAAA-0001/edit", "Edit record");
  fireEvent.click(await screen.findByRole("button", { name: "Move pin" }));
  const card = await screen.findByRole("region", { name: "Move pin" });
  await within(card).findByText("Near 60 Phila St");
  return card;
}

describe("Desktop record pages", () => {
  it("counts the required fields left and places the pin in the form", async () => {
    await renderAt("/records/new", "New record");
    const create = screen.getByRole("button", { name: "Create record" });
    expect(create).toBeDisabled();
    expect(screen.getByText("2 required fields left")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Address *"));
    fireEvent.change(screen.getByRole("searchbox", { name: /address/i }), {
      target: { value: "9 Lin" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: /9 Lincoln Ave/ }),
    );

    expect(screen.getByText("1 required field left")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Use this spot" }));
    expect(
      await screen.findByText("Pin placed at the planting spot."),
    ).toBeInTheDocument();
    await screen.findByLabelText("Saved pin map preview", undefined, {
      timeout: 2000,
    });
    expect(screen.queryByText(/required fields? left/)).toBeNull();
    expect(create).toBeEnabled();
  });

  it("offers the new address when the pin lands nearer a different one", async () => {
    const card = await openMovePin();
    drag.to = { lat: 43.0789, lng: -73.7801 };
    fireEvent.click(screen.getByRole("button", { name: "Drag map" }));
    await within(card).findByText("Near 9 Lincoln Ave");
    expect(
      within(card).getByText(/^Moved about \d+ ft from before$/),
    ).toBeInTheDocument();

    fireEvent.click(
      within(card).getByRole("button", { name: "Save location" }),
    );
    const prompt = await screen.findByRole("dialog", {
      name: "Update the address too?",
    });
    expect(prompt).toHaveTextContent("Was62 Phila St");
    expect(prompt).toHaveTextContent("Now9 Lincoln Ave");
    fireEvent.click(
      within(prompt).getByRole("button", { name: "Use 9 Lincoln Ave" }),
    );

    await waitFor(() =>
      expect(screen.getByLabelText("Address *")).toHaveValue(
        "9 Lincoln Ave, Saratoga Springs, NY",
      ),
    );
    expect(screen.queryByRole("region", { name: "Move pin" })).toBeNull();
    expect(notify).toHaveBeenCalledWith("success", "Pin moved");
  });

  it("keeps the address without asking when the nearest one is unchanged", async () => {
    const card = await openMovePin();
    drag.to = { lat: saved.lat + 0.0001, lng: saved.lng };
    fireEvent.click(screen.getByRole("button", { name: "Drag map" }));
    await within(card).findByText(/^Moved about \d+ ft from before$/);
    await new Promise((resolve) => setTimeout(resolve, 400));

    fireEvent.click(
      within(card).getByRole("button", { name: "Save location" }),
    );

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Move pin" })).toBeNull(),
    );
    expect(
      screen.queryByRole("dialog", { name: "Update the address too?" }),
    ).toBeNull();
    expect(screen.getByLabelText("Address *")).toHaveValue(
      "62 Phila St, Saratoga Springs, NY",
    );
  });
});
