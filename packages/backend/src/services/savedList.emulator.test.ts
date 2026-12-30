import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCaller } from "@backend/routers/index.ts";
import { treeAddressKey } from "@backend/services/records.ts";

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
  "saved lists with Firestore",
  () => {
    const suiteId = randomUUID();
    const paths = new Set<string>();
    const volunteerUid = `${suiteId}-volunteer`;
    const otherUid = `${suiteId}-other`;
    const adminUid = `${suiteId}-admin`;
    let app: ReturnType<typeof initializeApp>;
    let db: ReturnType<typeof getFirestore>;

    const email = (uid: string) => `${uid}@example.com`;
    const recordsAs = (uid: string) =>
      createCaller({
        db,
        auth: getAuth(app),
        session: { uid, email: email(uid), emailVerified: true },
      }).records;
    const savedAs = (uid: string) =>
      createCaller({
        db,
        auth: getAuth(app),
        session: { uid, email: email(uid), emailVerified: true },
      }).savedList;

    function address(street: string) {
      const location = {
        address: `${street} ${suiteId}`,
        city: "Saratoga Springs",
        state: "NY",
      };
      paths.add(`treeAddresses/${treeAddressKey(location)}`);
      return location;
    }

    async function create(uid: string, street: string) {
      const record = await recordsAs(uid).create({
        ...address(street),
        lat: 43.079,
        lng: -73.784,
        status: "requested",
      });
      paths.add(`trees/${record.id}`);
      return record;
    }

    beforeAll(async () => {
      app = initializeApp({ projectId: "demo-sustainable-saratoga" }, suiteId);
      db = getFirestore(app);
      for (const uid of [volunteerUid, otherUid, adminUid]) {
        const path = `users/${uid}`;
        paths.add(path);
        await db.doc(path).create({
          firstName: "Local",
          lastName: "Tester",
          email: email(uid),
          ...(uid === adminUid
            ? { role: "admin" }
            : { role: "volunteer", volunteerTypes: ["planter"] }),
        });
      }
      paths.add(`savedLists/${volunteerUid}`);
      paths.add(`savedLists/${otherUid}`);
      paths.add(`savedLists/${adminUid}`);
    }, 20_000);

    afterAll(async () => {
      if (!app) return;
      try {
        const batch = db.batch();
        for (const path of paths) batch.delete(db.doc(path));
        await batch.commit();
      } finally {
        await deleteApp(app);
      }
    });

    it("keeps each account's list private and ignores repeats", async () => {
      const record = await create(volunteerUid, "1 Saved St");
      await expect(
        savedAs(volunteerUid).save({ id: record.id }),
      ).resolves.toEqual({ id: record.id, saved: true });
      await savedAs(volunteerUid).save({ id: record.id });
      await expect(savedAs(volunteerUid).list()).resolves.toEqual([record.id]);
      await expect(savedAs(otherUid).list()).resolves.toEqual([]);
      await expect(
        savedAs(otherUid).unsave({ id: record.id }),
      ).resolves.toEqual({ id: record.id, saved: false });
      await expect(savedAs(volunteerUid).list()).resolves.toEqual([record.id]);
    });

    it("keeps concurrent saves of different records", async () => {
      const first = await create(volunteerUid, "2 Saved St");
      const second = await create(volunteerUid, "3 Saved St");
      await Promise.all([
        savedAs(volunteerUid).save({ id: first.id }),
        savedAs(volunteerUid).save({ id: second.id }),
      ]);
      const listed = await savedAs(volunteerUid).list();
      expect(listed).toEqual(expect.arrayContaining([first.id, second.id]));
    });

    it("hides a deleted record and returns it after restore", async () => {
      const record = await create(adminUid, "4 Saved St");
      await savedAs(adminUid).save({ id: record.id });
      await recordsAs(adminUid).delete({ id: record.id });
      await expect(savedAs(adminUid).list()).resolves.not.toContain(record.id);
      await expect(
        savedAs(adminUid).save({ id: record.id }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await recordsAs(adminUid).restore({ id: record.id });
      await expect(savedAs(adminUid).list()).resolves.toContain(record.id);
    });
  },
);
