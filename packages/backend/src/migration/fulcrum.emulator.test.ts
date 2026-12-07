import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  planFulcrumImport,
  writeFulcrumImport,
} from "@backend/migration/fulcrum.ts";

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
  "Fulcrum import with Firestore",
  () => {
    const suiteId = randomUUID();
    let app: ReturnType<typeof initializeApp>;
    let db: ReturnType<typeof getFirestore>;

    const row = (id: string, latitude: string) => ({
      fulcrum_id: `${suiteId}-${id}`,
      version: "1",
      change_type: "create",
      status: "Finished",
      created_at: `2021-0${id}-01 10:00:00 EDT`,
      updated_at: `2021-0${id}-01 10:00:00 EDT`,
      street_name: `Import St ${suiteId}`,
      latitude,
      longitude: "-73.7850",
    });
    const { trees } = planFulcrumImport(
      {
        planting: [],
        retrospective: [row("2", "43.0800"), row("1", "43.0810")],
        pruning: [],
      },
      [],
    );

    beforeAll(() => {
      app = initializeApp({ projectId: "demo-sustainable-saratoga" }, suiteId);
      db = getFirestore(app);
    });

    afterAll(async () => {
      if (!app) return;
      try {
        const batch = db.batch();
        for (const tree of trees) {
          batch.delete(db.doc(`trees/${tree.doc.id}`));
          batch.delete(db.doc(`treeAddresses/${tree.doc.addressKey}`));
        }
        await batch.commit();
      } finally {
        await db.terminate();
        await deleteApp(app);
      }
    });

    it("numbers trees at an address oldest first and skips them on a rerun", async () => {
      expect(await writeFulcrumImport(db, trees)).toEqual({
        created: 2,
        alreadyImported: 0,
      });
      expect(await writeFulcrumImport(db, trees)).toEqual({
        created: 0,
        alreadyImported: 2,
      });

      const [newer, older] = trees;
      const numberOf = async (id: string | undefined) => {
        const snapshot = await db.doc(`trees/${id}`).get();
        return snapshot.get("treeNumber");
      };
      expect(await numberOf(older?.doc.id)).toBe(1);
      expect(await numberOf(newer?.doc.id)).toBe(2);
      const group = await db
        .doc(`treeAddresses/${older?.doc.addressKey}`)
        .get();
      expect(group.data()).toEqual({ count: 2, nextTreeNumber: 3 });
    });
  },
);
