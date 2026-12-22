import { test, expect, Page } from "@playwright/test";

import {
  clearFocusAndHover,
  goToPageAndWaitFor,
  setTheme,
  startEditingLayout,
} from "@/__tests__/e2e/util";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "@/__tests__/visual/assets";

/**
 * Open the calculator in the given theme and start editing its layout, then wait for the hint and
 * drop the focus ring and hover that pressing Edit layout leaves behind. The theme is set first,
 * because Display settings closes on Escape, which would otherwise also end editing.
 */
async function openCalculatorEditingLayout(page: Page, theme: "Light" | "Dark") {
  await goToPageAndWaitFor(page, "/calculator");
  await setTheme(page, theme);
  await startEditingLayout(page);
  await expect(page.locator("#layout-edit-hint")).toBeVisible();
  await clearFocusAndHover(page);
}

/**
 * Check that the first panel's editing outline is drawn inside the panel, and that the panel
 * itself starts below the header and right of the sidebar, so neither can cover the outline.
 */
async function expectOutlineClearOfHeaderAndSidebar(page: Page) {
  const panel = page.locator(".layout-editing .grid-component").first();
  await expect(panel).toHaveCSS("outline-style", "dashed");
  await expect(panel).toHaveCSS("outline-offset", "-2px");

  const panelBox = (await panel.boundingBox())!;
  const headerBox = (await page.locator("#header").boundingBox())!;
  const sidebarBox = (await page.locator("#sidebar").boundingBox())!;
  expect(panelBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height);
  expect(panelBox.x).toBeGreaterThanOrEqual(sidebarBox.x + sidebarBox.width);
}

test.describe("Visual Regression: Calculator Layout Editing", () => {
  for (const theme of ["Light", "Dark"] as const) {
    test(`calculator while editing the layout, ${theme.toLowerCase()}`, async ({ page }) => {
      await openCalculatorEditingLayout(page, theme);
      await expectOutlineClearOfHeaderAndSidebar(page);

      await expect
        .soft(page)
        .toHaveScreenshot(`calculator-layout-editing-${theme.toLowerCase()}.png`);
    });
  }

  test("header while editing the layout", async ({ page }) => {
    await openCalculatorEditingLayout(page, "Light");

    await expect.soft(page.locator("#header")).toHaveScreenshot("header-layout-editing.png");
  });
});

test.describe("Visual Regression: Calculator Layout Editing, Mobile", () => {
  // Emulate touch so the header renders its hamburger and the phone's icon-only buttons, as in
  // `navbar.spec.ts`; the visual project is Desktop Chrome (a mouse) otherwise.
  test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
  });

  test("header while editing the layout", async ({ page }) => {
    await openCalculatorEditingLayout(page, "Light");

    // Every header button stays inside the screen, Sign in included, on one line
    const header = page.locator("#header");
    const headerBox = (await header.boundingBox())!;
    const signInBox = (await page.locator("#sign-in-button").boundingBox())!;
    expect(signInBox.x + signInBox.width).toBeLessThanOrEqual(headerBox.x + headerBox.width);

    await expect.soft(header).toHaveScreenshot("header-layout-editing-mobile.png");
  });

  test("calculator while editing the layout", async ({ page }) => {
    await openCalculatorEditingLayout(page, "Light");
    await expectOutlineClearOfHeaderAndSidebar(page);

    await expect.soft(page).toHaveScreenshot("calculator-layout-editing-mobile.png");
  });
});
