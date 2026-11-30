import type { MapMarker } from "@repo/common";
import { useState } from "react";
import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapView } from "@frontend/components/map/MapView.tsx";
import { MapViewStub } from "@frontend/components/map/MapViewStub.tsx";
import {
  lastStubPanTo,
  resetStubCamera,
} from "@frontend/components/map/stubCamera.ts";
import { useMapCamera } from "@frontend/components/map/useMapCamera.ts";

const mapsMock = vi.hoisted(() => {
  const state: {
    center: { lat: number; lng: number };
    centerListener: (() => void) | null;
  } = {
    center: { lat: 43.0831, lng: -73.7846 },
    centerListener: null,
  };
  const mapInstance = {
    panTo: (center: { lat: number; lng: number }) => {
      state.center = center;
      state.centerListener?.();
    },
    setZoom: vi.fn<(zoom: number) => void>(),
    getCenter: () => ({ toJSON: () => state.center }),
    addListener: (_event: string, listener: () => void) => {
      state.centerListener = listener;
      return {
        remove: () => {
          state.centerListener = null;
        },
      };
    },
  };
  const geocodingLibrary = {
    Polyline: vi.fn<
      () => { setMap: (map: unknown) => void; setPath: (path: unknown) => void }
    >(function () {
      return {
        setMap: vi.fn<(map: unknown) => void>(),
        setPath: vi.fn<(path: unknown) => void>(),
      };
    }),
    Geocoder: class {
      async geocode() {
        return await Promise.resolve({
          results: [
            {
              address_components: [
                { long_name: "65", types: ["street_number"] },
                { long_name: "Phila St", types: ["route"] },
              ],
              geometry: {
                location: {
                  toJSON: () => ({ lat: 43.082886, lng: -73.784522 }),
                },
              },
            },
          ],
        });
      }
    },
  };
  return { state, mapInstance, geocodingLibrary };
});

// Just enough of the SDK to render GoogleMap's layout without loading Google.
vi.mock("@vis.gl/react-google-maps", () => ({
  APILoadingStatus: { FAILED: "FAILED", AUTH_FAILURE: "AUTH_FAILURE" },
  APIProvider: ({ children }: { children: ReactNode }) => children,
  Map: ({
    className,
    children,
  }: {
    className?: string;
    children: ReactNode;
  }) => (
    <div data-testid="map" className={className}>
      {children}
    </div>
  ),
  AdvancedMarker: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  useApiLoadingStatus: () => "LOADED",
  useMap: () => mapsMock.mapInstance,
  useMapsLibrary: () => mapsMock.geocodingLibrary,
}));

const markers = [
  { id: "tree-1", lat: 43.08, lng: -73.78, status: "planted" },
  { id: "tree-2", lat: 43.09, lng: -73.79, status: "requested" },
] as MapMarker[];

function renderMarker(marker: MapMarker, selected: boolean) {
  return (
    <span data-testid={`pin-${marker.id}`} data-selected={String(selected)} />
  );
}

function GeocodeButton() {
  const { geocodeAddress, panTo } = useMapCamera();
  return (
    <button
      type="button"
      onClick={async () => {
        const location = await geocodeAddress("62 Phila St");
        panTo(location, 18);
      }}
    >
      Find address
    </button>
  );
}

function ReverseGeocodeButton() {
  const { reverseGeocode } = useMapCamera();
  const [address, setAddress] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () =>
          setAddress(await reverseGeocode({ lat: 43.082886, lng: -73.784522 }))
        }
      >
        Find nearby address
      </button>
      <output data-testid="reverse-address">{address}</output>
    </>
  );
}

function PanButton() {
  const { panTo } = useMapCamera();
  return (
    <button type="button" onClick={() => panTo({ lat: 1, lng: 2 }, 17)}>
      Pan
    </button>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  resetStubCamera();
  mapsMock.state.center = { lat: 43.0831, lng: -73.7846 };
  mapsMock.state.centerListener = null;
});

describe("MapViewStub", () => {
  it("draws the before position and a dashed path to the proposed position", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "test-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_MAP_ID", "test-map-id");
    const from = { lat: 43.08, lng: -73.78 };
    const to = { lat: 43.09, lng: -73.79 };
    const { rerender, unmount } = render(
      <MapView
        markers={[]}
        onMarkerSelect={() => {}}
        renderMarker={() => null}
        pinComparison={{ from, to }}
      />,
    );
    expect(screen.getByText("Before")).toBeVisible();
    expect(mapsMock.geocodingLibrary.Polyline).toHaveBeenLastCalledWith(
      expect.objectContaining({
        icons: [expect.objectContaining({ repeat: "8px" })],
      }),
    );
    const line = mapsMock.geocodingLibrary.Polyline.mock.results.at(-1)?.value;
    expect(line.setPath).toHaveBeenLastCalledWith([from, to]);
    rerender(
      <MapView
        markers={[]}
        onMarkerSelect={() => {}}
        renderMarker={() => null}
        pinComparison={{ from, to: from }}
      />,
    );
    expect(mapsMock.geocodingLibrary.Polyline).toHaveBeenCalledTimes(1);
    expect(line.setPath).toHaveBeenLastCalledWith([from, from]);
    expect(line.setMap).not.toHaveBeenCalledWith(null);
    unmount();
    expect(line.setMap).toHaveBeenLastCalledWith(null);
  });

  it("renders a button per marker", () => {
    render(
      <MapViewStub
        markers={markers}
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
      />,
    );

    expect(screen.getByRole("button", { name: "tree-1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "tree-2" })).toBeInTheDocument();
  });

  it("geocodes an address and reports the map's updated center", async () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "test-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_MAP_ID", "test-map-id");
    const onCenterChange =
      vi.fn<(center: { lat: number; lng: number }) => void>();
    render(
      <MapView
        markers={[]}
        onMarkerSelect={() => {}}
        renderMarker={() => null}
        onCenterChange={onCenterChange}
      >
        <GeocodeButton />
      </MapView>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Find address" }));

    await waitFor(() => {
      expect(onCenterChange).toHaveBeenLastCalledWith({
        lat: 43.082886,
        lng: -73.784522,
      });
    });
    expect(mapsMock.state.center).toEqual({ lat: 43.082886, lng: -73.784522 });
  });

  it("reverse geocodes a map coordinate to its nearest street address", async () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "test-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_MAP_ID", "test-map-id");
    render(
      <MapView markers={[]} onMarkerSelect={() => {}} renderMarker={() => null}>
        <ReverseGeocodeButton />
      </MapView>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Find nearby address" }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("reverse-address")).toHaveTextContent(
        "65 Phila St",
      );
    });
  });

  it("calls onMarkerSelect with the clicked marker's id", () => {
    const onMarkerSelect = vi.fn<(id: string) => void>();
    render(
      <MapViewStub
        markers={markers}
        onMarkerSelect={onMarkerSelect}
        renderMarker={renderMarker}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "tree-2" }));

    expect(onMarkerSelect).toHaveBeenCalledExactlyOnceWith("tree-2");
  });

  it("passes selectedId through to renderMarker", () => {
    render(
      <MapViewStub
        markers={markers}
        selectedId="tree-1"
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
      />,
    );

    expect(screen.getByTestId("pin-tree-1")).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(screen.getByTestId("pin-tree-2")).toHaveAttribute(
      "data-selected",
      "false",
    );
  });

  it("gives children a camera that records the last pan", () => {
    const onCenterChange =
      vi.fn<(center: { lat: number; lng: number }) => void>();
    render(
      <MapViewStub
        markers={markers}
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
        defaultCenter={{ lat: 43, lng: -73 }}
        onCenterChange={onCenterChange}
      >
        <PanButton />
      </MapViewStub>,
    );

    expect(onCenterChange).toHaveBeenCalledWith({ lat: 43, lng: -73 });
    fireEvent.click(screen.getByRole("button", { name: "Pan" }));

    expect(lastStubPanTo()).toEqual({ pos: { lat: 1, lng: 2 }, zoom: 17 });
    expect(onCenterChange).toHaveBeenLastCalledWith({ lat: 1, lng: 2 });
  });
});

describe("MapView", () => {
  it("renders the stub when the API key is missing", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "");
    render(
      <MapView
        markers={markers}
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
      />,
    );

    expect(screen.getByTestId("map-stub")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "tree-1" })).toBeInTheDocument();
  });

  it("draws overlays in a layer over the map, not below it", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "test-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_MAP_ID", "test-map-id");
    render(
      <MapView
        markers={markers}
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
      >
        <PanButton />
      </MapView>,
    );

    // jsdom has no layout, so check the structure that keeps overlays
    // inside the map's box: a full-size absolute layer in the same
    // positioned wrapper as the map.
    const map = screen.getByTestId("map");
    const layer = screen.getByTestId("map-overlay");
    expect(map.parentElement).toHaveClass("relative");
    expect(layer.parentElement).toBe(map.parentElement);
    expect(layer).toHaveClass("absolute", "inset-0", "pointer-events-none");
    expect(layer).toContainElement(screen.getByRole("button", { name: "Pan" }));
  });

  it("shows a fallback, not a map, when the Map ID is missing", () => {
    vi.stubEnv("VITE_GOOGLE_MAPS_API_KEY", "test-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_MAP_ID", "");
    render(
      <MapView
        markers={markers}
        onMarkerSelect={vi.fn<(id: string) => void>()}
        renderMarker={renderMarker}
      >
        <PanButton />
      </MapView>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "The map couldn't load.",
    );
    expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pan" }));
  });
});
