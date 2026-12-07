// Imports the Fulcrum export in data/fulcrum_data as tree records.
//
//   pnpm --filter @repo/backend import:fulcrum            dry run against the emulators
//   pnpm --filter @repo/backend import:fulcrum --write    import into the emulators
//   GOOGLE_APPLICATION_CREDENTIALS=<service account key> \
//     pnpm --filter @repo/backend import:fulcrum --project sustainable-saratoga [--write]
//
// A dry run writes nothing to Firestore. Every run writes a report to
// data/fulcrum_data/import-report/, which is gitignored because it holds
// homeowner details. Rerunning with the same export is safe: imported records
// have fixed IDs, and ones already stored are left as they are. A different
// export can match records differently, so import a new export only into an
// empty database.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(packageRoot, "..", "..");
const args = process.argv.slice(2);
const write = args.includes("--write");
const projectIndex = args.indexOf("--project");
const project = projectIndex === -1 ? null : args[projectIndex + 1];

if (projectIndex !== -1 && !project) {
  console.error(
    "Usage: import-fulcrum.mjs [--write] [--project <firebase project id>]",
  );
  process.exit(1);
}

if (project) {
  const credentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credentials && /BEGIN PRIVATE KEY|^\s*\{/.test(credentials)) {
    console.error(
      "GOOGLE_APPLICATION_CREDENTIALS must be the path to the service account JSON file, not its contents.",
    );
    process.exit(1);
  }
  // pnpm --filter runs this from packages/backend, so resolve relative paths
  // against the directory the command was typed in.
  if (credentials && !isAbsolute(credentials)) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = resolve(
      process.env.INIT_CWD ?? process.cwd(),
      credentials,
    );
  }
  delete process.env.FIRESTORE_EMULATOR_HOST;
  process.env.GCLOUD_PROJECT = project;
} else {
  const { emulators } = JSON.parse(
    await readFile(join(repoRoot, "firebase.json"), "utf8"),
  );
  const host = `127.0.0.1:${emulators.firestore.port}`;
  try {
    await fetch(`http://${host}/`);
  } catch {
    console.error("Start the emulators first (pnpm dev or pnpm emulators).");
    process.exit(1);
  }
  process.env.FIRESTORE_EMULATOR_HOST = host;
  process.env.GCLOUD_PROJECT = "demo-sustainable-saratoga";
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  process.env.METADATA_SERVER_DETECTION = "none";
}
process.env.FULCRUM_DATA_DIR = join(repoRoot, "data", "fulcrum_data");
process.env.FULCRUM_WRITE = String(write);
console.warn(
  `${write ? "Importing into" : "Dry run against"} ${project ?? "the emulators"}`,
);

const result = await esbuild.build({
  entryPoints: [join(packageRoot, "src/migration/runFulcrumImport.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["firebase-admin"],
  write: false,
  logLevel: "warning",
});
const outFile = join(
  packageRoot,
  "node_modules/.cache/fulcrum/runFulcrumImport.mjs",
);
await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, result.outputFiles[0].text);

try {
  await import(pathToFileURL(outFile).href);
} catch (error) {
  console.error(
    "Import failed:",
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
}
