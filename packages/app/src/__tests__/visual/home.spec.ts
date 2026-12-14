import { test, expect } from "@playwright/test";

import { goToPageAndWaitFor } from "../e2e/util";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";
import { releaseListMask, setViewportHeightForAllAppContentScreenshot } from "./util";

/**
 * Visual coverage for the home page, in both themes, and on a phone.
 *
 * The figure is the calculator's `FpdGraph`, whose canvas animation the project's `reducedMotion`
 * turns off, as for the calculator's own shots.
 *
 * The release list is masked whole: its versions and dates change with every release, as the
 * docs pages' badge rows do. The figure and the data counts change only with the crate's data,
 * which is a change to the page worth reviewing.
 */

/** The home page. */
const HOME = "/";

test.describe("Visual Regression: Home", () => {
  for (const dark of [false, true]) {
    test(`home${dark ? " - dark" : ""}`, async ({ page }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndWaitFor(page, HOME);
      // The app shell is `h-screen`, so `fullPage` would capture only the first screen
      await setViewportHeightForAllAppContentScreenshot(page);
      await expect
        .soft(page)
        .toHaveScreenshot(`home${dark ? "-dark" : ""}.png`, { mask: releaseListMask(page) });
    });
  }

  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    test("home, mobile", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await goToPageAndWaitFor(page, HOME);
      await setViewportHeightForAllAppContentScreenshot(page);
      await expect.soft(page).toHaveScreenshot("home-mobile.png", { mask: releaseListMask(page) });
    });
  });
});
