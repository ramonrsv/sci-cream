import { test, expect, type Locator } from "@playwright/test";

import { ChartRange } from "@/app/_components/fpd-graph-panel";
import { verifyDefined } from "@/lib/util";

import { RecipeID } from "@/__tests__/assets";
import { fillRecipeAndWaitForUpdate, goToPageAndWaitFor } from "@/__tests__/e2e/util";

/** A locator's rendered width (px) */
async function widthOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  verifyDefined(box, "locator has no bounding box");
  return box.width;
}

// Wide enough for the table's readout column, which a narrow panel folds into a line per row
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await goToPageAndWaitFor(page, "/calculator");
  await fillRecipeAndWaitForUpdate(page, RecipeID.Main);
});

test.describe("Freezing curves table", () => {
  test("keeps the readout column's width as the ice share gains a digit", async ({ page }) => {
    const panel = page.locator("#fpd-graph-panel");
    await panel.getByTestId(`fpd-range-${ChartRange.Full}`).click();
    const chart = panel.getByTestId("freezing-curves-chart");
    const header = panel.getByTestId("freezing-curves-at");
    const cell = panel.getByTestId(/^freezing-curves-row-/).locator("td:last-child");

    // At the default -18°C, ice is in two digits: the widest reading
    await expect(cell).toContainText(/\d{2}% of mix is ice/);
    const width = await widthOf(header);

    // At the chart's top, 0°C, the mix hasn't begun to freeze: the narrowest reading
    await chart.hover({ position: { x: 10, y: 1 } });
    await expect(cell).toContainText(/(?<!\d)0% of mix is ice/);
    expect(await widthOf(header)).toBe(width);
  });
});
