import { useQuery } from "@tanstack/react-query";
import { trpc } from "@frontend/lib/trpc.ts";
import { useAuth } from "@frontend/lib/useAuth.ts";

/** Signed-in member's name, initials and role label for the menus. */
export function useMenuProfile() {
  const { user } = useAuth();
  const { data, isError } = useQuery(trpc.users.me.queryOptions());
  const profile = data?.session.uid === user?.uid ? data?.profile : null;
  const fullName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : user?.displayName || user?.email?.split("@")[0] || "Account";
  const initials = fullName
    .split(/\s+/)
    .map((part) => part[0])
    .filter((initial): initial is string => initial !== undefined)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const roleLabel = isError
    ? "Profile unavailable"
    : profile?.role === "admin"
      ? "Admin"
      : profile?.role === "volunteer"
        ? "Volunteer"
        : null;
  return { profile, fullName, initials, roleLabel };
}
