import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecordFullMap } from "@frontend/components/records/RecordFullMap.tsx";
import { recordToMarker } from "@frontend/components/records/recordMarkers.tsx";
import {
  getSampleRecord,
  listSampleRecords,
} from "@frontend/lib/sampleRecords.ts";
import {
  lastStubPanTo,
  resetStubCamera,
} from "@frontend/components/map/stubCamera.ts";

// Swap the Google map for the stub so the camera can be inspected.
vi.mock("@frontend/components/map/MapView.tsx", async () => {
  const { MapView } = await import("@frontend/components/map/testing.ts");
  return { MapView };
});

afterEach(cleanup);

describe("RecordFullMap", () => {
  it("titles the page with the address, links back, and re-centers", async () => {
    const record = getSampleRecord("maple-ln");
    if (!record) throw new Error("Missing sample record");
    resetStubCamera();
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => (
          <RecordFullMap
            record={record}
            others={listSampleRecords().map(recordToMarker)}
          />
        ),
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole("heading", { name: record.address }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to record" }),
    ).toHaveAttribute("href", "/records/maple-ln");
    fireEvent.click(screen.getByRole("button", { name: "Re-center on tree" }));
    expect(lastStubPanTo()?.pos).toEqual({ lat: record.lat, lng: record.lng });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when nearby trees failed to load and retries", async () => {
    const record = getSampleRecord("maple-ln");
    if (!record) throw new Error("Missing sample record");
    const retry = vi.fn<() => void>();
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => (
          <RecordFullMap record={record} others={[]} onRetryOthers={retry} />
        ),
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load nearby trees.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
