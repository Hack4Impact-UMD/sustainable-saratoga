import { useEffect, useRef, useState } from "react";
import type { MapMarker, TreeStatus } from "@repo/common";
import {
  EMPTY_LOCATION,
  splitAddress,
} from "@frontend/components/records/location/types.ts";
import type { LocationValue } from "@frontend/components/records/location/types.ts";
import { FullScreen } from "@frontend/components/records/location/FullScreen.tsx";
import type {
  AddressSearchSelection,
  AddressSuggestion,
} from "@frontend/components/records/location/AddressSearch.tsx";
import { AddressSearch } from "@frontend/components/records/location/AddressSearch.tsx";
import { PinPlacement } from "@frontend/components/records/location/PinPlacement.tsx";
import type { PinPlacementResult } from "@frontend/components/records/location/PinPlacement.tsx";
import { MapView } from "@frontend/components/map/MapView.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@frontend/components/ui/popover.tsx";
import { fieldGuidance } from "@frontend/components/records/fieldGuidance.ts";
import { StatusPin } from "@frontend/components/status/StatusPin.tsx";
import { notify } from "@frontend/lib/notify.tsx";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@frontend/components/ui/dialog.tsx";
import {
  outlinePill,
  primaryPill,
} from "@frontend/components/records/desktopButtons.ts";
import { Info, MapPin, Move, Search } from "lucide-react";

type LocationStep = "form" | "search" | "pin" | "move-pin" | "map-pin";

interface RecordLocationProps {
  suggestions: AddressSuggestion[];
  backgroundMarkers?: MapMarker[];
  value?: LocationValue;
  onChange?: (value: LocationValue) => void;
  status?: TreeStatus;
  editing?: boolean;
  disabled?: boolean;
  pinError?: boolean;
  /** Trees already saved at the address, when known from the server. */
  treeCount?: number;
}

/** Address field and its search/map-selection flow for the record form. */
export function RecordLocation({
  suggestions,
  backgroundMarkers = [],
  value: controlledValue,
  onChange,
  status = "requested",
  editing = false,
  disabled = false,
  pinError = false,
  treeCount: knownTreeCount,
}: RecordLocationProps) {
  const pinRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();
  const [addressPrompt, setAddressPrompt] = useState<{
    spot: PinPlacementResult;
    now: string;
  } | null>(null);
  useEffect(() => {
    if (pinError) {
      pinRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      pinRef.current?.focus({ preventScroll: true });
    }
  }, [pinError]);
  const [localValue, setLocalValue] = useState(EMPTY_LOCATION);
  const value = controlledValue ?? localValue;
  const change = onChange ?? setLocalValue;
  const [step, setStep] = useState<LocationStep>("form");
  const [selection, setSelection] = useState<AddressSearchSelection | null>(
    null,
  );
  const savedPin = value.pin;
  const { street, locality } = splitAddress(value.address);
  const [city = "Saratoga Springs", state = "NY"] = locality
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const selectedAddress = value.address
    ? {
        address: street,
        city,
        state,
        treeCount:
          knownTreeCount ??
          suggestions.find(
            (item) => item.address.toLowerCase() === street.toLowerCase(),
          )?.treeCount ??
          backgroundMarkers.find(
            (item) => item.address.toLowerCase() === street.toLowerCase(),
          )?.treeCount ??
          0,
        location:
          selection?.kind === "address" ? selection.location : undefined,
      }
    : null;

  function nearbyAddress(spot: PinPlacementResult) {
    if (!spot.nearbyAddress) return;
    const matchedSuggestion = suggestions.find(
      (suggestion) =>
        suggestion.address.toLocaleLowerCase() ===
        spot.nearbyAddress?.toLocaleLowerCase(),
    );
    return `${spot.nearbyAddress}, ${matchedSuggestion?.city ?? "Saratoga Springs"}, ${matchedSuggestion?.state ?? "NY"}`;
  }
  const handlePinSaved = (spot: PinPlacementResult) => {
    const normalize = (text = "") => text.trim().toLocaleLowerCase();
    const now = spot.nearbyAddress;
    if (
      isDesktop &&
      step === "move-pin" &&
      value.address &&
      now &&
      normalize(now) !== normalize(street) &&
      normalize(now) !== normalize(spot.startingNearbyAddress)
    ) {
      setAddressPrompt({ spot, now });
      return;
    }
    change({
      ...value,
      address:
        (editing || step === "move-pin") && value.address
          ? value.address
          : (nearbyAddress(spot) ?? value.address),
      pin: { lat: spot.lat, lng: spot.lng },
    });
    setStep("form");
    notify(
      "success",
      editing || step === "move-pin" ? "Pin moved" : "Pin placed",
    );
  };
  const finishMove = (address: string, spot: PinPlacementResult) => {
    change({ ...value, address, pin: { lat: spot.lat, lng: spot.lng } });
    setAddressPrompt(null);
    setStep("form");
    notify("success", "Pin moved");
  };

  if (step === "search") {
    return (
      <FullScreen
        label="Choose address"
        onBack={() => setStep("form")}
        besideDesktopMenu
      >
        <AddressSearch
          title={editing ? "Edit record" : "New record"}
          suggestions={suggestions}
          initialQuery={street}
          onBack={() => setStep("form")}
          onSelect={(nextSelection) => {
            if (nextSelection.kind === "address") {
              const address = nextSelection.address.includes(",")
                ? nextSelection.address
                : `${nextSelection.address}, ${nextSelection.city}, ${nextSelection.state}`;
              const normalize = (text: string) =>
                text.trim().replace(/\s+/g, " ").toLowerCase();
              if (
                value.pin &&
                normalize(address) === normalize(value.address)
              ) {
                setStep("form");
                return;
              }
              change({ ...value, address, pin: null });
            }
            setSelection(nextSelection);
            setStep("pin");
          }}
        />
      </FullScreen>
    );
  }

  const placing = step === "pin" || step === "move-pin" || step === "map-pin";
  let inlinePlacement = null;
  if (placing) {
    const isMoving = step === "move-pin";
    const isMapPlacement =
      (step === "map-pin" && !selectedAddress) ||
      selection?.kind === "pin" ||
      selection?.kind === "current-location";
    const nearbyAddresses = [
      ...backgroundMarkers.map(({ address, lat, lng }) => ({
        address,
        lat,
        lng,
      })),
      ...suggestions.flatMap((suggestion) =>
        suggestion.location
          ? [{ address: suggestion.address, ...suggestion.location }]
          : [],
      ),
    ];
    const initialCenter =
      isMoving && savedPin
        ? savedPin
        : selection?.kind === "current-location"
          ? { lat: selection.lat, lng: selection.lng }
          : selectedAddress?.location;

    const placement = (
      <PinPlacement
        address={selectedAddress?.address}
        city={city}
        state={state}
        initialCenter={initialCenter}
        initialAccuracyMeters={
          !isMoving && selection?.kind === "current-location"
            ? selection.accuracyMeters
            : null
        }
        mode={isMoving ? "move" : isMapPlacement ? "map" : "place"}
        status={status}
        originalPosition={
          (editing || isDesktop) && isMoving && savedPin ? savedPin : undefined
        }
        nearbyAddresses={nearbyAddresses}
        variant={isDesktop ? (isMoving ? "floating" : "inline") : "screen"}
        markers={backgroundMarkers}
        onBack={() => setStep("form")}
        onUseSpot={handlePinSaved}
      />
    );

    if (!isDesktop) {
      return (
        <FullScreen
          label={isMoving ? "Move pin" : "Place pin"}
          onBack={() => setStep("form")}
        >
          {placement}
        </FullScreen>
      );
    }
    if (isMoving) {
      const was = street;
      const now = addressPrompt?.now ?? "";
      return (
        <FullScreen
          label="Move pin"
          onBack={() => setStep("form")}
          besideDesktopMenu
        >
          {placement}
          <Dialog
            open={addressPrompt !== null}
            onOpenChange={(open) => {
              if (!open) setAddressPrompt(null);
            }}
          >
            <DialogContent
              showCloseButton={false}
              className="max-w-130 gap-0 rounded-lg p-7 sm:max-w-130"
            >
              <DialogTitle className="type-h1 text-heading">
                Update the address too?
              </DialogTitle>
              <DialogDescription className="type-body mt-2 text-body">
                The pin is now closer to a different address.
              </DialogDescription>
              <dl className="mt-6 grid grid-cols-2 border border-line">
                <div className="p-4">
                  <dt className="type-body-sm text-body">Was</dt>
                  <dd className="type-body mt-1 text-body">{was}</dd>
                </div>
                <div className="border-l border-line bg-selected p-4">
                  <dt className="type-body-sm text-primary">Now</dt>
                  <dd className="type-body-strong mt-1 text-heading">{now}</dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    addressPrompt &&
                    finishMove(value.address, addressPrompt.spot)
                  }
                  className={outlinePill}
                >
                  Keep {was}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    addressPrompt &&
                    finishMove(
                      nearbyAddress(addressPrompt.spot) ?? value.address,
                      addressPrompt.spot,
                    )
                  }
                  className={primaryPill}
                >
                  Use {now}
                </button>
              </div>
            </DialogContent>
          </Dialog>
        </FullScreen>
      );
    }
    inlinePlacement = placement;
  }

  const formattedAddress = value.address;
  const treeCount = selectedAddress?.treeCount ?? 0;
  const savedMarker: MapMarker | null = savedPin
    ? {
        id: "record-location-selected-pin",
        lat: savedPin.lat,
        lng: savedPin.lng,
        address: formattedAddress || "Selected spot",
        treeNumber: treeCount + 1,
        treeCount: treeCount + 1,
        recordType: "planting",
        status,
        seasonYear: new Date().getFullYear(),
        issuedBy: "Sustainable Saratoga",
      }
    : null;
  const previewMarkers = [
    ...backgroundMarkers.filter((marker) => marker.id !== savedMarker?.id),
    ...(savedMarker ? [savedMarker] : []),
  ];

  return (
    <section className="flex flex-col gap-4 bg-surface lg:contents">
      <div className="lg:order-1 lg:col-span-2">
        <div className="mb-2 flex items-center gap-2 lg:gap-1">
          <label htmlFor="record-address" className="type-h4 text-heading">
            Address <span className="text-error">*</span>
          </label>
          <Popover>
            <PopoverTrigger
              aria-label="About Address"
              className="inline-flex size-8 items-center justify-center rounded-pill text-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-focus lg:-m-1 lg:size-6 lg:text-icon-secondary"
            >
              <Info aria-hidden="true" className="size-6 lg:size-4" />
            </PopoverTrigger>
            <PopoverContent aria-label="Address">
              {fieldGuidance.address}
            </PopoverContent>
          </Popover>
        </div>
        <div className="relative">
          <Search
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 ${selectedAddress ? "hidden" : "text-icon-primary"}`}
          />
          <input
            id="record-address"
            type="text"
            readOnly
            disabled={disabled}
            value={formattedAddress}
            placeholder="Start typing an address"
            onClick={() => setStep("search")}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setStep("search");
              }
            }}
            className={`type-body h-[52px] w-full cursor-pointer rounded-input border-2 border-line bg-surface pr-4 text-body outline-none placeholder:text-body-muted focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus ${selectedAddress ? "pl-4" : "pl-12"}`}
          />
        </div>
      </div>

      {!editing && selectedAddress && treeCount > 0 && (
        <output className="flex gap-3 rounded-md border border-line-info bg-info-tint p-4 text-info lg:order-2 lg:col-span-3">
          <Info aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="type-body-strong text-info">
              {treeCount} {treeCount === 1 ? "tree" : "trees"} already at this
              address
            </p>
            <p className="type-body mt-2 text-heading">
              This one will be saved as <strong>Tree #{treeCount + 1}</strong>.
              Check it isn’t the same tree.
            </p>
            <span className="type-body mt-2 inline-block text-info underline underline-offset-2">
              View the existing {treeCount === 1 ? "tree" : "trees"}
            </span>
          </div>
        </output>
      )}

      <div
        ref={pinRef}
        tabIndex={-1}
        className="scroll-mt-20 outline-none lg:order-4 lg:col-span-3 lg:scroll-mt-24"
        aria-describedby={pinError ? "record-pin-error" : undefined}
      >
        {isDesktop && !editing && (
          <p className="type-body-strong mb-2 text-heading">
            Exact planting spot <span className="text-error">*</span>
          </p>
        )}
        {inlinePlacement ??
          (savedMarker ? (
            <div
              aria-label="Saved pin map preview"
              className={`relative ${editing ? "h-40 lg:h-60" : "h-[200px] sm:h-[300px] lg:h-[200px]"} w-full overflow-hidden rounded-md border border-line`}
            >
              <MapView
                markers={previewMarkers}
                selectedId={savedMarker.id}
                onMarkerSelect={() => {}}
                renderMarker={(marker, isSelected) =>
                  isSelected ? (
                    <StatusPin status={marker.status} width={36} selected />
                  ) : (
                    <div className="pointer-events-none opacity-60">
                      <StatusPin status={marker.status} width={26} />
                    </div>
                  )
                }
                defaultCenter={{ lat: savedMarker.lat, lng: savedMarker.lng }}
                defaultZoom={17}
                interactive={false}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => setStep("move-pin")}
                className="absolute right-3 bottom-3 inline-flex min-h-touch items-center gap-2 rounded-pill border-2 border-primary bg-surface px-4 text-primary shadow-1"
              >
                <Move aria-hidden="true" className="size-5" />
                Move pin
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setStep("map-pin")}
              aria-label={
                selectedAddress
                  ? "Pin the exact planting spot"
                  : "No pin placed yet"
              }
              className={`flex ${editing ? "h-40 lg:h-52" : "h-[300px] lg:h-[200px]"} w-full flex-col items-center justify-center gap-3 rounded-md border ${pinError ? "border-error bg-error-tint lg:border-2" : "border-line bg-divider"} focus-visible:outline-2 focus-visible:outline-focus`}
            >
              <span className="type-body-strong rounded-input bg-surface px-4 py-2 text-heading shadow-1">
                {selectedAddress ? "Pin the exact planting spot" : "No pin yet"}
              </span>
              <span className="type-btn-secondary inline-flex min-h-touch items-center gap-2 rounded-pill border border-primary bg-surface px-5 shadow-1">
                <MapPin aria-hidden="true" className="size-6" />
                Place pin on map
              </span>
            </button>
          ))}
        {pinError && !inlinePlacement && (
          <p
            id="record-pin-error"
            role="alert"
            className="type-body-sm mt-3 text-error"
          >
            Place the pin on the exact planting spot
          </p>
        )}
      </div>
    </section>
  );
}
