/**
 * Codegen: the crate's `src/constants/` -> the package's `./constants` entry.
 *
 * Writes them as TypeScript (`lib/rust-constants.ts`) to the gitignored
 * `docs/generated/constants.ts`, which `src/ts/constants.ts` serves. It reads only the Rust
 * source, so it needs nothing built, and `build:package` runs it before `build:js`, which
 * bundles its output.
 *
 * `node --import tsx scripts/gen-constants.ts [--check]`; `--check` reads and converts the
 * constants without writing them.
 */
import fs from "node:fs";
import path from "node:path";

import { constantsToTs, readModuleDir, type RustModule } from "./lib/rust-constants";

const PKG_ROOT = path.resolve(import.meta.dirname, "..");
const OUT_FILE = path.join(PKG_ROOT, "docs/generated/constants.ts");

/** The crate's docs, as the site hosts them. */
const DOCS_URL = "https://www.sci-cream.ca/rustdoc/sci_cream/constants";

/** Internal to the crate: the solver's settings, and the tolerances of its tests. */
const OMITTED_MODULES = ["balancing", "tolerances"];

/** How many constants `module` and its submodules hold. */
function countOf({ constants, modules }: RustModule): number {
  return [...modules.values()].reduce((sum, child) => sum + countOf(child), constants.size);
}

const root = readModuleDir(path.join(PKG_ROOT, "src/constants"));
for (const name of OMITTED_MODULES)
  if (!root.modules.delete(name)) throw new Error(`No module ${name} to omit`);
// A Rust enum with data, which has no counterpart in TypeScript
if (!root.modules.get("fpd")?.constants.delete("DEFAULT_FPD_METHOD"))
  throw new Error("No fpd::DEFAULT_FPD_METHOD to omit");

const constants = constantsToTs(root, DOCS_URL);
const summary = `${countOf(root)} constants in ${root.modules.size} modules`;

if (process.argv.includes("--check")) {
  console.log(`gen-constants --check: ${summary}, all converted.`);
} else {
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, constants);
  console.log(`gen-constants: wrote ${summary}.`);
}
