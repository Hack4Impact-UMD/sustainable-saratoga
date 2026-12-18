import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import type { UserProfile } from "@repo/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCaller } from "@backend/routers/index.ts";
import * as healthChecks from "@backend/services/healthChecks.ts";
import * as records from "@backend/services/records.ts";
import { getUserProfile } from "@backend/services/users.ts";
import type { Context } from "@backend/trpc/context.ts";

vi.mock("@backend/services/records.ts");
vi.mock("@backend/services/healthChecks.ts");
vi.mock("@backend/services/users.ts", () => ({
  getUserProfile: vi.fn<typeof getUserProfile>(),
}));

const db = {} as Firestore;
const auth = {} as Auth;
const member = {
  firstName: "Pat",
  lastName: "Planter",
  email: "pat@example.com",
  role: "admin",
  status: "active",
} as const;
const id = "7A21-6495";
const address = {
  address: "62 Phila St",
  city: "Saratoga Springs",
  state: "NY",
};
const input = {
  ...address,
  lat: 43.079,
  lng: -73.784,
  status: "requested",
} as const;

const caller = (session: Context["session"]) =>
  createCaller({ session, db, auth }).records;
const signedIn = caller({
  uid: "member",
  email: member.email,
  emailVerified: true,
});

const check = {
  id: "0b6d7a0e-7c2f-4f39-9a51-2f0d3c8e5b14",
  recordId: id,
  date: "2026-09-14",
  checkedByUid: "member",
  pruning: ["Trim tree"],
};

const calls = [
  ["get", (api: typeof signedIn) => api.get({ id }), records.getTreeRecord],
  [
    "create",
    (api: typeof signedIn) => api.create(input),
    records.createTreeRecord,
  ],
  [
    "update",
    (api: typeof signedIn) =>
      api.update({ id, changes: { species: "Red maple" } }),
    records.updateTreeRecord,
  ],
  [
    "healthChecks",
    (api: typeof signedIn) => api.healthChecks({ recordId: id }),
    healthChecks.listHealthChecks,
  ],
  [
    "addHealthCheck",
    (api: typeof signedIn) => api.addHealthCheck(check),
    healthChecks.addHealthCheck,
  ],
  [
    "countAtAddress",
    (api: typeof signedIn) => api.countAtAddress(address),
    records.countTreesAtAddress,
  ],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getUserProfile).mockResolvedValue(member);
});

describe.each(calls)("records.%s access", (_name, call, service) => {
  it("rejects a signed-out caller", async () => {
    await expect(call(caller(null))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a removed member or an account with no profile", async () => {
    vi.mocked(getUserProfile).mockResolvedValueOnce({
      ...member,
      status: "removed",
    });
    vi.mocked(getUserProfile).mockResolvedValueOnce(null);
    await expect(call(signedIn)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(call(signedIn)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(service).not.toHaveBeenCalled();
  });
});

it("rejects invalid input before calling persistence", async () => {
  await expect(signedIn.create({ ...input, lat: 91 })).rejects.toMatchObject({
    code: "BAD_REQUEST",
  });
  await expect(
    signedIn.update({ id, changes: { treeNumber: 7 } } as never),
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(
    signedIn.get({ id: "../trees/7A21-6495" }),
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(records.createTreeRecord).not.toHaveBeenCalled();
  expect(records.updateTreeRecord).not.toHaveBeenCalled();
  expect(records.getTreeRecord).not.toHaveBeenCalled();
});

const volunteer: UserProfile = {
  firstName: "Val",
  lastName: "Unteer",
  email: "val@example.com",
  role: "volunteer",
  status: "active",
  volunteerTypes: ["planter"],
};

const adminCalls = [
  [
    "delete",
    (api: typeof signedIn) => api.delete({ id }),
    records.deleteTreeRecord,
  ],
  [
    "restore",
    (api: typeof signedIn) => api.restore({ id }),
    records.restoreTreeRecord,
  ],
  [
    "listDeleted",
    (api: typeof signedIn) => api.listDeleted(),
    records.listDeletedTreeRecords,
  ],
] as const;

describe.each(adminCalls)("records.%s admin access", (_name, call, service) => {
  it("rejects a volunteer", async () => {
    vi.mocked(getUserProfile).mockResolvedValue(volunteer);
    await expect(call(signedIn)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a signed-out caller", async () => {
    await expect(call(caller(null))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(service).not.toHaveBeenCalled();
  });
});

it("passes the admin name when deleting a record", async () => {
  vi.mocked(records.deleteTreeRecord).mockResolvedValue({ id });
  await expect(signedIn.delete({ id })).resolves.toEqual({ id });
  expect(records.deleteTreeRecord).toHaveBeenCalledExactlyOnceWith(db, id, {
    uid: "member",
    name: "Pat Planter",
  });
});

it("restores a deleted record as the calling admin", async () => {
  const restored = { id } as Awaited<
    ReturnType<typeof records.restoreTreeRecord>
  >;
  vi.mocked(records.restoreTreeRecord).mockResolvedValue(restored);
  await expect(signedIn.restore({ id })).resolves.toEqual(restored);
  expect(records.restoreTreeRecord).toHaveBeenCalledExactlyOnceWith(db, id);
});

it("lists deleted records for an admin", async () => {
  vi.mocked(records.listDeletedTreeRecords).mockResolvedValue([]);
  await expect(signedIn.listDeleted()).resolves.toEqual([]);
  expect(records.listDeletedTreeRecords).toHaveBeenCalledExactlyOnceWith(db);
});

it("lets a volunteer add a check and passes the tidied input", async () => {
  vi.mocked(getUserProfile).mockResolvedValue({
    ...member,
    role: "volunteer",
    volunteerTypes: ["planter"],
  });
  await signedIn.addHealthCheck({ ...check, notes: "  Looks good " });
  expect(healthChecks.addHealthCheck).toHaveBeenCalledWith(db, "member", {
    ...check,
    notes: "Looks good",
  });
});

it("rejects an invalid check before calling persistence", async () => {
  for (const bad of [
    { ...check, pruning: [] },
    { ...check, pruning: ["None", "Trim tree"] },
    { ...check, date: "Sep 14" },
    { ...check, date: "2026-13-01" },
    { ...check, recordId: "../trees" },
  ]) {
    await expect(signedIn.addHealthCheck(bad)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  }
  expect(healthChecks.addHealthCheck).not.toHaveBeenCalled();
});
