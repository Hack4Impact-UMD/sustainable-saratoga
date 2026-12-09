import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";
import {
  invitation,
  treeDocument,
  treeSpecies,
  userProfile,
} from "@repo/common";
import type { Invitation, TreeDocument, UserProfile } from "@repo/common";
import { hashInviteToken } from "@backend/services/invites.ts";
import { treeAddressKey } from "@backend/services/records.ts";

/**
 * Mock accounts and invites for the local emulators. `pnpm dev` loads them on
 * every start (see `scripts/seed.mjs`), and `pnpm seed` reloads them. Never
 * run against production: the script forces the emulator hosts.
 */

/** Every seeded account signs in with this password. */
export const SEED_PASSWORD = "password123";

export interface SeedUser {
  uid: string;
  profile: UserProfile;
  /** Disabled in Auth, like an account an admin removed. */
  disabled: boolean;
}

export interface SeedInvitation {
  /** Also the invite's token, so the dev link is /invite/{id}. */
  id: string;
  data: Invitation;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFrom = (now: Date, days: number) =>
  new Date(now.getTime() + days * DAY_MS).toISOString();

const ADMIN_UID = "seed-admin";

export function seedUsers(now: Date = new Date()): SeedUser[] {
  return [
    {
      uid: ADMIN_UID,
      disabled: false,
      profile: {
        firstName: "Ada",
        lastName: "Admin",
        email: "admin@example.com",
        role: "admin",
        status: "active",
      },
    },
    {
      uid: "seed-admin-2",
      disabled: false,
      profile: {
        firstName: "Sam",
        lastName: "Steward",
        email: "admin2@example.com",
        role: "admin",
        status: "active",
      },
    },
    {
      uid: "seed-planter",
      disabled: false,
      profile: {
        firstName: "Pat",
        lastName: "Planter",
        email: "planter@example.com",
        role: "volunteer",
        status: "active",
        volunteerTypes: ["planter"],
      },
    },
    {
      uid: "seed-pruner",
      disabled: false,
      profile: {
        firstName: "Riley",
        lastName: "Pruner",
        email: "pruner@example.com",
        role: "volunteer",
        status: "active",
        volunteerTypes: ["pruner"],
      },
    },
    {
      uid: "seed-both",
      disabled: false,
      profile: {
        firstName: "Jordan",
        lastName: "Both",
        email: "both@example.com",
        role: "volunteer",
        status: "active",
        volunteerTypes: ["planter", "pruner"],
      },
    },
    {
      uid: "seed-removed",
      disabled: true,
      profile: {
        firstName: "Remo",
        lastName: "Removed",
        email: "removed@example.com",
        role: "volunteer",
        status: "removed",
        volunteerTypes: ["planter"],
        removedAt: daysFrom(now, -7),
        removedBy: ADMIN_UID,
      },
    },
  ];
}

export function seedInvitations(now: Date = new Date()): SeedInvitation[] {
  const invite = (
    id: string,
    fields: Pick<Invitation, "email" | "role" | "status">,
    createdDaysAgo: number,
    expiresInDays: number,
  ): SeedInvitation => ({
    id,
    data: {
      ...fields,
      createdAt: daysFrom(now, -createdDaysAgo),
      expiresAt: daysFrom(now, expiresInDays),
      invitedBy: ADMIN_UID,
      tokenHash: hashInviteToken(id),
    },
  });

  return [
    invite(
      "seed-invite-pending",
      { email: "invitee@example.com", role: "volunteer", status: "pending" },
      2,
      5,
    ),
    invite(
      "seed-invite-admin",
      {
        email: "newadmin@example.com",
        role: "admin",
        status: "pending",
      },
      1,
      6,
    ),
    invite(
      "seed-invite-expired",
      { email: "expired@example.com", role: "volunteer", status: "pending" },
      10,
      -3,
    ),
    invite(
      "seed-invite-canceled",
      { email: "canceled@example.com", role: "volunteer", status: "canceled" },
      4,
      3,
    ),
    invite(
      "seed-invite-accepted",
      { email: "planter@example.com", role: "volunteer", status: "accepted" },
      20,
      -13,
    ),
  ];
}

interface SeedTreeGroup {
  key: string;
  count: number;
  nextTreeNumber: number;
}

interface SeedTreeResult {
  records: TreeDocument[];
  groups: SeedTreeGroup[];
}

export function seedTreeRecords(now: Date = new Date()): SeedTreeResult {
  const iso = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000).toISOString();

  // Addresses — the two-tree address shares address/city/state.
  const mapleAddr = {
    address: "12 Maple Hollow Ln",
    city: "Saratoga Springs",
    state: "NY",
  };
  const mapleKey = treeAddressKey(mapleAddr);

  const birchAddr = {
    address: "48 Birchfield Ave",
    city: "Saratoga Springs",
    state: "NY",
  };
  const birchKey = treeAddressKey(birchAddr);

  const lanternAddr = {
    address: "7 Lantern Ct",
    city: "Saratoga Springs",
    state: "NY",
  };
  const lanternKey = treeAddressKey(lanternAddr);

  const orchardAddr = {
    address: "115 Orchard Row",
    city: "Saratoga Springs",
    state: "NY",
  };
  const orchardKey = treeAddressKey(orchardAddr);

  const recordBase = {
    zip: null,
    species: null,
    scientificName: null,
    cultivar: null,
    responsibleMemberUid: ADMIN_UID,
    location: {
      ownership: null,
      description: null,
    },
    siteAssessment: {
      exposure: null,
      wireConflict: null,
      treeLawnRowSpace: null,
      ifNotInRow: null,
      overheadUtilities: null,
      undergroundUtilities: null,
      crown: null,
      preparationRequired: null,
      nextSteps: null,
    },
    plantingPreparation: {
      spotFlagged: null,
      readyToPlant: null,
      comingSoonSign: null,
      utilityMarked: null,
      roots: null,
      needToPlant: null,
      notes: null,
    },
    photos: [],
    contacts: {
      treeHost: null,
      propertyOwner: null,
      email: null,
      phone: null,
    },
    eventPlantingDetails: {
      event: null,
      year: null,
      treeTogaNumber: null,
      plantingDate: null,
      yearPlanted: null,
      plantedBy: null,
    },
  };

  // Record 1: requested — single-tree address
  const rec1 = treeDocument.assert({
    ...recordBase,
    id: "A1B2-C3D4",
    origin: "requested",
    status: "requested",
    ...mapleAddr,
    addressKey: mapleKey,
    treeNumber: 1,
    lat: 43.0831,
    lng: -73.7845,
    species: "Sugar maple",
    recordInformation: {
      createdAt: iso(-10),
      createdBy: ADMIN_UID,
      lastEditedAt: iso(-10),
      lastEditedBy: ADMIN_UID,
    },
  });

  // Record 2: possible — single-tree address
  const rec2 = treeDocument.assert({
    ...recordBase,
    id: "E5F6-A7B8",
    origin: "possible",
    status: "possible",
    ...birchAddr,
    addressKey: birchKey,
    treeNumber: 1,
    lat: 43.0788,
    lng: -73.7814,
    species: "River birch",
    recordInformation: {
      createdAt: iso(-8),
      createdBy: ADMIN_UID,
      lastEditedAt: iso(-8),
      lastEditedBy: ADMIN_UID,
    },
  });

  // Record 3: approved
  const rec3 = treeDocument.assert({
    ...recordBase,
    id: "C9D0-E1F2",
    origin: "requested",
    status: "approved",
    ...lanternAddr,
    addressKey: lanternKey,
    treeNumber: 1,
    lat: 43.0812,
    lng: -73.7871,
    species: "White oak",
    recordInformation: {
      createdAt: iso(-15),
      createdBy: ADMIN_UID,
      lastEditedAt: iso(-5),
      lastEditedBy: ADMIN_UID,
    },
  });

  // Record 4: planted (two-tree address, treeNumber: 1)
  const rec4 = treeDocument.assert({
    ...recordBase,
    id: "3A4B-5C6D",
    origin: "requested",
    status: "planted",
    ...orchardAddr,
    addressKey: orchardKey,
    treeNumber: 1,
    lat: 43.0766,
    lng: -73.7902,
    species: "Eastern white pine",
    eventPlantingDetails: {
      event: null,
      year: 2024,
      treeTogaNumber: null,
      plantingDate: iso(-30),
      yearPlanted: 2024,
      plantedBy: "seed-planter",
    },
    recordInformation: {
      createdAt: iso(-60),
      createdBy: ADMIN_UID,
      lastEditedAt: iso(-30),
      lastEditedBy: ADMIN_UID,
    },
  });

  // Record 5: planted (two-tree address, treeNumber: 2)
  const rec5 = treeDocument.assert({
    ...recordBase,
    id: "7E8F-9A0B",
    origin: "requested",
    status: "planted",
    ...orchardAddr,
    addressKey: orchardKey,
    treeNumber: 2,
    lat: 43.0766,
    lng: -73.7902,
    species: "American elm",
    eventPlantingDetails: {
      event: null,
      year: 2024,
      treeTogaNumber: null,
      plantingDate: iso(-28),
      yearPlanted: 2024,
      plantedBy: "seed-planter",
    },
    recordInformation: {
      createdAt: iso(-58),
      createdBy: ADMIN_UID,
      lastEditedAt: iso(-28),
      lastEditedBy: ADMIN_UID,
    },
  });

  const records = [
    rec1,
    rec2,
    rec3,
    rec4,
    rec5,
    ...generatedTreeRecords(now, recordBase),
  ];

  const groupMap = new Map<string, SeedTreeGroup>();
  for (const record of records) {
    const group = groupMap.get(record.addressKey) ?? {
      key: record.addressKey,
      count: 0,
      nextTreeNumber: 1,
    };
    group.count += 1;
    group.nextTreeNumber = Math.max(
      group.nextTreeNumber,
      record.treeNumber + 1,
    );
    groupMap.set(record.addressKey, group);
  }

  return { records, groups: [...groupMap.values()] };
}

/** Number of extra mock records spread across Saratoga Springs. */
export const GENERATED_TREE_COUNT = 65;

/**
 * Real Saratoga Springs streets with a rough point on each and the direction
 * the street runs, so generated pins line up along it. The coordinates are
 * approximate: good enough for a demo map, not for planting.
 */
const SEED_STREETS: {
  name: string;
  lat: number;
  lng: number;
  dLat: number;
  dLng: number;
}[] = [
  { name: "Broadway", lat: 43.0835, lng: -73.7853, dLat: 0.006, dLng: 0.0004 },
  {
    name: "Union Ave",
    lat: 43.0752,
    lng: -73.7745,
    dLat: -0.0012,
    dLng: 0.006,
  },
  {
    name: "Circular St",
    lat: 43.0775,
    lng: -73.7808,
    dLat: 0.003,
    dLng: 0.001,
  },
  { name: "Lake Ave", lat: 43.0838, lng: -73.7745, dLat: 0.0008, dLng: 0.006 },
  { name: "Phila St", lat: 43.0811, lng: -73.7815, dLat: 0.0002, dLng: 0.003 },
  { name: "Spring St", lat: 43.0792, lng: -73.7805, dLat: 0.0002, dLng: 0.003 },
  {
    name: "Caroline St",
    lat: 43.0826,
    lng: -73.7815,
    dLat: 0.0002,
    dLng: 0.002,
  },
  {
    name: "Woodlawn Ave",
    lat: 43.0855,
    lng: -73.7885,
    dLat: 0.004,
    dLng: 0.0003,
  },
  {
    name: "Clinton St",
    lat: 43.0905,
    lng: -73.7875,
    dLat: 0.005,
    dLng: 0.0003,
  },
  {
    name: "Greenfield Ave",
    lat: 43.0905,
    lng: -73.7955,
    dLat: 0.002,
    dLng: -0.006,
  },
  {
    name: "Ballston Ave",
    lat: 43.0705,
    lng: -73.7885,
    dLat: -0.006,
    dLng: -0.002,
  },
  {
    name: "Lincoln Ave",
    lat: 43.0725,
    lng: -73.7795,
    dLat: 0.0002,
    dLng: 0.004,
  },
  {
    name: "Nelson Ave",
    lat: 43.0735,
    lng: -73.7705,
    dLat: -0.005,
    dLng: 0.0008,
  },
  { name: "Fifth Ave", lat: 43.0768, lng: -73.7705, dLat: 0.0002, dLng: 0.004 },
  { name: "East Ave", lat: 43.0785, lng: -73.7705, dLat: 0.005, dLng: 0.0004 },
  {
    name: "Washington St",
    lat: 43.0805,
    lng: -73.7925,
    dLat: -0.001,
    dLng: -0.006,
  },
  { name: "Church St", lat: 43.0855, lng: -73.7955, dLat: 0.002, dLng: -0.006 },
  {
    name: "Beekman St",
    lat: 43.0835,
    lng: -73.7965,
    dLat: 0.004,
    dLng: 0.0003,
  },
  { name: "West Ave", lat: 43.0775, lng: -73.8015, dLat: 0.008, dLng: 0.0004 },
  {
    name: "Excelsior Ave",
    lat: 43.0905,
    lng: -73.7725,
    dLat: 0.004,
    dLng: 0.003,
  },
  { name: "Henry St", lat: 43.0815, lng: -73.7825, dLat: 0.003, dLng: 0.0002 },
  { name: "Regent St", lat: 43.0785, lng: -73.7775, dLat: 0.004, dLng: 0.0002 },
];

const SEED_HOSTS = [
  "Maria Delgado",
  "James Whitfield",
  "Priya Nair",
  "Tom Kowalski",
  "Grace Liu",
  "Ben Okafor",
  "Hannah Morse",
  "Luis Ortega",
  "Ellen Brady",
  "Sam Patel",
];

const SEED_MEMBERS = [
  ADMIN_UID,
  "seed-admin-2",
  "seed-planter",
  "seed-pruner",
  "seed-both",
  null,
];

/** Small seeded PRNG, so every seed run makes the same records. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generatedTreeRecords(
  now: Date,
  recordBase: Omit<
    TreeDocument,
    | "id"
    | "origin"
    | "status"
    | "address"
    | "city"
    | "state"
    | "addressKey"
    | "treeNumber"
    | "lat"
    | "lng"
    | "recordInformation"
  >,
): TreeDocument[] {
  const random = mulberry32(2026);
  const pick = <T>(items: readonly T[]): T => {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) throw new Error("Cannot pick from an empty list");
    return item;
  };
  const iso = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * DAY_MS).toISOString();

  const records: TreeDocument[] = [];
  const usedAddresses = new Set<string>();
  for (let index = 0; records.length < GENERATED_TREE_COUNT; index++) {
    const street = pick(SEED_STREETS);
    const along = random() - 0.5;
    const houseNumber =
      10 + Math.floor((along + 0.5) * 300) * 2 + (random() < 0.5 ? 1 : 0);
    const address = `${houseNumber} ${street.name}`;
    if (usedAddresses.has(address)) continue;
    usedAddresses.add(address);

    const place = { address, city: "Saratoga Springs", state: "NY" };
    const { species, scientificName } = pick(treeSpecies);
    const origin = random() < 0.75 ? "requested" : "possible";
    const roll = random();
    const status = roll < 0.4 ? "planted" : roll < 0.65 ? "approved" : origin;
    const createdDaysAgo = 20 + Math.floor(random() * 1000);
    const createdAt = iso(-createdDaysAgo);
    const seasonYear = new Date(createdAt).getFullYear();
    const plantedDaysAgo = Math.max(
      1,
      createdDaysAgo - 30 - Math.floor(random() * 60),
    );
    const hasContact = random() < 0.6;
    const host = pick(SEED_HOSTS);
    const hex = (0x1000 + index).toString(16).toUpperCase();

    records.push(
      treeDocument.assert({
        ...recordBase,
        id: `5EED-${hex}`,
        origin,
        status,
        ...place,
        addressKey: treeAddressKey(place),
        treeNumber: 1,
        lat: Number(
          (
            street.lat +
            along * street.dLat +
            (random() - 0.5) * 0.0002
          ).toFixed(6),
        ),
        lng: Number(
          (
            street.lng +
            along * street.dLng +
            (random() - 0.5) * 0.0002
          ).toFixed(6),
        ),
        species,
        scientificName,
        responsibleMemberUid: pick(SEED_MEMBERS),
        location: {
          ownership: random() < 0.7 ? "DPW-controlled" : "Private",
          description: null,
        },
        contacts: hasContact
          ? {
              treeHost: host,
              propertyOwner: "Same as host",
              email: `${host.split(" ")[0]?.toLowerCase() ?? "host"}@example.org`,
              phone: `(518) 555-${String(100 + index).padStart(4, "0")}`,
            }
          : recordBase.contacts,
        eventPlantingDetails: {
          ...recordBase.eventPlantingDetails,
          event: "Tree Toga",
          year: seasonYear,
          ...(status === "planted" && {
            plantingDate: iso(-plantedDaysAgo).slice(0, 10),
            yearPlanted: new Date(iso(-plantedDaysAgo)).getFullYear(),
            plantedBy: "Sustainable Saratoga",
          }),
        },
        recordInformation: {
          createdAt,
          createdBy: ADMIN_UID,
          lastEditedAt:
            status === origin
              ? createdAt
              : iso(-Math.floor(createdDaysAgo / 2)),
          lastEditedBy: ADMIN_UID,
        },
      }),
    );
  }
  return records;
}

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

/**
 * Writes the seed accounts, invites, and tree records. Safe to run again:
 * accounts keep fixed uids, so a rerun resets them instead of adding
 * duplicates.
 */
export async function seed(
  db: Firestore,
  auth: Auth,
  now: Date = new Date(),
  { sampleTrees = true }: { sampleTrees?: boolean } = {},
): Promise<{ users: number; invitations: number; trees: number }> {
  const users = seedUsers(now);
  const invitations = seedInvitations(now);
  const { records } = sampleTrees ? seedTreeRecords(now) : { records: [] };

  for (const { uid, profile, disabled } of users) {
    // fail loudly if the seed data drifts from the schema
    userProfile.assert(profile);

    const account = {
      email: profile.email,
      password: SEED_PASSWORD,
      displayName: `${profile.firstName} ${profile.lastName}`,
      emailVerified: true,
      disabled,
    };
    try {
      await auth.updateUser(uid, account);
    } catch (error) {
      if (!hasCode(error, "auth/user-not-found")) throw error;
      await auth.createUser({ uid, ...account });
    }
    await db.collection("users").doc(uid).set(profile);
  }

  for (const { id, data } of invitations) {
    invitation.assert(data);
    await db.collection("invitations").doc(id).set(data);
  }

  for (const record of records) {
    await db.collection("trees").doc(record.id).set(record);
  }

  // Derive address group metadata from the seeded records.
  // Group by address key and compute count + nextTreeNumber from the seed data.
  const groupMap = new Map<string, { count: number; maxTreeNumber: number }>();
  for (const record of records) {
    const existing = groupMap.get(record.addressKey);
    groupMap.set(record.addressKey, {
      count: (existing?.count ?? 0) + 1,
      maxTreeNumber: Math.max(existing?.maxTreeNumber ?? 0, record.treeNumber),
    });
  }
  for (const [key, { count, maxTreeNumber }] of groupMap) {
    await db
      .collection("treeAddresses")
      .doc(key)
      .set({ count, nextTreeNumber: maxTreeNumber + 1 });
  }

  return {
    users: users.length,
    invitations: invitations.length,
    trees: records.length,
  };
}
