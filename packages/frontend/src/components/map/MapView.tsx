import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { MapOverlayLayer } from "@frontend/components/map/MapOverlayLayer.tsx";
import { MapViewStub } from "@frontend/components/map/MapViewStub.tsx";
import type { MapViewProps } from "@frontend/components/map/types.ts";
import { MapCameraContext } from "@frontend/components/map/useMapCamera.ts";
import type {
  MapCamera,
  PanToCall,
} from "@frontend/components/map/useMapCamera.ts";

export type { MapViewProps } from "@frontend/components/map/types.ts";

/** Downtown Saratoga Springs. */
const DEFAULT_CENTER = { lat: 43.0831, lng: -73.7846 };
const DEFAULT_ZOOM = 15;

export function MapView(props: MapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID;

  if (!apiKey) {
    if (import.meta.env.DEV) return <MapViewStub {...props} />;
    return (
      <MapFallback reason="VITE_GOOGLE_MAPS_API_KEY is not set.">
        {props.children}
      </MapFallback>
    );
  }
  if (!mapId) {
    return (
      <MapFallback reason="VITE_GOOGLE_MAPS_MAP_ID is not set.">
        {props.children}
      </MapFallback>
    );
  }

  return (
    <APIProvider apiKey={apiKey}>
      <GoogleMap mapId={mapId} {...props} />
    </APIProvider>
  );
}

function GoogleMap({
  mapId,
  markers,
  selectedId,
  onMarkerSelect,
  renderMarker,
  defaultCenter = DEFAULT_CENTER,
  defaultZoom = DEFAULT_ZOOM,
  onCenterChange,
  pinComparison,
  interactive = true,
  satellite = false,
  children,
}: MapViewProps & { mapId: string }) {
  const status = useApiLoadingStatus();
  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <MapFallback reason={`Google Maps failed to load (${status}).`}>
        {children}
      </MapFallback>
    );
  }

  return (
    <div className="relative h-full w-full">
      <Map
        className="h-full w-full"
        mapId={mapId}
        defaultCenter={defaultCenter}
        defaultZoom={defaultZoom}
        disableDefaultUI
        mapTypeId={satellite ? "hybrid" : "roadmap"}
        gestureHandling={interactive ? "greedy" : "none"}
        keyboardShortcuts={interactive}
        clickableIcons={false}
      >
        {pinComparison && <PinComparison {...pinComparison} />}
        {markers.map((marker) => {
          const selected = marker.id === selectedId;
          return (
            <AdvancedMarker
              key={marker.id}
              position={{ lat: marker.lat, lng: marker.lng }}
              onClick={() => onMarkerSelect(marker.id)}
              zIndex={selected ? 1 : undefined}
            >
              {renderMarker(marker, selected)}
            </AdvancedMarker>
          );
        })}
      </Map>
      <GoogleMapCamera onCenterChange={onCenterChange}>
        <MapOverlayLayer>{children}</MapOverlayLayer>
      </GoogleMapCamera>
    </div>
  );
}

function PinComparison({
  from,
  to,
}: NonNullable<MapViewProps["pinComparison"]>) {
  const map = useMap();
  const maps = useMapsLibrary("maps");

  const line = useMemo(() => {
    if (!maps) return null;
    return new maps.Polyline({
      clickable: false,
      strokeOpacity: 0,
      icons: [
        {
          icon: {
            path: "M 0,-1 0,1",
            strokeOpacity: 1,
            scale: 2,
            strokeColor: getComputedStyle(document.documentElement)
              .getPropertyValue("--color-text-muted")
              .trim(),
          },
          offset: "0",
          repeat: "8px",
        },
      ],
    });
  }, [maps]);

  useEffect(() => {
    line?.setMap(map);
    return () => line?.setMap(null);
  }, [map, line]);

  useEffect(() => {
    line?.setPath([from, to]);
  }, [line, from, to]);

  return (
    <AdvancedMarker position={from} anchorTop="-14px">
      <div className="pointer-events-none flex flex-col items-center text-body">
        <span className="size-7 rounded-pill border-2 border-body bg-surface/60" />
        <span className="type-caption mt-1 rounded bg-surface px-1.5 shadow-1">
          Before
        </span>
      </div>
    </AdvancedMarker>
  );
}

function GoogleMapCamera({
  children,
  onCenterChange,
}: {
  children?: ReactNode;
  onCenterChange?: (center: { lat: number; lng: number }) => void;
}) {
  const map = useMap();
  const geocodingLibrary = useMapsLibrary("geocoding");
  const pending = useRef<PanToCall | null>(null);

  useEffect(() => {
    if (!map || !pending.current) return;
    moveCamera(map, pending.current);
    pending.current = null;
  }, [map]);

  useEffect(() => {
    if (!map || !onCenterChange) return;
    const listener = map.addListener("center_changed", () => {
      const center = map.getCenter()?.toJSON();
      if (center) onCenterChange(center);
    });
    const center = map.getCenter()?.toJSON();
    if (center) onCenterChange(center);
    return () => listener.remove();
  }, [map, onCenterChange]);

  const camera = useMemo<MapCamera>(
    () => ({
      panTo: (pos, zoom) => {
        if (map) moveCamera(map, { pos, zoom });
        else pending.current = { pos, zoom };
      },
      geocodingStatus: geocodingLibrary ? "ready" : "loading",
      geocodeAddress: async (address) => {
        if (!geocodingLibrary)
          throw new Error("Address lookup is not ready yet.");
        const { results } = await new geocodingLibrary.Geocoder().geocode({
          address,
          componentRestrictions: { country: "US" },
        });
        const location = results[0]?.geometry.location;
        if (!location) throw new Error("No matching address was found.");
        return location.toJSON();
      },
      reverseGeocode: async (position) => {
        if (!geocodingLibrary)
          throw new Error("Address lookup is not ready yet.");
        const { results } = await new geocodingLibrary.Geocoder().geocode({
          location: position,
        });
        const address = results
          .map(
            (result: {
              address_components: {
                long_name: string;
                types: string[];
              }[];
            }) => {
              const number = result.address_components.find((component) =>
                component.types.includes("street_number"),
              )?.long_name;
              const street = result.address_components.find((component) =>
                component.types.includes("route"),
              )?.long_name;
              return number && street ? `${number} ${street}` : (street ?? "");
            },
          )
          .find(Boolean);
        if (!address)
          throw new Error("No nearby street address was found for this spot.");
        return address;
      },
    }),
    [map, geocodingLibrary],
  );
  return (
    <MapCameraContext.Provider value={camera}>
      {children}
    </MapCameraContext.Provider>
  );
}

type GoogleMapInstance = NonNullable<ReturnType<typeof useMap>>;

function moveCamera(map: GoogleMapInstance, { pos, zoom }: PanToCall) {
  map.panTo(pos);
  if (zoom !== undefined) map.setZoom(zoom);
}

const noopCamera: MapCamera = {
  panTo: () => {},
  geocodingStatus: "unavailable",
  geocodeAddress: () =>
    Promise.reject(
      new Error("Address lookup is unavailable because the map is offline."),
    ),
  reverseGeocode: () =>
    Promise.reject(
      new Error("Address lookup is unavailable because the map is offline."),
    ),
};

function MapFallback({
  reason,
  children,
}: {
  reason: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center bg-map-land p-4">
      <output className="type-body-sm block rounded-md border border-line-warning bg-attention px-3 py-2 text-warning">
        <p className="type-body-strong text-warning">
          The map couldn&apos;t load.
        </p>
        <p>Try again later.</p>
        {import.meta.env.DEV && <p className="mt-1">{reason}</p>}
      </output>
      <MapCameraContext.Provider value={noopCamera}>
        <MapOverlayLayer>{children}</MapOverlayLayer>
      </MapCameraContext.Provider>
    </div>
  );
}
