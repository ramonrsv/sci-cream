/**
 * Rewrite every page `copy-rustdoc.sh` copied into `public/rustdoc-files/`, as the app serves it.
 *
 * Usage: `pnpm tsx ./scripts/rewrite-rustdoc.ts`, which `copy-rustdoc.sh` runs after its copy.
 */

import fs from "fs";
import path from "path";

import { RUSTDOC_FILES_DIR, listRustdocPages, rewriteRustdocPage } from "@/lib/rustdoc-pages";

for (const segments of listRustdocPages()) {
  const file = path.join(RUSTDOC_FILES_DIR, ...segments);
  fs.writeFileSync(file, rewriteRustdocPage(fs.readFileSync(file, "utf8")));
}
