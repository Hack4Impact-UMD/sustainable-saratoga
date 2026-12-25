import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Info, Lock, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { useIsDesktop } from "@frontend/lib/useIsDesktop.ts";
import type { AnswerType } from "@frontend/components/formSetup/formSetup.ts";

const iconPaths: Record<AnswerType, ReactNode> = {
  short: (
    <>
      <path d="M3.667 6.417V4.583h14.666v1.834" />
      <path d="M11 4.583v12.834" />
      <path d="M8.25 17.417h5.5" />
    </>
  ),
  paragraph: (
    <path d="M3.667 5.5h14.666M3.667 9.167h14.666M3.667 12.833h14.666M3.667 16.5h9.166" />
  ),
  single: (
    <>
      <circle cx="11" cy="11" r="7.333" />
      <circle cx="11" cy="11" r="3.208" fill="currentColor" stroke="none" />
    </>
  ),
  multiple: (
    <>
      <rect x="2.75" y="2.75" width="7.333" height="7.333" rx="1.375" />
      <path d="M4.4 6.417l1.467 1.466 2.75-2.75" />
      <rect x="11.917" y="11.917" width="7.333" height="7.333" rx="1.375" />
      <path d="M12.833 4.583h6.417M2.75 15.583h6.417" />
    </>
  ),
  yesNo: (
    <>
      <rect x="1.833" y="6.417" width="18.333" height="9.167" rx="4.583" />
      <path d="M11 6.417v9.166" />
    </>
  ),
  member: (
    <>
      <path d="M14.667 19.25v-1.833a3.667 3.667 0 0 0-3.667-3.667H5.5a3.667 3.667 0 0 0-3.667 3.667v1.833" />
      <circle cx="8.25" cy="6.417" r="3.667" />
      <path d="M20.167 19.25v-1.833a3.667 3.667 0 0 0-2.75-3.548M14.667 2.869a3.667 3.667 0 0 1 0 7.104" />
    </>
  ),
  number: (
    <path d="M3.667 8.25h14.666M3.667 13.75h14.666M9.167 2.75 7.333 19.25M14.667 2.75l-1.834 16.5" />
  ),
  date: (
    <>
      <rect x="2.75" y="3.667" width="16.5" height="16.5" rx="1.833" />
      <path d="M14.667 1.833v3.667M7.333 1.833v3.667M2.75 9.167h16.5" />
    </>
  ),
  photo: (
    <>
      <path d="M12.833 3.667H9.167L7.333 5.5H4.583a1.833 1.833 0 0 0-1.833 1.833v9.167a1.833 1.833 0 0 0 1.833 1.833h12.834a1.833 1.833 0 0 0 1.833-1.833V7.333A1.833 1.833 0 0 0 17.417 5.5h-2.75z" />
      <circle cx="11" cy="11.917" r="2.75" />
    </>
  ),
};

/** Answer type glyphs from the design (22px grid). */
export function AnswerTypeIcon({
  type,
  className,
}: {
  type: AnswerType;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.833"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-[22px] shrink-0", className)}
    >
      {iconPaths[type]}
    </svg>
  );
}

/** Status glyph shown on the locked Status type row. */
export function StatusTypeIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.833"
      className={cn("size-[22px] shrink-0", className)}
    >
      <circle cx="4.583" cy="11" r="2.292" />
      <circle cx="11" cy="11" r="2.292" />
      <circle cx="17.417" cy="11" r="2.292" />
    </svg>
  );
}

export function LockedTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 text-[14px] leading-5 font-medium text-body-muted",
        className,
      )}
    >
      <Lock aria-hidden="true" className="size-3.5" />
      Locked
    </span>
  );
}

export function Toggle({
  id,
  checked,
  onChange,
  label,
  disabled = false,
  className,
}: {
  id?: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-[12px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-default",
        checked ? "bg-primary" : "bg-line",
        disabled && checked && "opacity-50",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-[3px] size-[18px] rounded-full bg-surface shadow-[0_1px_2px_rgb(24_40_28/0.24)] transition-[left]",
          checked ? "left-[19px]" : "left-[3px]",
        )}
      />
    </button>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  className,
  iconClassName,
  ...props
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  iconClassName?: string;
} & Omit<React.ComponentProps<"button">, "children">) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-pill text-icon-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus disabled:text-disabled disabled:hover:bg-transparent",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className={cn("size-[22px]", iconClassName)} />
    </button>
  );
}

/** Rounded choice pill used for "Show as", "Search list" and similar. */
export function PillChoice<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex h-9 cursor-pointer items-center gap-1 rounded-[18px] border px-[15px] text-[14px] leading-5 has-focus-visible:ring-2 has-focus-visible:ring-focus",
              selected
                ? "border-primary bg-selected font-bold text-primary-pressed"
                : "border-line bg-surface font-medium text-heading",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {selected && (
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13.333 4 6 11.333 2.667 8" />
              </svg>
            )}
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

/** ⓘ button that toggles the dark guidance tooltip (CF5.2). */
export function GuidanceTip({
  title,
  guidance,
  size = 18,
  variant = "field",
  className,
}: {
  title: string;
  guidance: string;
  size?: 16 | 18;
  variant?: "field" | "section";
  className?: string;
}) {
  const section = variant === "section";
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        aria-label={`About ${title}`}
        className={cn(
          "inline-grid size-7 shrink-0 place-items-center rounded-pill text-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-focus data-popup-open:bg-selected data-popup-open:text-primary-pressed",
          className,
        )}
      >
        <Info
          aria-hidden="true"
          className={size === 16 ? "size-4" : "size-[18px]"}
        />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          side="bottom"
          sideOffset={4}
          collisionPadding={12}
          className="isolate z-50"
        >
          <PopoverPrimitive.Popup
            className={cn(
              "max-w-[calc(100vw-24px)] rounded-input bg-heading p-3 text-on-primary shadow-2 outline-none",
              section ? "w-[300px]" : "w-[294px]",
            )}
          >
            <PopoverPrimitive.Arrow className="data-[side=bottom]:top-[-7px] data-[side=top]:bottom-[-7px] data-[side=top]:rotate-180">
              <svg width="14" height="7" viewBox="0 0 14 7" aria-hidden="true">
                <path d="M0 7 7 0l7 7z" className="fill-heading" />
              </svg>
            </PopoverPrimitive.Arrow>
            <PopoverPrimitive.Title
              className={cn(
                "m-0 font-bold",
                section
                  ? "text-[15px] leading-5"
                  : "text-[16px] leading-[22px]",
              )}
            >
              {title}
            </PopoverPrimitive.Title>
            <PopoverPrimitive.Description
              className={cn(
                "m-0",
                section
                  ? "text-[14px] leading-5"
                  : "text-[15px] leading-[22px]",
              )}
            >
              {guidance}
            </PopoverPrimitive.Description>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function darken(hex: string, amount = 0.28): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 255) * (1 - amount))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/** Map pin in any color. Built-in statuses keep their letter or check. */
export function ColorPin({
  color,
  glyph,
  width,
  label,
}: {
  color: string;
  glyph?: string;
  width: number;
  label?: string;
}) {
  const edge = darken(color);
  return (
    <svg
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      width={width}
      height={(width * 4) / 3}
      viewBox="0 0 24 32"
      className="shrink-0 overflow-visible"
    >
      <path
        d="M12 1C5.9 1 1 5.9 1 12c0 7.8 11 19 11 19s11-11.2 11-19C23 5.9 18.1 1 12 1Z"
        strokeWidth="1.5"
        fill={color}
        stroke={edge}
      />
      <circle cx="12" cy="12" r="7" className="fill-surface" />
      {glyph === "check" ? (
        <path
          d="M8.6 12.2l2.5 2.5 4.4-5"
          fill="none"
          stroke={edge}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : glyph ? (
        <text
          x="12"
          y="15.6"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fontFamily="inherit"
          fill={edge}
        >
          {glyph}
        </text>
      ) : null}
    </svg>
  );
}

interface FsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}

/** Confirmation dialog in this screen's style (CF5.4, CF6.6–CF6.10). */
export function FsDialog({
  open,
  onOpenChange,
  title,
  children,
  actions,
}: FsDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-heading/50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-[358px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-[16px] bg-surface p-5 shadow-2 outline-none transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 lg:max-w-[420px]">
          <div className="flex items-start justify-between gap-2">
            <DialogPrimitive.Title className="m-0 pt-1 font-display text-[20px] leading-7 font-bold text-heading">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="-mt-2 -mr-3 grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X aria-hidden="true" className="size-6" />
            </DialogPrimitive.Close>
          </div>
          {children}
          <div className="flex flex-col gap-3">{actions}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function DialogButton({
  variant,
  onClick,
  children,
}: {
  variant: "primary" | "outline" | "danger";
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-11 w-full rounded-[22px] px-4 text-[16px] leading-6 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
        variant === "primary" &&
          "bg-primary font-bold text-on-primary hover:bg-primary-hover",
        variant === "outline" &&
          "border border-primary bg-surface font-medium text-primary hover:bg-hover",
        variant === "danger" &&
          "border border-error bg-surface font-medium text-error hover:bg-error-tint",
      )}
    >
      {children}
    </button>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 flex gap-2 rounded-input border border-line-info bg-info-tint p-3 text-[15px] leading-[22px] text-heading">
      <Info
        aria-hidden="true"
        className="mt-0.5 size-[18px] shrink-0 text-info"
      />
      <span>{children}</span>
    </p>
  );
}

/**
 * Picker that slides up as a bottom sheet on phones and opens as a centered
 * dialog on desktop (CF2.4, CF3.7).
 */
export function ChoiceSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-heading/50 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed z-50 flex max-h-[calc(100dvh-48px)] flex-col bg-surface outline-none transition duration-200",
            isDesktop
              ? "top-1/2 left-1/2 w-[440px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[16px] pb-2 shadow-2 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
              : "inset-x-0 bottom-0 rounded-t-[20px] pb-[max(16px,env(safe-area-inset-bottom))] shadow-sheet data-ending-style:translate-y-10 data-ending-style:opacity-0 data-starting-style:translate-y-10 data-starting-style:opacity-0",
          )}
        >
          {!isDesktop && (
            <div aria-hidden="true" className="flex h-5 justify-center pt-2">
              <span className="h-1 w-9 rounded-[2px] bg-line" />
            </div>
          )}
          <div
            className={cn(
              "flex items-center justify-between border-b border-divider pr-1 pl-4",
              isDesktop ? "min-h-[61px] pt-2 pb-2" : "min-h-[53px] pb-[9px]",
            )}
          >
            <div className="min-w-0">
              <DialogPrimitive.Title className="m-0 font-display text-[20px] leading-7 font-bold text-heading">
                {title}
              </DialogPrimitive.Title>
              {subtitle && (
                <DialogPrimitive.Description className="m-0 text-[14px] leading-5 text-body-muted">
                  {subtitle}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close"
              className="grid size-11 shrink-0 place-items-center rounded-pill text-heading outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X aria-hidden="true" className="size-6" />
            </DialogPrimitive.Close>
          </div>
          <div className="overflow-y-auto">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const groupLabelClass =
  "m-0 px-4 pt-4 pb-1 text-[13px] leading-[18px] font-bold tracking-[0.78px] text-body-muted uppercase";
