import { defineConfig, devices } from "@playwright/test";

import "dotenv/config";

import { GUIDE_SCREENSHOT_SCALE, GUIDE_SCREENSHOTS_SRC } from "./src/lib/guide-screenshots";

const PORT = process.env.PORT || "3000";

/* WebKit runs the recipe-fill tests at 2-4x Chromium's time, near the 30 s default on CI. */
const WEBKIT_TIMEOUT = 60 * 1000;

// See https://playwright.dev/docs/test-configuration.
export default defineConfig({
  testDir: "./src/__tests__/e2e",
  fullyParallel: process.env.CI ? false : true /* Opt out of parallel test on CI. */,
  forbidOnly: !!process.env.CI /* Fail CI build if test.only was left in the source code. */,
  retries: process.env.CI ? 2 : 0 /* Retry on CI only */,
  workers: process.env.CI ? 1 : undefined /* Opt out of parallel tests on CI. */,

  /* See https://playwright.dev/docs/test-reporters */
  reporter: [["list"], ["html", { open: "never" }]],

  /* See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    baseURL: `http://localhost:${PORT}` /* Base URL to use in `await page.goto('')` */,
    trace: "on-first-retry" /* See https://playwright.dev/docs/trace-viewer */,
  },

  projects: [
    /* Test against desktop browsers. */
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, timeout: WEBKIT_TIMEOUT },

    /* Test against mobile viewports. */
    { name: "mobile-chrome", use: { ...devices["Pixel 5"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 12"] }, timeout: WEBKIT_TIMEOUT },

    /* Test against branded browsers. */
    // { name: "google-chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    // { name: "microsoft-edge", use: { ...devices["Desktop Edge"], channel: "msedge" } },

    /* Benchmarking project */
    {
      name: "benches",
      testDir: "./src/__benches__/e2e",
      use: {
        ...devices["Desktop Chrome"],
        // Else `performance.memory` is rounded and seldom updated, so it misses allocations
        launchOptions: { args: ["--enable-precise-memory-info"] },
        // Else a blocked click retries silently until the long bench timeouts, retries included
        actionTimeout: 30 * 1000,
      },
      fullyParallel: false /* Disable parallel tests for benchmarks */,
      workers: 1 /* Single worker to avoid interference */,
    },

    /* Visual regression testing. `reducedMotion` disables Chart.js canvas animations (which
       Playwright's screenshot animation-freezing can't touch) so snapshots are deterministic.

       A pixel differs once its YIQ distance passes `35215 * threshold²`, so the 0.2 default
       admits 1408, enough to pass the blue-500 → blue-400 recolour at 572; 0.1 admits 352. */
    {
      name: "visual",
      testDir: "./src/__tests__/visual",
      use: { ...devices["Desktop Chrome"], contextOptions: { reducedMotion: "reduce" } },
      expect: { toHaveScreenshot: { threshold: 0.1 }, toMatchSnapshot: { threshold: 0.1 } },
    },

    /* The user guide's screenshots, written into `public/`, where the docs pages serve them from,
       rather than beside the spec. Otherwise set up as `visual`, but at a high-DPI scale, which
       each capture keeps with `scale: "device"`; see `src/__tests__/guide/shot.ts`. */
    {
      name: "guide",
      testDir: "./src/__tests__/guide",
      use: {
        ...devices["Desktop Chrome"],
        deviceScaleFactor: GUIDE_SCREENSHOT_SCALE,
        contextOptions: { reducedMotion: "reduce" },
      },
      expect: {
        toHaveScreenshot: {
          threshold: 0.1,
          pathTemplate: `public${GUIDE_SCREENSHOTS_SRC}{arg}{ext}`,
        },
      },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    command: `pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
