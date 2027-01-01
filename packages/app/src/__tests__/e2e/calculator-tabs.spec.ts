import { devices, expect, test, type Page } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  fillRecipeAndWaitForUpdate,
  getCalculatorTab,
  getCalculatorTabSwitch,
  getEditLayoutButton,
  getIngredientQtyInputAtIdx,
  goToPageAndWaitFor,
  navigateViaSidebar,
  showCalculatorPanel,
  showSidebarItems,
  waitForHydration,
} from "@/__tests__/e2e/util";
import type { GridPanelId } from "@/lib/calculator-grid";
import { CalculatorTab } from "@/lib/calculator-tab";

/** The calculator on a phone, where its panels take turns in tabs. */

const { viewport, hasTouch } = devices["Pixel 5"];
test.use({ viewport, hasTouch });

/** The element id of each panel */
const PANEL_ELEMENT_IDS: Record<GridPanelId, string> = {
  recipe: "recipe-editor-panel",
  overview: "properties-overview-panel",
  balancing: "balancing-panel",
  "props-chart": "properties-chart-panel",
  "fpd-graph": "fpd-graph-panel",
  properties: "properties-panel",
  composition: "composition-breakdown-panel",
};

/** Check that `panel` is the one shown, whole on the screen, with nothing to scroll around it. */
async function expectOnlyPanelShown(page: Page, panel: GridPanelId) {
  for (const [id, elementId] of Object.entries(PANEL_ELEMENT_IDS)) {
    const element = page.locator(`#${elementId}`);
    if (id === panel) await expect(element).toBeInViewport({ ratio: 0.99 });
    else await expect(element).toBeHidden();
  }
  // Polled, as the page takes a moment to fit when the screen turns
  const content = page.locator("#app-content");
  await expect.poll(() => content.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
}

test.describe("The calculator's tabs on a phone", () => {
  test("each tab fills the screen with its panel, and there is no layout to edit", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await expect(getCalculatorTab(page, CalculatorTab.Recipe)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expectOnlyPanelShown(page, "recipe");
    await expect(getEditLayoutButton(page)).toHaveCount(0);

    await getCalculatorTab(page, CalculatorTab.Overview).click();
    await expectOnlyPanelShown(page, "overview");

    await getCalculatorTab(page, CalculatorTab.Balance).click();
    await expectOnlyPanelShown(page, "balancing");

    await getCalculatorTab(page, CalculatorTab.Charts).click();
    await expectOnlyPanelShown(page, "props-chart");

    await getCalculatorTab(page, CalculatorTab.Tables).click();
    await expectOnlyPanelShown(page, "properties");
  });

  test("Charts and Tables switch between two panels, and keep the one picked", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await getCalculatorTab(page, CalculatorTab.Charts).click();
    await getCalculatorTabSwitch(page, CalculatorTab.Charts, "fpd-graph").click();
    await expectOnlyPanelShown(page, "fpd-graph");

    await getCalculatorTab(page, CalculatorTab.Tables).click();
    await expectOnlyPanelShown(page, "properties");
    await getCalculatorTabSwitch(page, CalculatorTab.Tables, "composition").click();
    await expectOnlyPanelShown(page, "composition");

    await getCalculatorTab(page, CalculatorTab.Charts).click();
    await expectOnlyPanelShown(page, "fpd-graph");
  });

  test("a chart first shown from its tab is drawn to the panel's width", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);
    await showCalculatorPanel(page, "fpd-graph");

    const panelBox = (await page.locator("#fpd-graph-panel").boundingBox())!;
    const chart = page.getByTestId("freezing-curves-chart");
    await expect
      .poll(async () => (await chart.boundingBox())?.width ?? 0)
      .toBeGreaterThan(panelBox.width * 0.8);
  });

  test("an edit reaches the other tabs, and is there on return", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);
    await getIngredientQtyInputAtIdx(page, 0).fill("123");

    await showCalculatorPanel(page, "composition");
    const firstRow = page.locator("#composition-breakdown-table tbody tr").first();
    await expect(firstRow).toContainText("123");

    await showCalculatorPanel(page, "recipe");
    await expect(getIngredientQtyInputAtIdx(page, 0)).toHaveValue("123");
  });

  test("the tab stays through a visit to another page, but not a reload", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showSidebarItems(page);
    await showCalculatorPanel(page, "fpd-graph");

    await navigateViaSidebar(page, "/recipes");
    await navigateViaSidebar(page, "/calculator");
    await expectOnlyPanelShown(page, "fpd-graph");

    await page.reload();
    await waitForHydration(page);
    await expectOnlyPanelShown(page, "recipe");
  });

  test("turning the phone to a wider screen shows every panel, with no tabs", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showCalculatorPanel(page, "balancing");

    await page.setViewportSize({ width: 900, height: 500 });
    await expect(getCalculatorTab(page, CalculatorTab.Balance)).toBeHidden();
    await expect(getEditLayoutButton(page)).toBeVisible();
    for (const elementId of Object.values(PANEL_ELEMENT_IDS)) {
      await expect(page.locator(`#${elementId}`)).toBeVisible();
    }

    await page.setViewportSize(viewport);
    await expectOnlyPanelShown(page, "balancing");
  });
});
