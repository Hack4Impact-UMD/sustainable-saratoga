import { existsSync } from "node:fs";
import { join } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { SEED_PASSWORD, seed, seedUsers } from "@backend/dev/seed.ts";
import {
  activeImportMembers,
  fulcrumFiles,
  planFulcrumImport,
  readFulcrumExport,
  writeFulcrumImport,
} from "@backend/migration/fulcrum.ts";

/**
 * Entry point bundled and run by `scripts/seed.mjs`, which sets the emulator
 * hosts before this runs. Not part of the deployed functions bundle.
 */
const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const db = getFirestore(app);
const exportDir = process.env.FULCRUM_DATA_DIR;
// An incomplete export keeps the sample trees instead of failing the seed.
const fulcrumDir =
  exportDir &&
  Object.values(fulcrumFiles).every((file) => existsSync(join(exportDir, file)))
    ? exportDir
    : undefined;
const { users, invitations, trees } = await seed(db, getAuth(app), new Date(), {
  sampleTrees: !fulcrumDir,
});

let treeSummary = `${trees} sample tree records`;
if (fulcrumDir) {
  const plan = planFulcrumImport(
    await readFulcrumExport(fulcrumDir),
    await activeImportMembers(db),
  );
  const { created, alreadyImported } = await writeFulcrumImport(db, plan.trees);
  treeSummary = `${created + alreadyImported} tree records from the Fulcrum export`;
}

console.warn(
  [
    `Seeded ${users} accounts and ${invitations} invites (password: ${SEED_PASSWORD})`,
    `Seeded ${treeSummary}`,
    ...seedUsers().map(
      ({ profile, disabled }) =>
        `  ${profile.email.padEnd(32)} ${profile.role}${disabled ? " (removed)" : ""}`,
    ),
  ].join("\n"),
);
