import type { Page } from "@playwright/test";

import { BenchmarkResultForUpload, analyzeMeasurements } from "@/__benches__/util";

/**
 * This array collects all benchmark results formatted for upload with `github-action-benchmark`.
 *
 * Each benchmark function (e.g. {@link doBenchmarkTimeMeasurements}) can format its result with the
 * appropriate unit (e.g. "ms" for time, "MB" for memory) and push it to this array. Then, at the
 * end of the benchmark suite, results are uploaded to GitHub via `zzz-output-results.spec.ts`. See
 * `@/__benches__/util` for the result formatters.
 */
export const allBenchmarkResultsForUpload: Array<BenchmarkResultForUpload> = [];

/**
 * Helper function to run time measurements benchmarks and collect statistical data
 *
 * This function runs the provided async function `countRuns` times, collects the time measurements,
 * analyzes them, and returns a computed average, minimum, maximum, and standard deviation.
 *
 * @param countRuns - The number of recorded runs (warmup runs are extra and discarded)
 * @param name - A descriptive name for the benchmark, used for logging and result identification
 * @param run - An async function that performs the benchmark and returns a time measurement in
 * milliseconds; usually the benchmarked code will be wrapped in a call to {@link timeExecution}.
 * @param warmupRuns - Leading runs discarded before recording, to prime cold caches/JIT/server.
 */
export async function doBenchmarkTimeMeasurements(
  countRuns: number,
  name: string,
  run: () => Promise<number>,
  warmupRuns: number = 1,
) {
  const measurements: number[] = [];

  for (let i = 0; i < warmupRuns + countRuns; i++) {
    const value = await run();
    if (i >= warmupRuns) measurements.push(value);
  }

  const { central, min, max, spread } = analyzeMeasurements(measurements);

  const fmtTime = (t: number) => `${Math.round(t).toFixed(0).padStart(4)}ms`;
  console.log(`${name.padEnd(45)} time:   [${fmtTime(min)}, ${fmtTime(central)}, ${fmtTime(max)}]`);

  return { name, central, min, max, spread };
}

/**
 * Helper function to run memory usage measurements benchmarks and collect statistical data
 *
 * This function runs the provided async function `countRuns` times, collects the memory usage
 * measurements, analyzes them, and returns a computed average, min, max, and standard deviation.
 *
 * @param countRuns - The number of recorded runs (warmup runs are extra and discarded)
 * @param name - A descriptive name for the benchmark, used for logging and result identification
 * @param run - An async function that performs the benchmark and returns a memory usage in bytes.
 * @param warmupRuns - Leading runs discarded before recording, to prime one-time allocations.
 * @param unit - The unit the results are logged in.
 */
export async function doBenchmarkMemoryMeasurements(
  countRuns: number,
  name: string,
  run: () => Promise<number>,
  warmupRuns: number = 1,
  unit: "MB" | "KB" = "MB",
) {
  const measurements: number[] = [];

  for (let i = 0; i < warmupRuns + countRuns; i++) {
    const value = await run();
    if (i >= warmupRuns) measurements.push(value);
  }

  const { central, min, max, spread } = analyzeMeasurements(measurements);

  const fmtMem = (m: number) =>
    `${Math.round(m / (unit === "MB" ? 1024 * 1024 : 1024))
      .toFixed(0)
      .padStart(4)} ${unit}`;

  console.log(`${name.padEnd(45)} memory: [${fmtMem(min)}, ${fmtMem(central)}, ${fmtMem(max)}]`);

  return { name, central, min, max, spread };
}

/** JS heap memory usage snapshot from the Chromium Performance API */
export type MemoryUsage = {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
};

/** Chromium-specific extension to the Performance API that exposes memory usage */
interface PerformanceWithMemory extends Performance {
  memory: MemoryUsage;
}

/** Get current JS heap memory usage; only supported in Chromium-based browsers */
export async function getMemoryUsage(page: Page, browser: string): Promise<MemoryUsage> {
  if (browser !== "chromium") {
    throw new Error("Memory usage measurement is only supported in Chromium-based browsers");
  }

  return page.evaluate(() => {
    const mem = (performance as PerformanceWithMemory).memory;
    return {
      usedJSHeapSize: mem.usedJSHeapSize,
      totalJSHeapSize: mem.totalJSHeapSize,
      jsHeapSizeLimit: mem.jsHeapSizeLimit,
    };
  });
}

/** Get used JS heap size in bytes; only supported in Chromium-based browsers */
export async function getUsedJSHeapSize(page: Page, browser: string): Promise<number> {
  return (await getMemoryUsage(page, browser)).usedJSHeapSize;
}

/** How close two readings of {@link getCollectedHeapSize} are once its purges have settled. */
const SETTLED_HEAP_DIFFERENCE = 16 * 1024;

/**
 * Purges {@link getCollectedHeapSize} makes before it gives up on its readings settling. A round
 * trip through the routes takes up to seven: four to drop Blink's caches, then one it grows in.
 */
const MAX_HEAP_PURGES = 10;

/**
 * The memory `page`'s renderer holds once collected, in bytes: V8's heap, for JavaScript, Blink's,
 * for the DOM and layout, and the backing stores of array buffers, WebAssembly's memory among
 * them. Chromium only, through its DevTools protocol.
 *
 * Collected under simulated critical memory pressure, which also drops what V8 and Blink cache,
 * until two readings agree: after work, one purge leaves caches the next drops, about 5 MB in the
 * calculator, so a reading counts only what outlasts them all.
 */
export async function getCollectedHeapSize(page: Page): Promise<number> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const sizes: number[] = [];
    for (let i = 0; i < MAX_HEAP_PURGES; i++) {
      await cdp.send("HeapProfiler.collectGarbage");
      await cdp.send("Memory.simulatePressureNotification", { level: "critical" });
      // The purge the notification starts runs after it returns
      await page.waitForTimeout(500);
      const heap = await cdp.send("Runtime.getHeapUsage");
      const size = heap.usedSize + heap.embedderHeapUsedSize + heap.backingStorageSize;
      const last = sizes.at(-1);
      if (last !== undefined && Math.abs(size - last) < SETTLED_HEAP_DIFFERENCE) return size;
      sizes.push(size);
    }
    const readings = sizes.map((size) => (size / (1024 * 1024)).toFixed(2)).join(", ");
    throw new Error(`The heap didn't settle within ${MAX_HEAP_PURGES} purges: ${readings} MB`);
  } finally {
    await cdp.detach();
  }
}

/** Helper function to measure the execution time of an async function in milliseconds */
export async function timeExecution(fn: () => Promise<void>, divider: number = 1): Promise<number> {
  const start = Date.now();
  await fn();
  return (Date.now() - start) / divider;
}
