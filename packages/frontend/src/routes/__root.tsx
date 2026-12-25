import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  createRootRouteWithContext,
  Outlet,
  useLocation,
  useRouter,
} from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { SyncStatus } from "@frontend/components/SyncStatus.tsx";
import { DesktopNav } from "@frontend/components/layout/DesktopNav.tsx";
import { MenuDrawer } from "@frontend/components/layout/MenuDrawer.tsx";
import { signOutAndClear } from "@frontend/lib/sessionCleanup.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";
import type { AuthState } from "@frontend/lib/useAuth.ts";

interface RouterContext {
  auth: AuthState;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  const { isAuthed } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuExpanded, setDesktopMenuExpanded] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const { pathname } = useLocation();
  // People and record pages have their own back button where the menu button would sit.
  const showMenu =
    isAuthed &&
    pathname !== "/people" &&
    pathname !== "/record-form" &&
    !pathname.startsWith("/records/");
  const showDesktopNav = isAuthed && pathname === "/";

  const signOut = useMutation({
    mutationFn: () => signOutAndClear(queryClient),
    onSuccess: async () => {
      await router.invalidate();
    },
  });

  return (
    <>
      {showMenu && (
        <>
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className={`fixed top-4 left-4 z-40 grid size-11 place-items-center rounded-full border border-line-subtle! bg-surface! text-icon-primary shadow-1 hover:bg-surface! aria-expanded:bg-surface! ${showDesktopNav ? "lg:hidden" : ""}`}
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <MenuDrawer
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            onSignOut={() => {
              setMenuOpen(false);
              signOut.mutate();
            }}
            signOutPending={signOut.isPending}
          />
        </>
      )}

      {showDesktopNav && (
        <DesktopNav
          expanded={desktopMenuExpanded}
          onExpandedChange={setDesktopMenuExpanded}
          onSignOut={() => {
            setDesktopMenuExpanded(false);
            signOut.mutate();
          }}
          signOutPending={signOut.isPending}
        />
      )}

      <SyncStatus
        className={
          showDesktopNav
            ? "lg:fixed lg:top-20 lg:left-1/2 lg:z-50 lg:mb-0 lg:w-[min(36rem,calc(100%-7rem))] lg:-translate-x-1/2"
            : ""
        }
      />
      <Outlet />
    </>
  );
}
