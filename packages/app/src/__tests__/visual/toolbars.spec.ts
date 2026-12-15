import { test, expect } from "@playwright/test";

import {
  DeltaToggle,
  DELTA_TOGGLE_SHORT_LABELS,
} from "@/app/_elements/selects/delta-toggle-select";
import { QtyToggle, QTY_TOGGLE_SHORT_LABELS } from "@/app/_elements/selects/qty-toggle-select";

import { RecipeID } from "@/__tests__/assets";
import { VIEWPORTS } from "@/__tests__/visual/assets";
import {
  setPropertiesPanelDeltaToggle,
  setPropertiesPanelQtyToggle,
  setCompositionBreakdownPanelRecipe,
  setCompositionBreakdownPanelQtyToggle,
  goToPageAndWaitFor,
  goToPageAndPasteRecipes,
  selectRecipeByName,
  showRecipePropertiesAsTable,
  presetBalancingSelection,
  locateBalancingRowByKeyAndExpectVisible,
  selectBalancingKeyFilterCustom,
} from "@/__tests__/e2e/util";
import { PropKey } from "@workspace/sci-cream";

test.describe("Visual Regression: Toolbars, Space Constraints", () => {
  for (const { name, viewport, screenshot, hasTouch } of VIEWPORTS) {
    // A describe per viewport so `test.use` can emulate its touch input (gating `hover:` styles).
    test.describe(name, () => {
      test.use({ hasTouch });

      test("toolbar overflow - calculator - recipe editor", async ({ page }) => {
        await page.setViewportSize(viewport);

        await goToPageAndWaitFor(page, "/calculator");

        const toolbar = page.locator("#recipe-editor-panel .toolbar");
        await expect
          .soft(toolbar)
          .toHaveScreenshot(`toolbar-calculator-recipe-editor-${screenshot}.png`);
      });

      test("toolbar overflow - calculator - properties view", async ({ page, browserName }) => {
        await page.setViewportSize(viewport);

        // Paste two recipes so the references can be compared, then pick the settings with the
        // longest caption: "grams in the mix, absolute difference vs each reference"
        await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
        await setPropertiesPanelQtyToggle(page, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity]);
        await setPropertiesPanelDeltaToggle(page, DELTA_TOGGLE_SHORT_LABELS[DeltaToggle.Absolute]);

        const toolbar = page.locator("#properties-panel .toolbar");
        await expect
          .soft(toolbar)
          .toHaveScreenshot(`toolbar-calculator-properties-view-${screenshot}.png`);
      });

      test("toolbar overflow - recipes - properties view", async ({ page }) => {
        await page.setViewportSize(viewport);
        await goToPageAndWaitFor(page, "/recipes");
        await selectRecipeByName(page, "Standard Base");
        await showRecipePropertiesAsTable(page);

        // A recipe's page has no references, so its longest caption is "grams in the mix"
        await setPropertiesPanelQtyToggle(page, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity]);

        const toolbar = page.locator("#properties-view .toolbar");
        await expect
          .soft(toolbar)
          .toHaveScreenshot(`toolbar-recipes-properties-view-${screenshot}.png`);
      });

      test("toolbar overflow - calculator - composition breakdown view", async ({
        page,
        browserName,
      }) => {
        await page.setViewportSize(viewport);

        // Longest caption: reference in the longest units, "Ref A, g per 100 g of each ingredient"
        await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
        await setCompositionBreakdownPanelRecipe(page, "Ref A");
        await setCompositionBreakdownPanelQtyToggle(
          page,
          QTY_TOGGLE_SHORT_LABELS[QtyToggle.Composition],
        );

        const toolbar = page.locator("#composition-breakdown-panel .toolbar");
        await expect
          .soft(toolbar)
          .toHaveScreenshot(`toolbar-calculator-composition-breakdown-view-${screenshot}.png`);
      });

      test("toolbar overflow - calculator - balancing view", async ({ page, browserName }) => {
        await page.setViewportSize(viewport);

        const TOTAL_SOLIDS = PropKey.TotalSolids;
        const SUCRALOSE = PropKey.Sucralose;

        await presetBalancingSelection(page, [TOTAL_SOLIDS, SUCRALOSE]);

        // Paste two recipes to ensure that the fill-targets-from-ref buttons are visible
        await goToPageAndPasteRecipes(page, browserName, [
          RecipeID.Main,
          RecipeID.RefA,
          RecipeID.RefB,
        ]);

        // Select the "Custom" key filter so the preset selection shows
        await selectBalancingKeyFilterCustom(page);

        // Set targets to cause error and warnings so that the popup buttons are visible
        let card = await locateBalancingRowByKeyAndExpectVisible(page, TOTAL_SOLIDS);
        let input = card.getByTestId(`balancing-row-${TOTAL_SOLIDS}-target`);
        await input.fill("-2");
        card = await locateBalancingRowByKeyAndExpectVisible(page, SUCRALOSE);
        input = card.getByTestId(`balancing-row-${SUCRALOSE}-target`);
        await input.fill("2");

        const toolbar = page.locator("#balancing-panel .toolbar");
        await expect
          .soft(toolbar)
          .toHaveScreenshot(`toolbar-calculator-balancing-view-${screenshot}.png`);
      });
    });
  }
});
