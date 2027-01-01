import { test, expect, type Browser, type Page } from "@playwright/test";

import type { Metric } from "@/app/_elements/web-vitals";
import { HYDRATION_MARK } from "@/lib/app-shell";
import { sleep_ms } from "@/lib/util";

import { parkCursor } from "@/__tests__/e2e/util";

import {
  BenchmarkResultForUpload,
  analyzeMeasurements,
  formatWebVitalResultForUpload,
  writeBenchmarkResultsToFile,
} from "@/__benches__/util";
import { measureReferences } from "@/__benches__/e2e/reference";

declare global {
  interface Window {
    __webVitals: Record<string, Metric>;
  }
}

const OUTPUT_FILENAME = "bench_output_web_vitals.json";

const COUNT_RUNS = 10; // Recorded page-load cycles per metric (warmup runs are extra and dropped)
const WARMUP_RUNS = 1; // Leading cold loads discarded before recording, to prime caches/JIT/server

/** Pages also loaded cold: the calculator, which needs the WASM, and a post, which doesn't */
const COLD_PAGES = [
  { path: "/calculator", label: "/calculator" },
  { path: "/blog/2026-04-27-welcome", label: "/blog/[slug]" },
];
const COUNT_COLD_RUNS = 3; // Few suffice, since the throttled network takes most of each load

/** Lighthouse's slow 4G: 150 ms of latency, 1.6 Mbps down, and 750 Kbps up, in bytes per second */
const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: 1_600_000 / 8,
  uploadThroughput: 750_000 / 8,
};

/** Name of the cold loads' size metric, in KB */
const DOWNLOADED = "Downloaded";

// CLS is a unitless cumulative layout-shift score, and the download a size; every other metric we
// track is a millisecond timing. CLS values are small, so its score gets more decimal places.
const SCORE_METRICS = new Set(["CLS"]);

/** Resolve the upload unit and value precision for a metric by name */
function metricUnitAndDecimals(name: string): {
  unit: string;
  decimalsForUpload: number;
  decimalsForDisplay: number;
} {
  if (name === DOWNLOADED) return { unit: "KB", decimalsForUpload: 2, decimalsForDisplay: 0 };
  return SCORE_METRICS.has(name)
    ? { unit: "score", decimalsForUpload: 3, decimalsForDisplay: 2 }
    : { unit: "ms", decimalsForUpload: 2, decimalsForDisplay: 0 };
}

// Full names for the acronym web-vitals; Navigation Timing / hydration metrics are already long
const METRIC_EXPANSIONS: Record<string, string> = {
  CLS: "Cumulative Layout Shift",
  FCP: "First Contentful Paint",
  FID: "First Input Delay",
  INP: "Interaction to Next Paint",
  LCP: "Largest Contentful Paint",
  TTFB: "Time to First Byte",
};

/** Console label for a metric: acronyms get their full name appended, others pass through */
function displayName(name: string): string {
  const expansion = METRIC_EXPANSIONS[name];
  return expansion ? `${name} (${expansion})` : name;
}

/**
 * Load the calculator, exercise it, and return all tracked timing values for one page load
 *
 * Merges three sources: `useReportWebVitals` (`window.__webVitals`), Navigation Timing, and the
 * app's `HYDRATION_MARK`. The click generates INP and finalizes LCP; the forced visibility-hidden
 * flush makes web-vitals emit the page-hide metrics (CLS, INP, LCP). Values are read in-browser
 * to avoid serializing each `Metric`'s non-serializable `entries`.
 */
async function collectMetrics(page: Page): Promise<Record<string, number>> {
  await page.goto("/calculator");
  await page.waitForLoadState("networkidle");
  await page.waitForLoadState("load");

  // The cursor may rest on the sidebar's hover zone, whose peek drawer would cover the heading
  await parkCursor(page);

  // Interact to generate INP and finalize LCP.
  await page.getByRole("heading", { name: "Calculator" }).click();
  await sleep_ms(500);

  // Force a page-hide so web-vitals flushes the page-hide metrics (CLS, INP, LCP) before we read.
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await sleep_ms(500);

  return page.evaluate((hydrationMark) => {
    const out: Record<string, number> = {};
    for (const [name, metric] of Object.entries(window.__webVitals || {})) out[name] = metric.value;

    const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (nav) {
      out["DOM Interactive"] = nav.domInteractive;
      out["DOM Content Loaded"] = nav.domContentLoadedEventEnd;
      out["Load Event End"] = nav.loadEventEnd;
    }

    const [hydration] = performance.getEntriesByName(hydrationMark);
    if (hydration) out["App Hydration (approx)"] = hydration.startTime;

    return out;
  }, HYDRATION_MARK);
}

/**
 * Load `path` over {@link SLOW_4G} with an empty cache, and return the load's timings and size
 *
 * What a first visit waits for, which `collectMetrics`'s loads, warm and unthrottled, can't show.
 * The size counts every response until the network goes quiet, prefetches and any `.wasm` included.
 */
async function collectColdMetrics(browser: Browser, path: string): Promise<Record<string, number>> {
  // Each context has a cache of its own, which starts empty
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", SLOW_4G);

    let downloadedBytes = 0;
    cdp.on("Network.loadingFinished", ({ encodedDataLength }) => {
      downloadedBytes += encodedDataLength;
    });

    await page.goto(path, { waitUntil: "networkidle" });

    const timings = await page.evaluate(async (hydrationMark) => {
      const lcp = await new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          resolve(entries[entries.length - 1].startTime);
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      const [hydration] = performance.getEntriesByName(hydrationMark);
      return { LCP: lcp, "App Hydration (approx)": hydration.startTime };
    }, HYDRATION_MARK);

    return { ...timings, [DOWNLOADED]: downloadedBytes / 1024 };
  } finally {
    await context.close();
  }
}

/** Append each of `metrics` to its samples in `samples` */
function addSamples(samples: Map<string, number[]>, metrics: Record<string, number>) {
  for (const [name, value] of Object.entries(metrics)) {
    const values = samples.get(name) ?? [];
    values.push(value);
    samples.set(name, values);
  }
}

/** Log each metric's [min, central, max], and return them for upload, named with `prefix` */
function summarizeSamples(samples: Map<string, number[]>, prefix = ""): BenchmarkResultForUpload[] {
  return [...samples]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([metric, values]) => {
      const { central, min, max, spread } = analyzeMeasurements(values);
      const { unit, decimalsForUpload, decimalsForDisplay } = metricUnitAndDecimals(metric);

      const fmt = (v: number) => v.toFixed(decimalsForDisplay).padStart(6);
      const label = (prefix + displayName(metric)).padEnd(49);
      console.log(`  ${label} [${fmt(min)}, ${fmt(central)}, ${fmt(max)}] ${unit}`);

      return formatWebVitalResultForUpload(
        { name: prefix + metric, central, spread },
        unit,
        decimalsForUpload,
      );
    });
}

// "Web Vitals" in this title is what the bench scripts' `--grep` / `--grep-invert` split matches,
// so `bench:web-vitals` runs this in its own track-only CI job, separate from `bench:e2e`.
test.describe("Web Vitals Benchmarks", () => {
  // Serial, so a retry reruns every test, and the one results file they share is always whole
  test.describe.configure({ mode: "serial" });

  const results: BenchmarkResultForUpload[] = [];

  test.afterAll(() => writeBenchmarkResultsToFile(results, OUTPUT_FILENAME));

  // This suite's own, as its CI job runs on a different machine from that of `bench:e2e`
  test("should time code that never changes", async ({ page }) => {
    results.push(...(await measureReferences(page)));
  });

  test("should track web vitals values", async ({ page }) => {
    test.setTimeout(5 * 60 * 1000);

    const samples = new Map<string, number[]>();

    for (let i = 0; i < WARMUP_RUNS + COUNT_RUNS; i++) {
      const metrics = await collectMetrics(page);
      if (i >= WARMUP_RUNS) addSamples(samples, metrics);
    }

    // Fail loudly rather than upload an empty file if web-vitals reporting silently breaks.
    expect(samples.size, "no web vitals were captured").toBeGreaterThan(0);

    console.log(`Web Vitals — ${COUNT_RUNS} runs each (+${WARMUP_RUNS} warmup), [min, avg, max]:`);
    results.push(...summarizeSamples(samples));
  });

  test("should track cold loads over a slow network", async ({ browser, page }) => {
    test.setTimeout(5 * 60 * 1000);

    console.log(`Cold loads over slow 4G — ${COUNT_COLD_RUNS} runs each, [min, median, max]:`);

    for (const { path, label } of COLD_PAGES) {
      await page.goto(path); // Unthrottled, to prime the server, not the cold contexts' caches

      const samples = new Map<string, number[]>();
      for (let i = 0; i < COUNT_COLD_RUNS; i++) {
        addSamples(samples, await collectColdMetrics(browser, path));
      }
      results.push(...summarizeSamples(samples, `Cold ${label} `));
    }
  });
});
