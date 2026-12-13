/**
 * Accept the screenshots of the last failed `visual` or `guide` run without running it again.
 *
 * A failed `toHaveScreenshot` leaves `<arg>-actual.png` and `<arg>-expected.png` under
 * `test-results/`, but no record of the baseline's path. The expected file is a byte copy of that
 * baseline, so each one is matched to the baseline with the same bytes whose name starts with
 * `<arg>`; its actual file is then copied over that baseline. A baseline that changed since the
 * run, or that matches more than one file, is skipped and reported, so nothing is overwritten on a
 * guess. Run it before anything clears `test-results/`.
 *
 * A test stops at its first failed screenshot, so a test that takes more than one leaves only that
 * first one; after accepting, a rerun can fail on the next, to accept the same way.
 *
 * Usage: `pnpm test:visual:accept [--dry-run]`
 */

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

/** Playwright's default `outputDir`, where failed runs leave their screenshots */
const RESULTS_DIR = "test-results";

/** Where baselines live: the `visual` specs' `-snapshots` folders and the guide's `pathTemplate` */
const BASELINE_ROOTS = ["src/__tests__/visual", "public/images/guide"];

const ACTUAL_SUFFIX = "-actual.png";
const EXPECTED_SUFFIX = "-expected.png";

/** Every file under `dir` whose name passes `keep`, or none if `dir` doesn't exist */
function listFiles(dir: string, keep: (name: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && keep(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Hex SHA-256 of a file's bytes */
function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** Baselines keyed by the hash of their bytes */
function indexBaselines(): Map<string, string[]> {
  const byHash = new Map<string, string[]>();
  for (const root of BASELINE_ROOTS) {
    for (const path of listFiles(root, (name) => name.endsWith(".png"))) {
      const hash = sha256(path);
      byHash.set(hash, [...(byHash.get(hash) ?? []), path]);
    }
  }
  return byHash;
}

/** Whether `baseline` is named for `arg`, as in `<arg>-visual-linux.png` or `<arg>.dark.png` */
function isNamedFor(baseline: string, arg: string): boolean {
  const name = basename(baseline);
  return name.startsWith(arg) && /^[-.]/.test(name.slice(arg.length));
}

/** Whether `resultDir` is from `baseline`'s spec, as `panels-...` is from `panels.spec.ts` */
function isFromSpec(baseline: string, resultDir: string): boolean {
  const spec = basename(dirname(baseline)).match(/^(.+)\.spec\.ts-snapshots$/)?.[1];
  return spec !== undefined && basename(resultDir).startsWith(`${spec}-`);
}

/** Copy each failure's actual screenshot over its one matching baseline, and report the rest */
function main() {
  const dryRun = process.argv.includes("--dry-run");
  const actuals = listFiles(RESULTS_DIR, (name) => name.endsWith(ACTUAL_SUFFIX)).sort();
  if (actuals.length === 0) {
    console.log(`No ${ACTUAL_SUFFIX} screenshots under ${RESULTS_DIR}/; nothing to accept.`);
    return;
  }

  const baselines = indexBaselines();
  let accepted = 0;
  const skipped: string[] = [];

  for (const actual of actuals) {
    const arg = basename(actual).slice(0, -ACTUAL_SUFFIX.length);
    const expected = join(dirname(actual), arg + EXPECTED_SUFFIX);
    const shown = relative(RESULTS_DIR, actual);
    if (!existsSync(expected)) {
      // Playwright writes a missing baseline itself, so there is nothing to replace
      skipped.push(`${shown}: no ${EXPECTED_SUFFIX} beside it (a new screenshot?)`);
      continue;
    }

    const named = (hash: string) => {
      const found = (baselines.get(hash) ?? []).filter((path) => isNamedFor(path, arg));
      return found.length > 1 ? found.filter((path) => isFromSpec(path, dirname(actual))) : found;
    };
    const matches = named(sha256(expected));
    if (matches.length === 0 && named(sha256(actual)).length === 1) {
      console.log(`Already accepted ${named(sha256(actual))[0]}`);
      continue;
    }
    if (matches.length !== 1) {
      const why = matches.length === 0 ? "no baseline matches it (changed since the run?)" : "";
      skipped.push(`${shown}: ${why || `${matches.length} baselines match it`}`);
      continue;
    }

    if (!dryRun) copyFileSync(actual, matches[0]);
    console.log(`${dryRun ? "Would accept" : "Accepted"} ${matches[0]}`);
    accepted += 1;
  }

  for (const line of skipped) console.log(`Skipped ${line}`);
  console.log(`${dryRun ? "Would accept" : "Accepted"} ${accepted}, skipped ${skipped.length}.`);
  if (skipped.length > 0) process.exitCode = 1;
}

main();
