/**
 * Codegen: the crate's constants -> the Reference's charts of them.
 *
 * Writes each to the app's `public/images/reference/`, tracked, for `docs/*.md` to show. It draws
 * the constants `gen:constants` writes, so `pnpm gen:figures` runs that first.
 *
 * `node --import tsx scripts/gen-figures.ts [--check]`; `--check` fails, writing nothing, if a
 * tracked chart isn't what the constants give.
 */
import fs from "node:fs";
import path from "node:path";

import { pac, pod, stabilization } from "../src/ts/constants";
import { artificialSweeteners } from "./lib/artificial-sweeteners";
import { APP_PUBLIC_ROOT } from "./lib/reference";
import { stabilizerHydration } from "./lib/stabilizer-hydration";
import { sweetenerMap } from "./lib/sweetener-map";

const OUT_DIR = path.join(APP_PUBLIC_ROOT, "images/reference");

/** Each chart's file name, and what draws it. */
const FIGURES: Record<string, string> = {
  "artificial-sweeteners.svg": artificialSweeteners(pod),
  "stabilizer-hydration.svg": stabilizerHydration(stabilization),
  "sweetener-map.svg": sweetenerMap({ pod, pac }),
};

const count = `${Object.keys(FIGURES).length} figure(s)`;

if (process.argv.includes("--check")) {
  const stale = Object.entries(FIGURES).filter(([file, svg]) => {
    const tracked = path.join(OUT_DIR, file);
    return !fs.existsSync(tracked) || fs.readFileSync(tracked, "utf8") !== svg;
  });
  if (stale.length > 0) {
    const files = stale.map(([file]) => file).join(", ");
    throw new Error(`Stale figures: ${files}; run \`pnpm gen:figures\``);
  }
  console.log(`gen-figures --check: ${count} up to date.`);
} else {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [file, svg] of Object.entries(FIGURES))
    fs.writeFileSync(path.join(OUT_DIR, file), svg);
  console.log(`gen-figures: wrote ${count}.`);
}
