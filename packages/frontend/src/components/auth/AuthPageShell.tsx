import type { ReactNode } from "react";
import { cn } from "cn";
import icon from "@frontend/assets/Leaf logo.svg";

export interface AuthPageShellProps {
  children: ReactNode;
  /** Optional content below the main column (e.g. “Need access?”). */
  footer?: ReactNode;
  /** Center-align the column (forgot / reset / result screens). */
  textCenter?: boolean;
  /**
   * On phone, stretch the column so a footer can sit at the bottom with
   * `mt-auto`. Dropped at `lg` where the canvas centers the card.
   */
  stretchPhone?: boolean;
  /**
   * No margin under the logo (signup / result headers stacked logo + title
   * with no gap). Default keeps the pre-shell `gap-4` / `mb-4` logo spacing.
   */
  logoFlush?: boolean;
  showLogo?: boolean;
  className?: string;
  contentClassName?: string;
}

/**
 * Shared guest-auth page frame: phone column stays `max-w-md` with existing
 * top padding; at `lg` the same ~440 card is vertically centered on `bg-page`.
 */
export function AuthPageShell({
  children,
  footer,
  textCenter = false,
  stretchPhone = false,
  logoFlush = false,
  showLogo = true,
  className,
  contentClassName,
}: AuthPageShellProps) {
  return (
    <main
      className={cn(
        "flex min-h-screen justify-center bg-page px-4 pt-24 pb-12",
        "lg:items-center lg:py-12",
        className,
      )}
    >
      <section
        className={cn(
          "flex w-full max-w-md flex-col",
          stretchPhone && "min-h-[calc(100vh-9rem)] lg:min-h-0",
          textCenter && "text-center",
          contentClassName,
        )}
      >
        {showLogo ? (
          <img
            src={icon}
            alt="Sustainable Saratoga"
            className={cn(
              "h-auto w-24",
              textCenter && "mx-auto mb-4",
              !textCenter && logoFlush && "self-center",
              !textCenter && !logoFlush && "mb-4 self-center",
            )}
          />
        ) : null}
        {children}
        {footer}
      </section>
    </main>
  );
}
