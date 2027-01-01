import type { Page } from "@playwright/test";

import { REFERENCE_BENCHMARKS } from "@/__benches__/reference";
import { BenchmarkResultForUpload, formatTimeBenchmarkResultForUpload } from "@/__benches__/util";
import { doBenchmarkTimeMeasurements } from "@/__benches__/e2e/util";

/** The references that Node runs too, and one that needs a document */
const BROWSER_REFERENCE_BENCHMARKS = {
  ...REFERENCE_BENCHMARKS,

  // Building elements and laying them out, without text, as its fonts can change with the runner
  "reference/dom-layout": () => () => {
    const container = document.createElement("div");
    container.style.cssText = "display: flex; flex-wrap: wrap; width: 800px";
    for (let i = 0; i < 1000; i++) {
      const child = document.createElement("div");
      child.style.cssText = `width: ${10 + (i % 7) * 5}px; height: ${10 + (i % 5) * 5}px`;
      container.append(child);
    }
    document.body.append(container);
    const height = container.offsetHeight;
    container.remove();
    return height;
  },
} satisfies Record<string, () => () => unknown>;

const COUNT_REFERENCE_RUNS = 20;
const COUNT_REFERENCE_WARMUP_RUNS = 10; // The layout reference takes about 7 to reach its speed

/**
 * How many times a run repeats each reference, to take 10 ms or more, as results are uploaded to
 * the hundredth. Changing one changes its timing, so it then needs a new name.
 */
const REFERENCE_REPEATS: Record<keyof typeof BROWSER_REFERENCE_BENCHMARKS, number> = {
  "reference/float-math": 600,
  "reference/struct-copies": 600,
  "reference/allocations": 1000,
  "reference/sort": 25,
  "reference/dom-layout": 10,
};

/** Time the reference benchmarks in `page`, which must be blank, and format them for upload */
export async function measureReferences(page: Page): Promise<BenchmarkResultForUpload[]> {
  const results: BenchmarkResultForUpload[] = [];

  for (const [name, repeats] of Object.entries(REFERENCE_REPEATS)) {
    const prepare = BROWSER_REFERENCE_BENCHMARKS[name as keyof typeof REFERENCE_REPEATS];
    const run = await page.evaluateHandle<() => unknown>(prepare);

    const time = () =>
      page.evaluate(
        ({ run, repeats }) => {
          // Keeps each result, so that V8 can't leave out the work behind it
          const kept = window as { referenceResult?: unknown };
          const start = performance.now();
          for (let i = 0; i < repeats; i++) kept.referenceResult = run();
          return performance.now() - start;
        },
        { run, repeats },
      );

    const result = await doBenchmarkTimeMeasurements(
      COUNT_REFERENCE_RUNS,
      name,
      time,
      COUNT_REFERENCE_WARMUP_RUNS,
    );
    results.push(formatTimeBenchmarkResultForUpload(result));
  }

  return results;
}
