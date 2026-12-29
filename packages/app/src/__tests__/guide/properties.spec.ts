import { expect, type Page } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's Properties page, `content/docs/guide/properties.md`. */

/**
 * Wide enough for the calculator's default layout to give Properties room for every column, a delta
 * after each reference included, with no sideways scroll; at 1280 the last delta column is cut.
 */
const VIEWPORT = { width: 1536, height: 2000 };

/** The row of the table whose property is named `name`, its first such row when grouped. */
function row(panel: ReturnType<Page["locator"]>, name: string) {
  return panel
    .locator("tbody tr")
    .filter({ has: panel.page().getByRole("cell", { name, exact: true }) })
    .first();
}

guideShot("panel", async ({ page, browserName }) => {
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
  await clearFocusAndHover(page);

  const panel = page.locator("#properties-panel");
  const pane = panel.getByTestId("properties-table-pane");
  // Every column fits, so the panel shows the whole of each row
  expect(await pane.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);

  const heads = panel.locator("thead th");
  const cocoa = row(panel, "Cocoa Solids").locator("td");

  return {
    name: ["properties", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      { label: "B", target: panel.getByTestId("panel-caption"), placement: "top-right" },
      { label: "C", target: heads.nth(1), placement: "bottom-left" },
      { label: "D", target: heads.nth(3), placement: "bottom-left" },
      { label: "E", target: row(panel, "Milk Solids").locator("td").first(), placement: "left" },
      { label: "F", target: cocoa.nth(3), placement: "right" },
    ],
    padding: 16,
  };
});
