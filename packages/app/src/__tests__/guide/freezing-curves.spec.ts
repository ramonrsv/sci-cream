import { expect, type Page } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's Freezing Curves page, `content/docs/guide/freezing-curves.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/** The calculator page's recipes, the editor back on Recipe. Returns the panel. */
async function loadRecipes(page: Page, browserName: string) {
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
  await clearFocusAndHover(page);
  return page.locator("#fpd-graph-panel");
}

/** One of the chart's marks, by its `data-mark` */
function mark(page: Page, name: string) {
  return page.getByTestId("freezing-curves-chart").locator(`[data-mark="${name}"]`);
}

guideShot("panel", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName);

  return {
    name: ["freezing-curves", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-caption") },
      {
        label: "B",
        target: panel.getByTestId("fpd-range-focus").locator(".."),
        placement: "top-right",
      },
      { label: "C", target: mark(page, "serving-band-label"), placement: "left" },
      { label: "D", target: mark(page, "serve-labels"), placement: "right" },
      { label: "E", target: mark(page, "draw-label").locator("text"), placement: "right" },
      { label: "F", target: panel.getByTestId("freezing-curves-at"), placement: "top-right" },
    ],
    padding: 16,
  };
});

guideShot("full", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName);
  await panel.getByTestId("fpd-range-full").click();
  // Read the curves at -14°C, four degrees warmer than the home freezer's -18°C, by the arrow keys
  // from -18°C. The readout goes with the chart's focus, so the shot keeps it, less its ring.
  const chart = page.getByTestId("freezing-curves-chart");
  await chart.focus();
  for (let i = 0; i < 8; i++) await chart.press("ArrowUp");
  await page.addStyleTag({
    content: '[data-testid="freezing-curves-chart"]:focus-visible { box-shadow: none !important }',
  });
  await expect(panel.getByTestId("freezing-curves-at")).toContainText("-14");

  return {
    name: ["freezing-curves", "full"],
    frame: panel,
    keepFocus: true,
    callouts: [
      { label: "A", target: panel.getByTestId("fpd-range-full"), placement: "top-right" },
      { label: "B", target: mark(page, "freezing-label").locator("text"), placement: "right" },
      { label: "C", target: mark(page, "readout").locator("rect"), placement: "right" },
      { label: "D", target: panel.getByTestId("freezing-curves-at"), placement: "top-right" },
    ],
    padding: 16,
  };
});
