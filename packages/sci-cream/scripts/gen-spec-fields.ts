/**
 * Codegen: the JSON schema of the crate's specs -> the package's `./spec-fields` entry.
 *
 * Writes what it takes to show a spec (`lib/spec-fields.ts`) to the gitignored
 * `docs/generated/spec-fields.json`, which `src/ts/spec-fields.ts` serves. It reads the schema from
 * its tracked snapshot, which the crate's tests hold to the specs, so it needs nothing built, and
 * `build:package` runs it before `build:js`, which bundles its output.
 *
 * `node --import tsx scripts/gen-spec-fields.ts [--check]`; `--check` reads and converts the
 * schema without writing it.
 */
import fs from "node:fs";
import path from "node:path";

import { type Schema, specTypesOf } from "./lib/spec-fields";

const PKG_ROOT = path.resolve(import.meta.dirname, "..");
const SNAPSHOT = path.join(
  PKG_ROOT,
  "src/specs/snapshots",
  "sci_cream__specs__schema__tests__spec_entry_schema_matches_snapshot.snap",
);
const OUT_FILE = path.join(PKG_ROOT, "docs/generated/spec-fields.json");

/** The snapshot's content, after the header that insta opens it with. */
const json = fs.readFileSync(SNAPSHOT, "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");

const types = specTypesOf(JSON.parse(json) as Schema);
const summary = `${Object.keys(types).length} types of the specs`;

if (process.argv.includes("--check")) {
  console.log(`gen-spec-fields --check: ${summary}, all converted.`);
} else {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(types, null, 2)}\n`);
  console.log(`gen-spec-fields: wrote ${summary}.`);
}
