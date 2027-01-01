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
import { routeTree } from "@frontend/routeTree.gen.ts";
import { trpc } from "@frontend/lib/trpc.ts";

beforeEach(() => {
  vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderHome(path: string, savedIds: string[], desktop = false) {
  if (desktop) {
    vi.stubGlobal("matchMedia", (media: string) => ({
      matches: true,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  }
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(
    trpc.map.markers.queryOptions({}).queryKey,
    mockMapMarkers,
  );
  client.setQueryData(trpc.people.activeMembers.queryOptions().queryKey, []);
  client.setQueryData(trpc.savedList.list.queryOptions().queryKey, savedIds);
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
  return router;
}

it("narrows the phone list and pins to saved records", async () => {
  const router = await renderHome("/?view=saved", ["willowbrook-rd"]);
  expect(
    await screen.findByRole("heading", { name: "Saved (1)" }),
  ).toBeInTheDocument();
  expect(screen.getByText("31 Willowbrook Rd")).toBeInTheDocument();
  expect(screen.queryByText("7 Lantern Ct")).not.toBeInTheDocument();
  const pins = within(screen.getByTestId("map-stub"));
  expect(
    pins.getByRole("button", { name: "willowbrook-rd" }),
  ).toBeInTheDocument();
  expect(pins.queryByRole("button", { name: "lantern-ct" })).toBeNull();

  fireEvent.click(pins.getByRole("button", { name: "willowbrook-rd" }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      view: "saved",
      record: "willowbrook-rd",
    }),
  );
});

it("shows the empty saved state and returns to all records", async () => {
  await renderHome("/?view=saved", []);
  expect(await screen.findByText("No saved records yet")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show all records" }));
  expect(
    await screen.findByRole("heading", { name: "Records (8)" }),
  ).toBeInTheDocument();
});

it("clears a search that matches nothing in Saved", async () => {
  await renderHome("/?view=saved", ["willowbrook-rd", "lantern-ct"]);
  await screen.findByRole("heading", { name: "Saved (2)" });
  fireEvent.change(screen.getByRole("textbox", { name: "Search trees" }), {
    target: { value: "zzzz" },
  });
  expect(
    await screen.findByText('Nothing matches "zzzz".'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByText("Clear search"));
  expect(
    await screen.findByRole("heading", { name: "Saved (2)" }),
  ).toBeInTheDocument();
});

it("shows the desktop saved view and keeps the table available", async () => {
  await renderHome("/", ["willowbrook-rd"], true);
  await screen.findByRole("heading", { name: "Records (8)" });
  fireEvent.click(screen.getByRole("button", { name: "All records" }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: /Saved/ }));
  expect(
    await screen.findByRole("heading", { name: "Saved (1)" }),
  ).toBeInTheDocument();
  expect(screen.getByText(", saved")).toBeInTheDocument();
});
