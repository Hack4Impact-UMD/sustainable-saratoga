import type { MapMarker } from "@repo/common";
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
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mockMapMarkers } from "@backend/services/mockMapMarkers.ts";
import {
  lastStubPanTo,
  resetStubCamera,
} from "@frontend/components/map/stubCamera.ts";
import { sortRecords } from "@frontend/lib/recordSort.ts";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { trpc } from "@frontend/lib/trpc.ts";

beforeEach(() => {
  vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const members = [
  { uid: "dana-ruiz", name: "Dana Ruiz", role: "volunteer" },
  { uid: "leo-brandt", name: "Leo Brandt", role: "volunteer" },
  { uid: "priya-nair", name: "Priya Nair", role: "volunteer" },
  { uid: "sam-okafor", name: "Sam Okafor", role: "admin" },
] as const;

async function renderDesktop(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(
    trpc.map.markers.queryOptions({}).queryKey,
    mockMapMarkers,
  );
  client.setQueryData(trpc.people.activeMembers.queryOptions().queryKey, [
    ...members,
  ]);
  client.setQueryData(trpc.savedList.list.queryOptions().queryKey, []);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { auth: { isAuthed: true, isPending: false, user: null } },
  });
  await act(() => router.load());
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Records (8)" });
  return router;
}

function panelRow(address: string) {
  return within(screen.getByRole("region", { name: "Records" })).getByRole(
    "button",
    { name: new RegExp(address) },
  );
}

function tableColumn(index: number) {
  return Array.from(
    document.querySelectorAll(`tbody tr td:nth-child(${index})`),
    (cell) => cell.textContent,
  );
}

async function sortBy(column: string, option: string) {
  fireEvent.click(screen.getByRole("button", { name: column }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: option }));
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );
}

it("shows the map beside the records list and selects a record from either", async () => {
  const router = await renderDesktop();

  expect(screen.queryByRole("button", { name: /Expand list/ })).toBeNull();
  expect(panelRow("12 Maple Hollow Ln · Tree #1")).toHaveTextContent(
    "Planted · Leo Brandt",
  );

  fireEvent.click(panelRow("31 Willowbrook Rd"));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      record: "willowbrook-rd",
    }),
  );
  expect(panelRow("31 Willowbrook Rd")).toHaveAttribute("aria-current", "true");

  resetStubCamera();
  fireEvent.click(panelRow("31 Willowbrook Rd"));
  const willowbrook = mockMapMarkers.find(({ id }) => id === "willowbrook-rd");
  await waitFor(() =>
    expect(lastStubPanTo()?.pos).toEqual({
      lat: willowbrook?.lat,
      lng: willowbrook?.lng,
    }),
  );

  fireEvent.click(
    within(screen.getByTestId("map-stub")).getByRole("button", {
      name: "lantern-ct",
    }),
  );
  await waitFor(() =>
    expect(panelRow("7 Lantern Ct")).toHaveAttribute("aria-current", "true"),
  );
  expect(panelRow("31 Willowbrook Rd")).not.toHaveAttribute("aria-current");
  expect(
    screen.getByRole("link", { name: "Open 7 Lantern Ct" }),
  ).toHaveAttribute("href", "/records/lantern-ct");
});

it("sorts the records table by every column both ways and clears the sort", async () => {
  const router = await renderDesktop();
  fireEvent.click(screen.getByRole("button", { name: "All records" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Open table view" }),
  );
  await screen.findByRole("table");
  expect(router.state.location.search).toMatchObject({ sheet: "expanded" });
  const defaultOrder = tableColumn(2);
  expect(defaultOrder[0]).toBe("48 Birchfield Ave");

  await sortBy("Year", "Oldest to newest");
  expect(tableColumn(6).slice(0, 2)).toEqual(["2023", "2023"]);
  expect(screen.getByRole("columnheader", { name: /Year/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await sortBy("Year", "Newest to oldest");
  expect(tableColumn(6).at(-1)).toBe("2023");

  await sortBy("Address & tree", "Z to A");
  expect(tableColumn(2)).toEqual(defaultOrder.toReversed());
  expect(
    screen.getByRole("columnheader", { name: /Address & tree/ }),
  ).toHaveAttribute("aria-sort", "descending");
  expect(
    screen.getByRole("columnheader", { name: /Year/ }),
  ).not.toHaveAttribute("aria-sort");

  await sortBy("Species", "A to Z");
  expect(tableColumn(5)[0]).toBe("American elm");
  await sortBy("Species", "Z to A");
  expect(tableColumn(5)[0]).toBe("White oak");

  await sortBy("Status", "A to Z");
  expect(tableColumn(3)[0]).toBe("Approved");
  await sortBy("Status", "Z to A");
  expect(tableColumn(3)[0]).toBe("Requested");

  await sortBy("Assigned to", "A to Z");
  expect(tableColumn(4).slice(0, 2)).toEqual(["Dana Ruiz", "Dana Ruiz"]);
  await sortBy("Assigned to", "Z to A");
  expect(tableColumn(4)[0]).toBe("Sam Okafor");

  fireEvent.click(screen.getByRole("button", { name: "Assigned to" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Clear sort" }));
  await waitFor(() => expect(tableColumn(2)).toEqual(defaultOrder));
  expect(document.querySelector("th[aria-sort]")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Back to map" }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ sheet: "partial" }),
  );
  expect(screen.getByTestId("map-stub")).toBeInTheDocument();
});

it("filters the desktop list with search like the phone layout", async () => {
  await renderDesktop();

  fireEvent.change(screen.getByRole("textbox", { name: "Search trees" }), {
    target: { value: "maple" },
  });

  await screen.findByRole("heading", { name: "Records (2)" });
  fireEvent.click(screen.getByRole("button", { name: "All records" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Open table view" }),
  );
  expect(await screen.findByRole("table")).toBeInTheDocument();
  expect(tableColumn(2)).toEqual([
    "12 Maple Hollow Ln · Tree #1",
    "12 Maple Hollow Ln · Tree #2",
  ]);
});

it("keeps records with a blank value at the bottom in both directions", () => {
  const [first, second] = mockMapMarkers as [MapMarker, MapMarker];
  const blank = { ...first, id: "blank" };
  delete blank.species;
  const records = [blank, second];

  for (const direction of ["asc", "desc"] as const) {
    expect(
      sortRecords(records, { column: "species", direction }).map(
        (record) => record.id,
      ),
    ).toEqual([second.id, "blank"]);
  }
});
