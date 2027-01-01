import { type Page } from "@playwright/test";

import { PropKey } from "@workspace/sci-cream";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
  presetBalancingTargets,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's Compare page, `content/docs/guide/compare.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/** Targets for a few of the chart's properties, as Balancing would hold them. */
const TARGETS: Record<string, number> = {
  [PropKey.TotalSolids]: 40,
  [PropKey.MSNF]: 11,
  [PropKey.TotalFats]: 16,
};

/** The calculator page's recipes, with targets for a few properties. Returns the panel. */
async function loadRecipes(page: Page, browserName: string) {
  await page.setViewportSize(VIEWPORT);
  await presetBalancingTargets(page, TARGETS);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
  await clearFocusAndHover(page);
  return page.locator("#properties-chart-panel");
}

/** A property's column on the chart, by its key. */
function prop(page: Page, propKey: PropKey) {
  return page.locator(`[data-testid="properties-chart-prop"][data-key="${propKey}"]`);
}

guideShot("panel", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName);
  // Pick MSNF, below its target, for the readout; the pick holds while the chart has focus
  const msnf = prop(page, PropKey.MSNF);
  await msnf.locator('[data-part="hit"]').click();

  return {
    name: ["compare", "panel"],
    frame: panel,
    keepFocus: true,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      { label: "B", target: msnf.locator('[data-part="bar"]'), placement: "bottom-right" },
      {
        label: "C",
        target: prop(page, PropKey.YolkSolids).locator('[data-part="ref"]').first(),
        placement: "right",
        outline: "none",
      },
      {
        label: "D",
        target: msnf.locator('[data-part="target"]'),
        placement: "right",
        outline: "none",
      },
      {
        label: "E",
        target: prop(page, PropKey.TotalFats).locator('[data-part="ideal"]'),
        placement: "top-right",
      },
      { label: "F", target: panel.getByTestId("properties-chart-legend"), placement: "left" },
    ],
    padding: 16,
  };
});
