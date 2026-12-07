import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  activeImportMembers,
  planFulcrumImport,
  readFulcrumExport,
  toCsv,
  writeFulcrumImport,
} from "@backend/migration/fulcrum.ts";
import type { FulcrumApp, ImportIssue } from "@backend/migration/fulcrum.ts";

/**
 * Entry point bundled and run by `scripts/import-fulcrum.mjs`, which sets the
 * target project and emulator hosts before this runs.
 */
const dataDir = process.env.FULCRUM_DATA_DIR ?? "";
const write = process.env.FULCRUM_WRITE === "true";

const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const db = getFirestore(app);

const exports = await readFulcrumExport(dataDir);
const members = await activeImportMembers(db);

const plan = planFulcrumImport(exports, members);

const reportDir = join(dataDir, "import-report");
await mkdir(reportDir, { recursive: true });
const issueRows = (issues: ImportIssue[]) =>
  issues.map((i) => ({
    app: i.app,
    fulcrum_id: i.fulcrumId,
    fulcrum_status: i.fulcrumStatus,
    address: i.address,
    reason: i.reason,
  }));
await writeFile(join(reportDir, "skipped.csv"), toCsv(issueRows(plan.skipped)));
await writeFile(join(reportDir, "flagged.csv"), toCsv(issueRows(plan.flagged)));
await rm(join(reportDir, "imported.csv"), { force: true });
await writeFile(
  join(reportDir, "planned.csv"),
  toCsv(
    plan.trees.map(({ app, fulcrumId, doc }) => ({
      app,
      fulcrum_id: fulcrumId,
      record_id: doc.id,
      status: doc.status,
      address: doc.address,
    })),
  ),
);

const tally = (items: { app: FulcrumApp }[]) => {
  const out: Record<string, number> = {};
  for (const item of items) out[item.app] = (out[item.app] ?? 0) + 1;
  return out;
};
const reasons = (issues: ImportIssue[]) => {
  const out: Record<string, number> = {};
  for (const i of issues) {
    const key = `${i.app}: ${i.reason.replace(/\(.*\)/, "(…)")}`;
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
};
const statuses: Record<string, number> = {};
for (const { doc } of plan.trees)
  statuses[doc.status] = (statuses[doc.status] ?? 0) + 1;

const summary = {
  project: process.env.GCLOUD_PROJECT,
  mode: write ? "write" : "dry run",
  fulcrumRecords: plan.counts,
  toImport: {
    total: plan.trees.length,
    byApp: tally(plan.trees),
    byStatus: statuses,
  },
  pruningMergedIntoPlantedTrees: plan.mergedPruning,
  responsibleMembersMatched: plan.trees.filter(
    (t) => t.doc.responsibleMemberUid,
  ).length,
  skipped: { total: plan.skipped.length, byReason: reasons(plan.skipped) },
  flagged: { total: plan.flagged.length, byReason: reasons(plan.flagged) },
};

const publish = async (result: object) => {
  const report = JSON.stringify({ ...summary, ...result }, null, 2);
  await writeFile(join(reportDir, "summary.json"), report);
  return report;
};

if (write) {
  await publish({ written: "in progress" });
  try {
    console.warn(
      await publish({ written: await writeFulcrumImport(db, plan.trees) }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await publish({ written: { failed: message } });
    throw error;
  }
} else {
  console.warn(await publish({}));
}
console.warn(`Reports: ${reportDir}`);
