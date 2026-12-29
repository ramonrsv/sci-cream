import { expect, type Page } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
  setCompositionBreakdownPanelKeyFilter,
  setCompositionBreakdownPanelRecipe,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";

/** Shots for the guide's Breakdown page, `content/docs/guide/breakdown.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/** The open settings behind a panel's gear. */
const OPEN_SETTINGS = '[data-testid="panel-settings-panel"]';

/**
 * The calculator page's recipes, with Breakdown on `slot` and its own default properties: pasting
 * leaves it on the last slot filled, showing every property. Returns the panel.
 */
async function loadRecipes(page: Page, browserName: string, slot: string) {
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
  await setCompositionBreakdownPanelRecipe(page, slot);
  await setCompositionBreakdownPanelKeyFilter(page, KeyFilter.Active);
  await clearFocusAndHover(page);
  return page.locator("#composition-breakdown-panel");
}

guideShot("panel", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName, "Recipe");
  const rows = panel.locator("tbody tr");
  const filled = await rows.evaluateAll(
    (trs) => trs.filter((tr) => (tr as HTMLElement).innerText.trim() !== "").length,
  );
  const cream = rows.nth(1).locator("td");

  // Cut to the recipe's rows, as a panel resized to fit them: the table fills its height with
  // blank rows, which would take half the image
  const fit = await panel.evaluate((el, n) => {
    const table = el.querySelector("table")!;
    const head = table.tHead!.getBoundingClientRect();
    const row = table.tBodies[0].rows[0].getBoundingClientRect();
    const top = el.getBoundingClientRect().top;
    return Math.ceil(head.bottom - top + n * row.height + 2);
  }, filled);
  await panel.evaluate((el, height) => (el.style.height = `${height}px`), fit);
  await expect(rows).toHaveCount(filled);

  return {
    name: ["breakdown", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      {
        label: "B",
        target: panel.locator("thead tr").nth(1).locator("td").first(),
        placement: "left",
      },
      { label: "C", target: rows.nth(2).locator("td").first(), placement: "left" },
      { label: "D", target: panel.locator("thead th").nth(1), placement: "top-right" },
      { label: "E", target: cream.nth(4), placement: "bottom-right" },
    ],
    padding: 16,
  };
});

guideShot("reference", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName, "Ref A");
  await panel.getByTestId("panel-settings-button").click();
  const settings = page.locator(OPEN_SETTINGS);

  return {
    name: ["breakdown", "reference"],
    frame: panel.getByTestId("panel-header"),
    include: [settings],
    callouts: [
      { label: "A", target: settings.getByLabel("Recipe slot"), placement: "right" },
      { label: "B", target: panel.getByTestId("panel-settings-button"), placement: "bottom-left" },
      { label: "C", target: panel.getByTestId("panel-caption"), placement: "top-right" },
    ],
    padding: 16,
  };
});
