import { test, expect, Page } from "@playwright/test";

import {
  clearFocusAndHover,
  goToPageAndWaitFor,
  setTheme,
  startEditingLayout,
} from "@/__tests__/e2e/util";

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
