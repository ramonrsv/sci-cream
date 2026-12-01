/**
 * The crate's bibliography, `docs/references/{literature,ingredients}.md`: the `[^N]` footnotes
 * the docs, the data, and `#[doc]` attributes cite. Rustdoc gets them by `include_str!`; the rest,
 * through {@link readBibliography}.
 */
import fs from "node:fs";
import path from "node:path";

import type { Bibliography } from "../../src/ts/citations";

const PKG_ROOT = path.resolve(import.meta.dirname, "../..");

/** The bibliography's files, relative to the crate. */
export const BIBLIOGRAPHY_FILES = [
  "docs/references/literature.md",
  "docs/references/ingredients.md",
] as const;

/** Read the bibliography. A definition wrapped over several lines is joined into one. */
export function readBibliography(): Bibliography {
  const definitions = new Map<string, string>();
  for (const file of BIBLIOGRAPHY_FILES) {
    const content = fs.readFileSync(path.join(PKG_ROOT, file), "utf8");
    for (const block of content.split(/\n\s*\n/)) {
      const match = block.match(/^\[\^(\d+)\]:\s*([\s\S]+)$/);
      if (!match) continue;
      const [, number, body] = match;
      if (definitions.has(number)) {
        throw new Error(`Duplicate footnote definition [^${number}] in ${file}`);
      }
      definitions.set(number, body.replace(/\s*\n\s*/g, " ").trim());
    }
  }
  return definitions;
}
