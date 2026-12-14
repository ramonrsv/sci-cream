import { test, expect, type Page } from "@playwright/test";

import { goToPageAndWaitFor, waitForHydration } from "../e2e/util";
import { VIEWPORT_DESKTOP_1440P_FULL, VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";

/**
 * Visual coverage for the API docs, rustdoc's pages in the app's frame, in both themes.
 *
 * One page, `Recipe`'s: its sidebar, signature, fields, and links show rustdoc's look, and its docs
 * change rarely. Viewport shots, as the page scrolls within its frame. Rustdoc's look is its own,
 * so a toolchain update can call for new shots, as can an edit to `Recipe`'s docs.
 *
 * The theme comes from `emulateMedia`: `next-themes` runs with the system's, and the frame's head
 * script leaves rustdoc on it too.
 */

const RECIPE = "/rustdoc/sci_cream/recipe/struct.Recipe.html";

/** The frame the docs' page shows in. */
function docs(page: Page) {
  return page.frameLocator('iframe[title="API documentation"]');
}

/** Load the docs' page at `url`, its frame's page loaded, fonts included. */
async function goToDocs(page: Page, url: string) {
  await goToPageAndWaitFor(page, url);
  await waitForHydration(page);
  await expect(docs(page).locator("h1")).toBeVisible();
  await docs(page)
    .locator("html")
    .evaluate(async () => {
      await document.fonts.ready;
    });
}

/** Shoot the viewport, the crate's version masked, as it changes with every release. */
async function shoot(page: Page, name: string) {
  await expect.soft(page).toHaveScreenshot(name, { mask: [docs(page).locator(".version")] });
}

test.describe("Visual Regression: API docs", () => {
  for (const dark of [false, true]) {
    test(`struct page${dark ? " - dark" : ""}`, async ({ page }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToDocs(page, RECIPE);

      await shoot(page, `rustdoc-struct${dark ? "-dark" : ""}.png`);
    });
  }

  /** The app's header above rustdoc's own top bar, which replaces its sidebar on a phone. */
  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    for (const dark of [false, true]) {
      test(`struct page${dark ? " - dark" : ""}`, async ({ page }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
        await goToDocs(page, RECIPE);

        await shoot(page, `rustdoc-struct-mobile${dark ? "-dark" : ""}.png`);
      });
    }
  });

  /**
   * Rustdoc's own widescreen layout: its sidebar and width-capped content kept to the left, the
   * spare width to their right, rather than centered as the app's pages are. Its script sizes a
   * dragged sidebar from the window's left edge, so centering both would break resizing it.
   *
   * @todo Consider adjusting this to center rustdoc's content _and_ sidebar, similar to the app.
   */
  test.describe("widescreen", () => {
    for (const dark of [false, true]) {
      test(`struct page${dark ? " - dark" : ""}`, async ({ page }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        await page.setViewportSize(VIEWPORT_DESKTOP_1440P_FULL.viewport);
        await goToDocs(page, RECIPE);

        await shoot(page, `rustdoc-struct-widescreen${dark ? "-dark" : ""}.png`);
      });
    }
  });
});
