import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import type { UserProfile } from "@repo/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCaller } from "@backend/routers/index.ts";
import * as savedList from "@backend/services/savedList.ts";
import { getUserProfile } from "@backend/services/users.ts";
import type { Context } from "@backend/trpc/context.ts";

vi.mock("@backend/services/savedList.ts");
vi.mock("@backend/services/users.ts", () => ({
  getUserProfile: vi.fn<typeof getUserProfile>(),
}));

const db = {} as Firestore;
const auth = {} as Auth;
const id = "7A21-6495";
const admin = {
  firstName: "Pat",
  lastName: "Planter",
  email: "pat@example.com",
  role: "admin",
  status: "active",
} as const;
const volunteer: UserProfile = {
  firstName: "Val",
  lastName: "Unteer",
  email: "val@example.com",
  role: "volunteer",
  status: "active",
  volunteerTypes: ["planter"],
};

const caller = (session: Context["session"]) =>
  createCaller({ session, db, auth }).savedList;
const signedIn = caller({
  uid: "member",
  email: admin.email,
  emailVerified: true,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getUserProfile).mockResolvedValue(admin);
});

const calls = [
  ["list", (api: typeof signedIn) => api.list(), savedList.listSavedRecords],
  ["save", (api: typeof signedIn) => api.save({ id }), savedList.saveRecord],
  [
    "unsave",
    (api: typeof signedIn) => api.unsave({ id }),
    savedList.unsaveRecord,
  ],
] as const;

describe.each(calls)("savedList.%s access", (_name, call, service) => {
  it("rejects a signed-out caller", async () => {
    await expect(call(caller(null))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(service).not.toHaveBeenCalled();
  });

  it("rejects a removed member or an account with no profile", async () => {
    vi.mocked(getUserProfile).mockResolvedValueOnce({
      ...admin,
      status: "removed",
    });
    vi.mocked(getUserProfile).mockResolvedValueOnce(null);
    await expect(call(signedIn)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(call(signedIn)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(service).not.toHaveBeenCalled();
  });

  it("lets a volunteer call the procedure for their own uid", async () => {
    vi.mocked(getUserProfile).mockResolvedValue(volunteer);
    vi.mocked(savedList.listSavedRecords).mockResolvedValue([]);
    vi.mocked(savedList.saveRecord).mockResolvedValue({ id, saved: true });
    vi.mocked(savedList.unsaveRecord).mockResolvedValue({ id, saved: false });
    await call(signedIn);
    expect(service).toHaveBeenCalled();
    const args = vi.mocked(service).mock.calls[0];
    expect(args?.[1]).toBe("member");
  });
});

it("rejects an extra uid before calling persistence", async () => {
  await expect(
    signedIn.save({ id, uid: "someone-else" } as never),
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(savedList.saveRecord).not.toHaveBeenCalled();
});

it("passes the session uid and record id to save", async () => {
  vi.mocked(savedList.saveRecord).mockResolvedValue({ id, saved: true });
  await expect(signedIn.save({ id })).resolves.toEqual({ id, saved: true });
  expect(savedList.saveRecord).toHaveBeenCalledExactlyOnceWith(
    db,
    "member",
    id,
  );
});
