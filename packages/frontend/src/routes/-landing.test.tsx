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
import { afterEach, expect, it, vi } from "vitest";
import { mockMapMarkers } from "@backend/services/mockMapMarkers.ts";
import { routeTree } from "@frontend/routeTree.gen.ts";
import { trpc } from "@frontend/lib/trpc.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

it("scrolls the list to a record when its pin is clicked", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();
  Element.prototype.scrollIntoView = scrollIntoView;
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(
    trpc.map.markers.queryOptions({}).queryKey,
    mockMapMarkers,
  );
  client.setQueryData(trpc.people.activeMembers.queryOptions().queryKey, []);
  client.setQueryData(trpc.savedList.list.queryOptions().queryKey, []);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    context: { auth: { isAuthed: true, isPending: false, user: null } },
  });
  await act(() => router.load());
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const pins = within(await screen.findByTestId("map-stub"));
  expect(scrollIntoView).not.toHaveBeenCalled();

  fireEvent.click(pins.getByRole("button", { name: "willowbrook-rd" }));

  await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
  const row = scrollIntoView.mock.contexts[0] as HTMLElement;
  expect(row).toHaveTextContent("31 Willowbrook Rd");
  expect(row.closest("li")).not.toBeNull();
});

it("lists every record type and keeps the pins while toggling the sheet", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const pruning = mockMapMarkers.slice(0, 1).map((marker) => ({
    ...marker,
    id: "pruning-1",
    recordType: "pruning" as const,
  }));
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(trpc.map.markers.queryOptions({}).queryKey, [
    ...mockMapMarkers,
    ...pruning,
  ]);
  client.setQueryData(trpc.people.activeMembers.queryOptions().queryKey, [
    { uid: "dana-ruiz", name: "Dana Ruiz", role: "volunteer" },
  ]);
  client.setQueryData(trpc.savedList.list.queryOptions().queryKey, []);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    context: { auth: { isAuthed: true, isPending: false, user: null } },
  });
  await act(() => router.load());
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", {
    name: `Records (${mockMapMarkers.length + 1})`,
  });
  const pins = within(screen.getByTestId("map-stub"));
  expect(pins.getByRole("button", { name: "maple-ln" })).toBeInTheDocument();
  expect(pins.getByRole("button", { name: "pruning-1" })).toBeInTheDocument();
  expect(screen.getAllByText(/· Dana Ruiz$/)).toHaveLength(3);
  expect(screen.getAllByText(/· Former member$/).length).toBeGreaterThan(0);
  const rows = Array.from(
    document.querySelectorAll("li .type-supporting"),
    (row) => row.textContent,
  );
  expect(rows).toEqual([
    "48 Birchfield Ave",
    "260 Fernhill Dr",
    "7 Lantern Ct",
    "12 Maple Hollow Ln · Tree #1",
    "12 Maple Hollow Ln · Tree #2",
    "12 Maple Hollow Ln · Tree #2",
    "115 Orchard Row",
    "203 Quarry St",
    "31 Willowbrook Rd",
  ]);

  fireEvent.click(screen.getByRole("button", { name: /Expand list/ }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ sheet: "expanded" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Show map" }));
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({ sheet: "partial" }),
  );
  expect(
    within(screen.getByTestId("map-stub")).getByRole("button", {
      name: "pruning-1",
    }),
  ).toBeInTheDocument();
});
