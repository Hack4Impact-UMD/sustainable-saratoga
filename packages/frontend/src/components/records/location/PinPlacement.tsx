import { useCallback, useEffect, useRef, useState } from "react";
import type { MapMarker, TreeStatus } from "@repo/common";
import {
  Check,
  ChevronLeft,
  LocateFixed,
  LoaderCircle,
  MapPin,
} from "lucide-react";
import { cn } from "cn";
import { MapView } from "@frontend/components/map/MapView.tsx";
import {
  outlinePill,
  primaryPill,
} from "@frontend/components/records/desktopButtons.ts";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";
import { useMapCamera } from "@frontend/components/map/useMapCamera.ts";
import type { LatLng } from "@frontend/components/map/useMapCamera.ts";
import { useCurrentPosition } from "@frontend/lib/useCurrentPosition.ts";

const SARATOGA_CENTER = { lat: 43.0831, lng: -73.7846 };
const ZOOM_ON_PIN = 18;
const METERS_TO_FEET = 3.28084;
const EARTH_RADIUS_METERS = 6_371_000;

export interface PinPlacementResult extends LatLng {
  accuracyMeters: number | null;
  nearbyAddress?: string;
  /** Nearest address to where the pin started, when it was looked up. */
  startingNearbyAddress?: string;
}

type SaveState =
  | { status: "idle" }
  | { status: "saving"; spot: PinPlacementResult }
  | { status: "saved"; spot: PinPlacementResult };

interface PinPlacementProps {
  address?: string;
  city?: string;
  state?: string;
  status?: TreeStatus;
  mode?: "place" | "move" | "map";
  nearbyAddresses?: NearbyAddress[];
  initialCenter?: LatLng;
  originalPosition?: LatLng;
  initialAccuracyMeters?: number | null;
  /**
   * screen: phone, full screen. inline: desktop, a map inside the form.
   * floating: desktop Move pin, a card over a full map.
   */
  variant?: "screen" | "inline" | "floating";
  /** Other trees shown faded on the floating map. */
  markers?: MapMarker[];
  onBack: () => void;
  onUseSpot: (spot: PinPlacementResult) => void;
}

interface NearbyAddress extends LatLng {
  address: string;
}

/** Full-screen map with a fixed center pin for choosing the planting spot. */
export function PinPlacement({
  address,
  city,
  state,
  status = "requested",
  mode = "place",
  nearbyAddresses = [],
  initialCenter,
  originalPosition,
  initialAccuracyMeters = null,
  variant = "screen",
  markers = [],
  onBack,
  onUseSpot,
}: PinPlacementProps) {
  const mapInitialCenter = initialCenter ?? SARATOGA_CENTER;
  const [center, setCenter] = useState(mapInitialCenter);
  const [geocodeError, setGeocodeError] = useState("");
  const [nearbyAddress, setNearbyAddress] = useState(address ?? "");
  const [nearbyAddressError, setNearbyAddressError] = useState("");
  const startingNearbyAddress = useRef<string | null>(null);
  const resolveNearbyAddress = useCallback((resolved: string) => {
    startingNearbyAddress.current ??= resolved;
    setNearbyAddress(resolved);
  }, []);
  const [satellite, setSatellite] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });
  const {
    locate,
    status: locationStatus,
    position,
    accuracyMeters: locatedAccuracy,
  } = useCurrentPosition();
  const accuracyMeters = locatedAccuracy ?? initialAccuracyMeters;
  const isLocating = locationStatus === "requesting";
  const locationError =
    locationStatus === "denied"
      ? "Location access was denied. Enable it in your browser settings to find your position."
      : locationStatus === "error"
        ? "Your location could not be found. Please try again."
        : "";

  const updateCenter = useCallback((nextCenter: LatLng) => {
    setCenter((current) =>
      current.lat === nextCenter.lat && current.lng === nextCenter.lng
        ? current
        : nextCenter,
    );
  }, []);

  const feetAccuracy =
    accuracyMeters === null
      ? null
      : Math.round(accuracyMeters * METERS_TO_FEET);
  const accuracy =
    feetAccuracy === null
      ? null
      : feetAccuracy <= 16
        ? { label: "Good", tone: "good" as const }
        : feetAccuracy <= 33
          ? { label: "Fair", tone: "fair" as const }
          : { label: "Poor", tone: "poor" as const };
  const addressLabel =
    mode === "move" || mode === "map"
      ? nearbyAddress
        ? `Near to ${nearbyAddress}`
        : "Finding nearby address..."
      : (address ?? "Selected spot");
  const cityLine = [city, state].filter(Boolean).join(", ");

  const lookups = (
    <>
      <RecenterOnPosition status={locationStatus} position={position} />
      <MapAddressLookup
        address={initialCenter || mode !== "place" ? undefined : address}
        onResolved={updateCenter}
        onError={setGeocodeError}
      />
      <NearbyAddressLookup
        enabled={mode !== "place"}
        center={center}
        candidates={nearbyAddresses}
        fallbackAddress={address}
        onResolved={resolveNearbyAddress}
        onError={setNearbyAddressError}
      />
    </>
  );
  const spot = (): PinPlacementResult => ({
    ...center,
    accuracyMeters,
    ...(mode !== "place" && nearbyAddress ? { nearbyAddress } : {}),
    ...(startingNearbyAddress.current
      ? { startingNearbyAddress: startingNearbyAddress.current }
      : {}),
  });
  const errors = [locationError, geocodeError, nearbyAddressError]
    .filter(Boolean)
    .map((message) => (
      <p key={message} role="alert" className="type-body-sm text-error">
        {message}
      </p>
    ));

  useEffect(() => {
    if (saveState.status === "idle") return;

    const timer = window.setTimeout(() => {
      if (saveState.status === "saving") {
        setSaveState({ ...saveState, status: "saved" });
      } else {
        onUseSpot(saveState.spot);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [onUseSpot, saveState]);

  if (variant === "inline") {
    return (
      <div className="flex flex-col gap-3">
        <div className="relative h-[200px] overflow-hidden rounded-md border border-line">
          <MapView
            markers={[]}
            onMarkerSelect={() => {}}
            renderMarker={() => null}
            defaultCenter={mapInitialCenter}
            defaultZoom={ZOOM_ON_PIN}
            onCenterChange={updateCenter}
          >
            {lookups}
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
              <StatusPin status={status} width={36} selected />
            </div>
          </MapView>
        </div>
        {errors}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="type-body-sm text-body-muted">
            {saveState.status === "idle"
              ? "Drag the map until the pin sits on the planting spot."
              : "Pin placed at the planting spot."}
          </p>
          <div className="flex gap-3">
            {saveState.status !== "saved" && (
              <button
                type="button"
                disabled={saveState.status !== "idle"}
                onClick={onBack}
                className={outlinePill}
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={saveState.status !== "idle"}
              onClick={() => setSaveState({ status: "saving", spot: spot() })}
              className={cn(
                primaryPill,
                saveState.status !== "idle" && "bg-primary-pressed",
              )}
            >
              {saveState.status === "idle" ? (
                "Use this spot"
              ) : saveState.status === "saving" ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-5 animate-spin"
                  />
                  Saving…
                </>
              ) : (
                <>
                  <Check aria-hidden="true" className="size-5" />
                  Saved
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "floating") {
    const movedFeet = originalPosition
      ? Math.round(
          distanceBetween(originalPosition, center) *
            EARTH_RADIUS_METERS *
            METERS_TO_FEET,
        )
      : null;
    return (
      <div className="relative h-full min-h-0 flex-1">
        <MapView
          markers={markers}
          onMarkerSelect={() => {}}
          renderMarker={(marker) => (
            <div className="pointer-events-none opacity-60">
              <StatusPin status={marker.status} width={26} />
            </div>
          )}
          defaultCenter={mapInitialCenter}
          defaultZoom={ZOOM_ON_PIN}
          onCenterChange={updateCenter}
          satellite={satellite}
          pinComparison={
            originalPosition
              ? { from: originalPosition, to: center }
              : undefined
          }
        >
          {lookups}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-6 right-0 left-106 flex justify-center px-6">
              <p className="type-body-strong rounded-pill bg-heading px-5 py-2.5 text-on-primary shadow-2">
                Drag the map — the pin stays in the middle
              </p>
            </div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
              <StatusPin status={status} width={44} selected />
            </div>
            <section
              aria-labelledby="move-pin-title"
              className="pointer-events-auto absolute top-6 left-6 flex w-100 flex-col gap-4 rounded-lg bg-surface p-5 shadow-2"
            >
              <div>
                <h2 id="move-pin-title" className="type-h1 text-heading">
                  Move pin
                </h2>
                <p className="type-body-sm mt-2 text-body">
                  Drag the map until the pin sits on the tree.
                </p>
              </div>
              <div className="flex gap-3 rounded-md bg-pressed p-4">
                <MapPin
                  aria-hidden="true"
                  className="mt-1 size-6 shrink-0 text-primary"
                />
                <div className="min-w-0">
                  <p className="type-body-sm text-body">New spot</p>
                  <p className="type-body-strong text-heading">
                    {nearbyAddress
                      ? `Near ${nearbyAddress}`
                      : "Finding nearby address..."}
                  </p>
                  {movedFeet !== null && (
                    <p className="type-body-sm text-body">
                      {movedFeet < 1
                        ? "Same spot as before"
                        : `Moved about ${movedFeet} ft from before`}
                    </p>
                  )}
                </div>
              </div>
              {errors}
              <div className="flex items-center gap-3">
                {originalPosition && (
                  <ResetPin
                    to={originalPosition}
                    disabled={movedFeet !== null && movedFeet < 1}
                  />
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className={cn(outlinePill, "ml-auto")}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onUseSpot(spot())}
                  className={primaryPill}
                >
                  Save location
                </button>
              </div>
            </section>
            <button
              type="button"
              aria-pressed={satellite}
              onClick={() => setSatellite((on) => !on)}
              className="type-btn-secondary pointer-events-auto absolute bottom-6 left-6 h-11 rounded-pill bg-surface px-5 text-primary shadow-1 hover:bg-hover"
            >
              Satellite view
            </button>
            <button
              type="button"
              aria-label="Center map on my location"
              aria-busy={isLocating}
              disabled={isLocating}
              onClick={locate}
              className="pointer-events-auto absolute right-6 bottom-6 grid size-14 place-items-center rounded-pill bg-surface text-primary shadow-1 hover:bg-hover disabled:opacity-60"
            >
              <LocateFixed aria-hidden="true" className="size-6" />
            </button>
          </div>
        </MapView>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)]">
      <header className="relative z-10 flex h-13 shrink-0 items-center justify-center border-b border-divider bg-surface px-4">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 grid size-11 place-items-center text-icon-primary"
        >
          <ChevronLeft aria-hidden="true" className="size-6" />
        </button>
        <h1 className="type-h2 font-display text-heading">
          {mode === "move" ? "Move pin" : "Place pin"}
        </h1>
      </header>

      <main className="relative min-h-0 flex-1">
        <MapView
          markers={[]}
          onMarkerSelect={() => {}}
          renderMarker={() => null}
          defaultCenter={mapInitialCenter}
          defaultZoom={ZOOM_ON_PIN}
          onCenterChange={updateCenter}
          pinComparison={
            originalPosition
              ? { from: originalPosition, to: center }
              : undefined
          }
        >
          {lookups}
          <div className="pointer-events-none absolute inset-0 flex flex-col">
            <p className="type-body-sm mx-auto mt-4 max-w-[calc(100%-32px)] rounded-pill bg-heading px-4 py-2 text-on-primary shadow-2">
              {mode === "place"
                ? "Drag the map to the exact planting spot"
                : "Drag the map — the pin stays in the middle"}
            </p>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
              <StatusPin status={status} width={44} selected />
            </div>
            <div className="flex-1" />
            <button
              type="button"
              aria-label="Center map on my location"
              aria-busy={isLocating}
              disabled={isLocating}
              onClick={locate}
              className="pointer-events-auto mr-4 mb-3 grid size-11 shrink-0 place-items-center self-end rounded-pill bg-surface text-primary shadow-1 hover:bg-hover disabled:opacity-60"
            >
              <LocateFixed aria-hidden="true" className="size-5" />
            </button>
            <section
              aria-label="Selected location"
              className="pointer-events-auto rounded-t-lg bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-sheet sm:mx-auto sm:w-full sm:max-w-[520px]"
            >
              <p className="type-caption text-body-muted">Pin is at</p>
              <p className="type-body-strong mt-1 text-heading">
                {addressLabel}
              </p>
              {cityLine && (
                <p className="type-body-sm mt-1 text-body-muted">{cityLine}</p>
              )}

              <div className="mt-4 border-t border-divider pt-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="type-caption text-body-muted">Coordinates</p>
                    <p className="type-body-sm font-semibold text-heading">
                      {center.lat.toFixed(6)}, {center.lng.toFixed(6)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="type-caption text-body-muted">GPS accuracy</p>
                    {accuracy && feetAccuracy !== null ? (
                      <span
                        className={`type-control mt-0.5 inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 ${accuracyToneClass(accuracy.tone)}`}
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-pill bg-current"
                        />
                        {feetAccuracy} ft · {accuracy.label}
                      </span>
                    ) : (
                      <p className="type-caption text-body-muted">
                        Not available
                      </p>
                    )}
                  </div>
                </div>

                {accuracy?.tone === "poor" && (
                  <p className="type-body-sm mt-2 text-error">
                    GPS accuracy is low. Move to a clearer area or adjust the
                    pin manually.
                  </p>
                )}
                {locationError && (
                  <p role="alert" className="type-body-sm mt-2 text-error">
                    {locationError}
                  </p>
                )}
                {geocodeError && (
                  <p role="alert" className="type-body-sm mt-2 text-error">
                    {geocodeError}
                  </p>
                )}
                {nearbyAddressError && (
                  <p role="alert" className="type-body-sm mt-2 text-error">
                    {nearbyAddressError}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={saveState.status !== "idle"}
                onClick={() => {
                  setSaveState({
                    status: "saving",
                    spot: {
                      ...center,
                      accuracyMeters,
                      ...(mode !== "place" && nearbyAddress
                        ? { nearbyAddress }
                        : {}),
                    },
                  });
                }}
                className={`type-btn-primary mt-3 inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-pill px-5 ${saveState.status === "saving" ? "cursor-wait bg-divider text-body-muted" : saveState.status === "saved" ? "bg-primary-pressed text-on-primary" : "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed"}`}
              >
                {saveState.status === "idle" ? (
                  "Use this spot"
                ) : saveState.status === "saving" ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-5 animate-spin"
                    />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check aria-hidden="true" className="size-5" />
                    Saved
                  </>
                )}
              </button>
            </section>
          </div>
        </MapView>
      </main>
    </div>
  );
}

function ResetPin({ to, disabled }: { to: LatLng; disabled: boolean }) {
  const { panTo } = useMapCamera();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => panTo(to, ZOOM_ON_PIN)}
      className="type-btn-secondary h-12 px-1 text-primary underline-offset-2 hover:underline disabled:text-disabled disabled:no-underline"
    >
      Reset
    </button>
  );
}

function RecenterOnPosition({
  status,
  position,
}: {
  status: string;
  position: LatLng | null;
}) {
  const { panTo } = useMapCamera();
  useEffect(() => {
    if (status === "success" && position) panTo(position, ZOOM_ON_PIN);
  }, [panTo, position, status]);
  return null;
}

function MapAddressLookup({
  address,
  onResolved,
  onError,
}: {
  address?: string;
  onResolved: (center: LatLng) => void;
  onError: (message: string) => void;
}) {
  const { geocodingStatus, geocodeAddress, panTo } = useMapCamera();

  useEffect(() => {
    if (!address) return;
    if (geocodingStatus === "loading") return;
    if (geocodingStatus === "unavailable") {
      onError("Address lookup is unavailable. Drag the map to choose a spot.");
      return;
    }

    let active = true;
    onError("");
    void (async () => {
      try {
        const location = await geocodeAddress(
          `${address}, Saratoga Springs, NY`,
        );
        if (!active) return;
        onResolved(location);
        panTo(location, ZOOM_ON_PIN);
      } catch (error) {
        if (active) {
          const reason =
            error instanceof Error
              ? error.message
              : "The address lookup failed.";
          onError(`${reason} Drag the map to choose the spot.`);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [address, geocodeAddress, geocodingStatus, onError, onResolved, panTo]);

  return null;
}

function NearbyAddressLookup({
  enabled,
  center,
  candidates,
  fallbackAddress,
  onResolved,
  onError,
}: {
  enabled: boolean;
  center: LatLng;
  candidates: NearbyAddress[];
  fallbackAddress?: string;
  onResolved: (address: string) => void;
  onError: (message: string) => void;
}) {
  const { geocodingStatus, reverseGeocode } = useMapCamera();

  useEffect(() => {
    if (!enabled || geocodingStatus === "loading") return;

    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          if (geocodingStatus === "unavailable") {
            throw new Error("Address lookup is unavailable.");
          }
          const address = await reverseGeocode(center);
          if (!active) return;
          onResolved(address);
          onError("");
        } catch (error) {
          if (!active) return;
          const nearest = findNearestAddress(center, candidates);
          if (nearest) onResolved(nearest);
          else if (fallbackAddress) onResolved(fallbackAddress);
          const reason =
            error instanceof Error ? error.message : "Address lookup failed.";
          onError(
            `${reason} ${nearest || fallbackAddress ? "Showing the nearest known address." : "The nearby address could not be determined."}`,
          );
        }
      })();
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    center,
    candidates,
    enabled,
    fallbackAddress,
    geocodingStatus,
    onError,
    onResolved,
    reverseGeocode,
  ]);

  return null;
}

function findNearestAddress(
  center: LatLng,
  candidates: NearbyAddress[],
): string | undefined {
  let nearest: NearbyAddress | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const distance = distanceBetween(center, candidate);
    if (distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }

  return nearest?.address;
}

function distanceBetween(first: LatLng, second: LatLng): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.lat - first.lat);
  const longitudeDelta = radians(second.lng - first.lng);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.lat)) *
      Math.cos(radians(second.lat)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function accuracyToneClass(tone: "good" | "fair" | "poor"): string {
  if (tone === "good") return "bg-selected text-primary";
  if (tone === "fair") return "bg-attention text-warning";
  return "bg-error-tint text-error";
}
