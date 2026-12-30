import type { SavedTreeRecord } from "@repo/common";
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
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { AuthContext } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

const profileState = vi.hoisted(() => ({
  role: "admin" as "admin" | "volunteer",
}));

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
  species: "Red maple",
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
  contacts: {
    treeHost: null,
    propertyOwner: null,
    email: null,
    phone: null,
  },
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

vi.mock("@frontend/lib/firebase.ts", () => ({ auth: {} }));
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
        me: {
          queryOptions: () => ({
            queryKey: ["me"],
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
        activeMembers: query("members", [
          { uid: "current-user", name: "Dana Ruiz", role: "admin" },
        ]),
      },
      map: {
        markers: query("markers", []),
        pathFilter: () => ({ queryKey: ["markers"] }),
      },
      savedList: {
        list: query("savedList", []),
        save: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: () => Promise.resolve({ id: saved.id, saved: true }),
          }),
        },
        unsave: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: () => Promise.resolve({ id: saved.id, saved: false }),
          }),
        },
        pathFilter: () => ({ queryKey: ["savedList"] }),
      },
      records: {
        get: {
          queryOptions: () => ({
            queryKey: ["record"],
            queryFn: () => Promise.resolve(saved),
          }),
        },
        healthChecks: query("checks", []),
        delete: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: () => Promise.resolve({ id: saved.id }),
          }),
        },
        restore: {
          mutationOptions: (options: object) => ({
            ...options,
            mutationFn: () => Promise.resolve(saved),
          }),
        },
        pathFilter: () => ({ queryKey: ["record"] }),
      },
    },
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderRecord(role: "admin" | "volunteer") {
  profileState.role = role;
  const auth: AuthState = {
    isPending: false,
    isAuthed: true,
    user: { uid: "current-user" } as AuthState["user"],
  };
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: ["/records/AAAA-0001"],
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
  await screen.findByRole("heading", { level: 1 });
}

describe("/records/$recordId route", () => {
  it("shows Delete in the ⋮ menu for admins", async () => {
    await renderRecord("admin");
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(
      await screen.findByRole("menuitem", { name: "Delete record" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete record" }),
    ).not.toBeInTheDocument();
  });

  it("shows Save and hides Delete for volunteers", async () => {
    await renderRecord("volunteer");
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(
      await screen.findByRole("menuitem", { name: "Save" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Delete record" }),
    ).not.toBeInTheDocument();
  });
});
