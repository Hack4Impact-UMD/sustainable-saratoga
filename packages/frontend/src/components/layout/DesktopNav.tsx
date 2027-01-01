import { Link, useLocation } from "@tanstack/react-router";
import {
  Bookmark,
  LogOut,
  Map,
  Menu,
  Plus,
  Settings,
  Settings2,
  Trash2,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { RecordsNavGroup } from "@frontend/components/layout/RecordsNavGroup.tsx";
import { useMenuProfile } from "@frontend/lib/useMenuProfile.ts";

interface DesktopNavProps {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onSignOut: () => void;
  signOutPending: boolean;
}

/** Top bar and side menu for the records screen on laptop-sized screens. */
export function DesktopNav({
  expanded,
  onExpandedChange,
  onSignOut,
  signOutPending,
}: DesktopNavProps) {
  const { profile, fullName, initials, roleLabel } = useMenuProfile();
  const { pathname, search } = useLocation();
  const collapse = () => onExpandedChange(false);
  const savedView =
    pathname === "/" &&
    typeof search === "object" &&
    search !== null &&
    "view" in search &&
    search.view === "saved";
  const recordsActive = pathname === "/" && !savedView;

  useEffect(() => {
    if (!expanded) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onExpandedChange(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [expanded, onExpandedChange]);

  return (
    <div className="hidden lg:block">
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-3 border-b border-divider bg-surface px-4">
        <button
          type="button"
          aria-label={expanded ? "Collapse menu" : "Expand menu"}
          aria-expanded={expanded}
          aria-controls="desktop-menu"
          onClick={() => onExpandedChange(!expanded)}
          className="grid size-11 place-items-center rounded-pill text-heading hover:bg-hover"
        >
          <Menu aria-hidden="true" className="size-6" />
        </button>
        <p className="type-h2 text-heading">Sustainable Saratoga</p>
      </header>

      <nav
        id="desktop-menu"
        aria-label="Main menu"
        className={cn(
          "fixed top-16 bottom-0 left-0 z-40 flex flex-col overflow-y-auto border-r border-divider bg-surface",
          expanded ? "w-65 shadow-2" : "w-18",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-5",
            expanded && "mx-3 border-b border-divider px-1",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "type-body-strong grid size-10 shrink-0 place-items-center rounded-full text-on-primary",
              profile?.role === "admin" ? "bg-primary" : "bg-secondary",
            )}
          >
            {initials}
          </span>
          <div className={expanded ? "min-w-0" : "sr-only"}>
            <p className="type-h2 truncate text-heading">{fullName}</p>
            {roleLabel && (
              <p className="type-badge text-primary">{roleLabel}</p>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1 px-3 pt-1">
          <NavLink
            to="/records/new"
            icon={Plus}
            expanded={expanded}
            onClick={collapse}
          >
            New record
          </NavLink>
          {expanded ? (
            <RecordsNavGroup
              isAdmin={profile?.role === "admin"}
              onNavigate={collapse}
              showDeleted={false}
            />
          ) : (
            <>
              <NavLink
                to="/"
                icon={Map}
                expanded={expanded}
                active={recordsActive}
                onClick={collapse}
              >
                Records
              </NavLink>
              <SavedRailLink active={savedView} onClick={collapse} />
            </>
          )}

          {profile?.role === "admin" && (
            <section
              aria-labelledby="desktop-administration-heading"
              className="flex flex-col gap-1"
            >
              <h2
                id="desktop-administration-heading"
                className={
                  expanded
                    ? "px-3 pt-4 pb-1 text-[13px] leading-4.5 font-bold tracking-[0.04875rem] text-body-muted"
                    : "sr-only"
                }
              >
                ADMINISTRATION
              </h2>
              {!expanded && (
                <hr aria-hidden="true" className="my-2 border-divider" />
              )}
              <NavLink
                to="/people"
                icon={Users}
                expanded={expanded}
                onClick={collapse}
              >
                People &amp; invitations
              </NavLink>
              <NavLink
                to="/records/recently-deleted"
                icon={Trash2}
                expanded={expanded}
                onClick={collapse}
              >
                Recently deleted
              </NavLink>
              <NavButton icon={Settings2} expanded={expanded} disabled>
                Fields &amp; sections
              </NavButton>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-1 border-t border-divider p-3">
          <NavButton icon={Settings} expanded={expanded} disabled>
            Account settings
          </NavButton>
          <NavButton
            icon={LogOut}
            expanded={expanded}
            onClick={onSignOut}
            disabled={signOutPending}
          >
            Sign out
          </NavButton>
        </div>
      </nav>
    </div>
  );
}

const itemClass =
  "type-btn-secondary flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-body";

function ItemContent({
  icon: Icon,
  expanded,
  children,
}: {
  icon: LucideIcon;
  expanded: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <Icon aria-hidden="true" className="size-5.5 shrink-0" />
      <span className={expanded ? "truncate" : "sr-only"}>{children}</span>
    </>
  );
}

function SavedRailLink({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      to="/"
      search={{ view: "saved" }}
      onClick={onClick}
      aria-label="Saved"
      title="Saved"
      aria-current={active ? "page" : undefined}
      className={cn(
        itemClass,
        "group relative hover:bg-hover",
        active && "bg-selected font-bold text-primary",
      )}
    >
      <Bookmark aria-hidden="true" className="size-5.5 shrink-0" />
      <span className="sr-only">Saved</span>
      <span className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 rounded-md bg-heading px-2 py-1 type-caption whitespace-nowrap text-on-primary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
        Saved
      </span>
    </Link>
  );
}

function NavLink({
  to,
  icon,
  expanded,
  active,
  onClick,
  children,
}: {
  to: "/" | "/records/new" | "/people" | "/records/recently-deleted";
  icon: LucideIcon;
  expanded: boolean;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      activeOptions={{ exact: true, includeSearch: false }}
      className={cn(
        itemClass,
        "hover:bg-hover",
        active === undefined
          ? "data-[status=active]:bg-selected data-[status=active]:font-bold data-[status=active]:text-primary"
          : active && "bg-selected font-bold text-primary",
      )}
    >
      <ItemContent icon={icon} expanded={expanded}>
        {children}
      </ItemContent>
    </Link>
  );
}

function NavButton({
  icon,
  expanded,
  onClick,
  disabled,
  children,
}: {
  icon: LucideIcon;
  expanded: boolean;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        itemClass,
        "enabled:hover:bg-hover disabled:cursor-not-allowed disabled:text-disabled",
      )}
    >
      <ItemContent icon={icon} expanded={expanded}>
        {children}
      </ItemContent>
    </button>
  );
}
