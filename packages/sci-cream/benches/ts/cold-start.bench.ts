#!/usr/bin/env node
/// <reference types="node" />

/**
 * Time the package's cold start, which every page load pays before it can calculate anything, and
 * emit results in the `github-action-benchmark@v1` `customSmallerIsBetter` format consumed by the
 * `js_benchmarks` CI job.
 *
 * Expects `pnpm build:package` to have run — imports the Vite bundle from `dist/`. Writes results
 * to `bench-results/bench_output_cold_start.json`.
 *
 * Metrics tracked, each the median over fresh Node processes:
 *  - Import — evaluating `dist/index.js`, which decodes and instantiates the WASM inlined in it.
 *  - First seed — seeding the first ingredient database. V8 compiles a WASM function on its first
 *    call, so a second seed takes about a tenth as long, and a loop would time only those.
 *  - Cold start — the two together.
 *  - Cold start / Node boot — their ratio within each process, and the one to compare between
 *    runs. The package can't change how long Node takes to boot, so the ratio leaves out most of
 *    the machine's speed, which moves the times above by more than most changes to the package do.
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

import { BenchmarkResultForUpload, writeBenchmarkResultsToFile } from "./results";

const DIST_BUNDLE = path.join(process.cwd(), "dist", "index.js");
const OUTPUT_FILENAME = "bench_output_cold_start.json";

/** How many processes to time, enough for the ratio to repeat within a few percent */
const SAMPLE_COUNT = 50;

/** How long each part of one process took, in ms */
type Sample = { nodeBoot: number; import: number; firstSeed: number };

/**
 * What each process runs, given the bundle's URL. It's JS, for plain Node, as a TypeScript loader
 * would slow the import. `performance.now()` reads 0 when the process begins, so the first reading
 * is how long Node took to boot.
 */
const SAMPLE_SCRIPT = `
  const booted = performance.now();
  const { new_ingredient_database_seeded_from_embedded_data } = await import(process.argv[1]);
  const imported = performance.now();
  new_ingredient_database_seeded_from_embedded_data();
  const seeded = performance.now();

  console.log(
    JSON.stringify({
      nodeBoot: booted,
      import: imported - booted,
      firstSeed: seeded - imported,
    }),
  );
`;

/** Time one cold start, in a process of its own */
function takeSample(): Sample {
  const args = ["--input-type=module", "--eval", SAMPLE_SCRIPT, pathToFileURL(DIST_BUNDLE).href];
  return JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8" })) as Sample;
}

/** Summarize `values` by their median, with half the width of their middle half as the range */
function summarize(name: string, unit: string, values: number[]): BenchmarkResultForUpload {
  const sorted = values.toSorted((a, b) => a - b);
  const quantile = (q: number) => sorted[Math.floor(q * sorted.length)];
  const range = (quantile(0.75) - quantile(0.25)) / 2;
  return { name, unit, value: quantile(0.5).toFixed(2), range: range.toFixed(2) };
}

/** Time the cold starts and write the results JSON for CI to upload */
function main(): void {
  if (!fs.existsSync(DIST_BUNDLE)) {
    console.error(
      `Error: ${DIST_BUNDLE} not found — run \`pnpm build:package\` before \`pnpm bench:js\`.`,
    );
    process.exit(1);
  }

  const samples = Array.from({ length: SAMPLE_COUNT }, takeSample);
  const metric = (name: string, unit: string, valueOf: (sample: Sample) => number) =>
    summarize(name, unit, samples.map(valueOf));

  const metrics = [
    metric("Import", "ms", (s) => s.import),
    metric("First seed", "ms", (s) => s.firstSeed),
    metric("Cold start (import + first seed)", "ms", (s) => s.import + s.firstSeed),
    metric("Cold start / Node boot", "x", (s) => (s.import + s.firstSeed) / s.nodeBoot),
  ];

  console.log(`Cold start benchmarks, medians of ${SAMPLE_COUNT} processes:`);
  for (const { name, unit, value, range } of metrics)
    console.log(`  ${name.padEnd(36)} ${value.padStart(9)} ${unit.padEnd(2)} ± ${range}`);

  writeBenchmarkResultsToFile(metrics, OUTPUT_FILENAME);
}

main();
