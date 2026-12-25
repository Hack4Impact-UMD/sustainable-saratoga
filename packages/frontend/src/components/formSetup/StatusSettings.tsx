import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { ColorPin } from "@frontend/components/formSetup/formSetupUi.tsx";
import {
  pinPalette,
  statusGlyphs,
} from "@frontend/components/formSetup/formSetup.ts";
import type { StatusSetting } from "@frontend/components/formSetup/formSetup.ts";
import { InlineError } from "@frontend/components/formSetup/FieldSettings.tsx";

const conic =
  "conic-gradient(from 90deg, #f00, #ff0 16.7%, #0f0 33.3%, #0ff 50%, #00f 66.7%, #f0f 83.3%, #f00)";

function PinColorPicker({
  status,
  onChange,
}: {
  status: StatusSetting;
  onChange: (color: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const glyph = status.builtIn ? statusGlyphs[status.builtIn] : undefined;
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger
        aria-label={`Pin color for ${status.label || "new status"}`}
        className={cn(
          "flex h-12 w-[72px] shrink-0 items-center justify-center gap-1 rounded-input bg-surface outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open ? "border-2 border-primary" : "border border-line",
        )}
      >
        <ColorPin color={status.color} glyph={glyph} width={24} />
        {open ? (
          <ChevronUp aria-hidden="true" className="size-[18px] text-heading" />
        ) : (
          <ChevronDown
            aria-hidden="true"
            className="size-[18px] text-heading"
          />
        )}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={12}
          className="isolate z-50"
        >
          <PopoverPrimitive.Popup className="w-[298px] rounded-md border border-divider bg-surface px-3.5 pt-3 pb-3.5 shadow-2 outline-none">
            <PopoverPrimitive.Title className="m-0 text-[14px] leading-5 font-semibold text-heading">
              Pin color
            </PopoverPrimitive.Title>
            <div
              role="radiogroup"
              aria-label="Pin color"
              className="mt-2 grid grid-cols-5 gap-x-3 gap-y-2.5"
            >
              {pinPalette.map((color) => {
                const selected = color === status.color;
                return (
                  <label
                    key={color}
                    style={{ backgroundColor: color }}
                    className={cn(
                      "relative size-11 cursor-pointer rounded-full has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-2",
                      selected
                        ? "border-2 border-primary"
                        : "border-3 border-surface ring-1 ring-line",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${status.id}-pin-color`}
                      value={color}
                      checked={selected}
                      aria-label={color}
                      onChange={() => onChange(color)}
                      onClick={(event) => {
                        if (event.detail > 0) setOpen(false);
                      }}
                      className="sr-only"
                    />
                    {selected && (
                      <span className="absolute -top-[5px] left-[25px] grid size-5 place-items-center rounded-full border-2 border-surface bg-primary text-on-primary">
                        <Check
                          aria-hidden="true"
                          className="size-3"
                          strokeWidth={3}
                        />
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
            <label className="mt-3 grid w-full cursor-pointer grid-cols-[auto_1fr] items-center gap-x-3 border-t border-divider pt-[13px] text-left has-focus-visible:ring-2 has-focus-visible:ring-focus">
              <input
                type="color"
                value={status.color}
                onChange={(event) => onChange(event.target.value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                style={{ backgroundImage: conic }}
                className="row-span-2 size-11 shrink-0 rounded-full border-3 border-surface ring-1 ring-line"
              />
              <span className="self-end text-[15px] leading-[22px] font-medium text-heading">
                Custom color
              </span>
              <span className="self-start text-[14px] leading-5 text-body-muted">
                Pick any color
              </span>
            </label>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function StatusLabelInput({
  status,
  error,
  focus,
  onChange,
}: {
  status: StatusSetting;
  error?: string;
  focus: boolean;
  onChange: (label: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <input
      ref={ref}
      aria-label="Status label"
      aria-invalid={error ? true : undefined}
      value={status.label}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "h-12 min-w-0 flex-1 rounded-input px-[13px] text-[16px] leading-6 text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus",
        error
          ? "border-2 border-error bg-error-tint"
          : "border border-line bg-surface",
      )}
    />
  );
}

/** Pin + label rows for the Status field (CF4.1–CF4.3). */
export function StatusSettings({
  statuses,
  errors,
  showErrors,
  focusId,
  onUpdate,
  onAdd,
  onRemove,
}: {
  statuses: StatusSetting[];
  errors: Record<string, string>;
  showErrors: boolean;
  focusId: string | null;
  onUpdate: (id: string, patch: Partial<StatusSetting>) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex text-[14px] leading-5 font-semibold text-heading">
        <span className="w-[84px]">Pin</span>
        <span>Label</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {statuses.map((status) => {
          const error =
            showErrors || errors[status.id]?.startsWith("Each")
              ? errors[status.id]
              : undefined;
          return (
            <li key={status.id} className="flex flex-col">
              <div className="flex items-center gap-3">
                <PinColorPicker
                  status={status}
                  onChange={(color) => onUpdate(status.id, { color })}
                />
                {status.builtIn ? (
                  <span className="flex h-12 w-[196px] items-center justify-between rounded-input border border-divider bg-pressed px-[13px] text-[16px] leading-6 text-heading">
                    {status.label}
                    <Lock
                      aria-label="Can't be renamed"
                      className="size-[18px] text-icon-primary"
                    />
                  </span>
                ) : (
                  <>
                    <StatusLabelInput
                      status={status}
                      error={error}
                      focus={focusId === status.id}
                      onChange={(label) => onUpdate(status.id, { label })}
                    />
                    <button
                      type="button"
                      aria-label={`Delete ${status.label || "status"}`}
                      onClick={() => onRemove(status.id)}
                      className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <Trash2 aria-hidden="true" className="size-[22px]" />
                    </button>
                  </>
                )}
              </div>
              {error && (
                <span className="pl-[84px]">
                  <InlineError>{error}</InlineError>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onAdd}
        className="flex h-11 w-fit items-center gap-[7.5px] px-1 text-[15px] leading-[22px] font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Plus aria-hidden="true" className="size-[22px]" />
        Add status
      </button>
    </div>
  );
}

/** Pins on the closed Status card (CF2.1). */
export function StatusPinsPreview({ statuses }: { statuses: StatusSetting[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-[14px] gap-y-2 p-0">
      {statuses.map((status) => (
        <li
          key={status.id}
          className="flex h-[22px] items-center gap-1.5 text-[14px] leading-[22px] text-heading"
        >
          <span className="flex w-5 justify-center">
            <ColorPin
              color={status.color}
              glyph={status.builtIn ? statusGlyphs[status.builtIn] : undefined}
              width={15}
            />
          </span>
          {status.label || "Untitled status"}
        </li>
      ))}
    </ul>
  );
}
