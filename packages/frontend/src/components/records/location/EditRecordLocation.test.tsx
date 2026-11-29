import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditRecordForm } from "@frontend/routes/_authenticated/records/$recordId.edit.tsx";
import { getSampleRecord } from "@frontend/lib/sampleRecords.ts";

const api = vi.hoisted(() => ({
  mutate: vi.fn<(input: unknown) => void>(),
  navigate: vi.fn<(options: unknown) => void>(),
  pending: false,
  invalidate: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  useNavigate: () => api.navigate,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: api.invalidate }),
  useMutation: () => ({ mutate: api.mutate, isPending: api.pending }),
}));
vi.mock("@frontend/lib/trpc.ts", () => ({
  trpc: {
    people: { list: { queryOptions: () => ({}) } },
    records: {
      update: { mutationOptions: () => ({}) },
      list: { queryOptions: () => ({ queryKey: ["records", "list"] }) },
      getById: { queryOptions: () => ({ queryKey: ["records", "getById"] }) },
    },
  },
}));
vi.mock("@frontend/lib/notify.tsx", () => ({
  notify: vi.fn<(variant: string, message: string) => void>(),
}));
vi.mock("@frontend/components/map/MapView.tsx", async () => {
  const { MapView } = await import("@frontend/components/map/testing.ts");
  return { MapView };
});

const record = getSampleRecord("maple-ln");
if (!record) throw new Error("Missing maple-ln test record");
const scrollIntoView = vi.fn<() => void>();
const originalGeolocation = navigator.geolocation;

beforeEach(() => {
  api.mutate.mockClear();
  api.navigate.mockClear();
  api.pending = false;
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: originalGeolocation,
  });
});

function changeAddress() {
  fireEvent.click(screen.getByLabelText("Address *"));
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "115 Union Ave" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Use '115 Union Ave'" }));
}

describe("editing a record's location", () => {
  it("blocks a changed address without a pin and opens the collapsed location section", async () => {
    render(<EditRecordForm record={record} />);
    changeAddress();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Location" }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    const error = await screen.findByRole("alert");
    expect(error).toHaveTextContent("Place the pin on the exact planting spot");
    expect(scrollIntoView).toHaveBeenCalled();
    expect(error.parentElement).toHaveFocus();
    expect(
      screen.getByRole("button", { name: "Pin the exact planting spot" }),
    ).toHaveClass("border-error");
    expect(api.mutate).not.toHaveBeenCalled();
  });

  it("saves confirmed coordinates with the new address and preserves unrelated record data", async () => {
    render(<EditRecordForm record={record} />);
    changeAddress();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({
            coords: { latitude: 43.09, longitude: -73.79, accuracy: 4 },
          } as GeolocationPosition),
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Center map on my location" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Use this spot" }));
    await waitFor(
      () =>
        expect(screen.getByLabelText("Saved pin map preview")).toBeVisible(),
      { timeout: 3000 },
    );
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    expect(api.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        id: record.id,
        address: "115 Union Ave",
        lat: 43.09,
        lng: -73.79,
        treeNumber: record.treeNumber,
        treeCount: record.treeCount,
        status: record.status,
        photos: record.photos,
        healthChecks: record.healthChecks,
        location: expect.objectContaining({
          description: record.location.description,
        }),
      }),
    );
  });

  it("discards an unconfirmed move and leaves the form unchanged", async () => {
    render(<EditRecordForm record={record} />);
    fireEvent.click(screen.getByRole("button", { name: "Move pin" }));
    expect(screen.getByText("Before")).toBeVisible();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: /^Save$/ })).toBeDisabled();
    expect(api.mutate).not.toHaveBeenCalled();
  });

  it("keeps other edits while confirming a pin move and clears the pin error", async () => {
    render(<EditRecordForm record={record} />);
    fireEvent.change(
      screen.getByLabelText("Location description & landmarks"),
      { target: { value: "Beside the gate" } },
    );
    changeAddress();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    expect(screen.getByRole("alert")).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Pin the exact planting spot" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Use this spot" }));
    await waitFor(
      () =>
        expect(screen.getByLabelText("Saved pin map preview")).toBeVisible(),
      { timeout: 3000 },
    );
    expect(
      screen.queryByText("Place the pin on the exact planting spot"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("Location description & landmarks"),
    ).toHaveValue("Beside the gate");
  });
});
