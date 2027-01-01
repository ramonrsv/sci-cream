import { test, expect } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  goToPageAndPasteRecipes,
  showCalculatorPanel,
} from "@/__tests__/e2e/util";
import { CALCULATOR_TAB_PANELS } from "@/lib/calculator-tab";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";

/** The Recipe tab is the calculator page's phone shot in `layout.spec.ts`, so it isn't here. */
const PANELS = Object.values(CALCULATOR_TAB_PANELS)
  .flat()
  .filter(({ value }) => value !== "recipe");

test.describe("Visual Regression: Calculator Tabs, Mobile", () => {
  test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
  });

  for (const { value, label } of PANELS) {
    test(`${label} panel`, async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
      await showCalculatorPanel(page, value);
      await clearFocusAndHover(page);

      await expect.soft(page).toHaveScreenshot(`calculator-tab-${value}.png`);
    });
  }

  test("Freezing Curves panel, dark", async ({ page, browserName }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
    await showCalculatorPanel(page, "fpd-graph");
    await clearFocusAndHover(page);

    await expect.soft(page).toHaveScreenshot("calculator-tab-fpd-graph-dark.png");
  });
});
