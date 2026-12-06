import { TRPCError } from "@trpc/server";
import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import { invitation, userProfile } from "@repo/common";
import type { Person } from "@repo/common";

const fullName = (first?: string, last?: string) =>
  [first, last].filter(Boolean).join(" ");

/**
 * Pending and expired invites first (newest invite first), then active
 * members by name. Removed members and canceled or accepted invites are left
 * out.
 */
export async function listPeople(
  db: Firestore,
  selfUid: string,
  now: Date = new Date(),
): Promise<Person[]> {
  const [invites, users] = await Promise.all([
    db.collection("invitations").where("status", "==", "pending").get(),
    db.collection("users").get(),
  ]);

  const inviteRows = invites.docs
    .map((snapshot): Person => {
      const invite = invitation.assert(snapshot.data());
      return {
        id: snapshot.id,
        name: fullName(invite.firstName, invite.lastName),
        email: invite.email,
        role: invite.role,
        status: new Date(invite.expiresAt) <= now ? "expired" : "pending",
        invitedAt: invite.createdAt,
        expiresAt: invite.expiresAt,
        isSelf: false,
      };
    })
    .sort((a, b) => (b.invitedAt ?? "").localeCompare(a.invitedAt ?? ""));

  // filtered here rather than with where("status", "!=", "removed"), which
  // would skip older profiles that have no status field
  const memberRows = users.docs
    .map((snapshot) => ({
      uid: snapshot.id,
      profile: userProfile.assert(snapshot.data()),
    }))
    .filter(({ profile }) => profile.status === "active")
    .map(({ uid, profile }): Person => ({
      id: uid,
      name: fullName(profile.firstName, profile.lastName),
      email: profile.email,
      role: profile.role,
      status: "active",
      invitedAt: null,
      expiresAt: null,
      isSelf: uid === selfUid,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return [...inviteRows, ...memberRows];
}

export interface ActiveMember {
  uid: string;
  name: string;
  role: "admin" | "volunteer";
}

/**
 * Returns all active members as lightweight entries for a dropdown picker.
 * Sorted by name.
 */
export async function listActiveMembers(
  db: Firestore,
): Promise<ActiveMember[]> {
  const snapshot = await db.collection("users").get();
  return snapshot.docs
    .map((doc) => ({
      uid: doc.id,
      profile: userProfile.assert(doc.data()),
    }))
    .filter(({ profile }) => profile.status === "active")
    .map(({ uid, profile }) => ({
      uid,
      name: fullName(profile.firstName, profile.lastName),
      role: profile.role,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Locks a member out. The profile is marked removed, never deleted, so their
 * records stay credited to them. The profile is written first: if a later Auth
 * step fails, the member is already refused by `protectedProcedure`, and
 * calling this again finishes the Auth steps.
 */
export async function removeAccess(
  db: Firestore,
  auth: Auth,
  actorUid: string,
  targetUid: string,
  now: Date = new Date(),
): Promise<void> {
  if (targetUid === actorUid) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Admins can't remove their own access.",
    });
  }

  const ref = db.collection("users").doc(targetUid);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such member." });
  }

  if (userProfile.assert(snapshot.data()).status !== "removed") {
    await ref.update({
      status: "removed",
      removedAt: now.toISOString(),
      removedBy: actorUid,
    });
  }

  await auth.updateUser(targetUid, { disabled: true });
  await auth.revokeRefreshTokens(targetUid);
}
