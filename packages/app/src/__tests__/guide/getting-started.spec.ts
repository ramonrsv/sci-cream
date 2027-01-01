import { expect, type Page } from "@playwright/test";

import {
  getIngredientNameAtIdx,
  getIngredientPickerInput,
  getIngredientQtyInputAtIdx,
  goToPageAndWaitFor,
  selectRecipeByName,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's getting started walkthrough, `content/docs/getting-started.md`. */

/** The built-in recipe the walkthrough loads, its first ingredient, and the one it replaces. */
const RECIPE = "Standard Base";
const FIRST = "Whole Milk";
const REPLACED_IDX = 1;
const REPLACEMENT = "Double Cream";
/** What the walkthrough types into the ingredient picker to find {@link REPLACEMENT}. */
const REPLACEMENT_SEARCH = "double";
/** The rows of the recipe's stabilizers, which the walkthrough locks before balancing. */
const STABILIZER_IDXS = [7, 8, 9];

// Loading a recipe involves several UI updates; generous timeout for parallel/underpowered runs.
const EXPECT_TIMEOUT_MS = 12000;

/** Tall enough for the recipes page's list and detail panel at the guide's width. */
const RECIPES_VIEWPORT = { width: 1280, height: 900 };

/** Tall enough for the default layout's first two rows of panels at the guide's width. */
const CALCULATOR_VIEWPORT = { width: 1280, height: 1300 };

/** On the recipes page, select {@link RECIPE}, the built-in one, and wait for its details. */
async function selectRecipe(page: Page) {
  await goToPageAndWaitFor(page, "/recipes");
  await waitForHydration(page);
  await page.getByRole("radio", { name: "Built-in", exact: true }).click();
  await selectRecipeByName(page, RECIPE);
}

/** Load {@link RECIPE} into the given slot from the recipes page, which opens the calculator. */
async function loadRecipeInto(page: Page, slot: string) {
  await selectRecipe(page);
  await page.getByRole("button", { name: `Load into ${slot}` }).click();
  await page.waitForURL((url) => url.pathname === "/calculator");
  await expect(getIngredientNameAtIdx(page, 0)).toHaveText(FIRST, { timeout: EXPECT_TIMEOUT_MS });
}

/** Load the original into Ref A and the Recipe slot, then replace its cream as the page does. */
async function loadAndReplace(page: Page) {
  await page.setViewportSize(CALCULATOR_VIEWPORT);
  await loadRecipeInto(page, "Ref A");
  await loadRecipeInto(page, "Recipe");

  const editor = page.locator("#recipe-editor-panel");
  const row = `recipe-row-${String(REPLACED_IDX)}`;
  await editor.getByTestId(`${row}-expand`).click();
  await editor.getByTestId(`${row}-replace`).click();
  const input = getIngredientPickerInput(page);
  await input.fill(REPLACEMENT_SEARCH);
  await expect(page.getByTestId("ingredient-picker-option").first()).toContainText(REPLACEMENT);
  await input.press("Enter");
  await expect(input).toBeHidden();
  await expect(getIngredientNameAtIdx(page, REPLACED_IDX)).toHaveText(REPLACEMENT);
  // Close the row's details again, so the panels show as they would after the change
  await editor.getByTestId(`${row}-expand`).click();
  await expect(editor.getByTestId(`${row}-details`)).toHaveCount(0);
}

/** The lock of the recipe editor's row at `idx`. */
function getLockAtIdx(page: Page, idx: number) {
  return page.locator("#recipe-editor-panel").getByTestId(`recipe-row-${String(idx)}-lock-toggle`);
}

/** Lock the recipe's stabilizers, as the walkthrough does before balancing. */
async function lockStabilizers(page: Page) {
  for (const idx of STABILIZER_IDXS) {
    const lock = getLockAtIdx(page, idx);
    await lock.click();
    await expect(lock).toHaveAttribute("aria-pressed", "true");
  }
}

guideShot("load", async ({ page }) => {
  await page.setViewportSize(RECIPES_VIEWPORT);
  await selectRecipe(page);

  return {
    name: ["getting-started", "load"],
    frame: page.locator("#recipe-search"),
    callouts: [
      { label: "A", target: page.locator(".search-list-item-active"), placement: "left" },
      { label: "B", target: page.getByTestId("load-action"), placement: "bottom-left" },
    ],
  };
});

guideShot("changed", async ({ page }) => {
  await loadAndReplace(page);

  const chart = page.locator("#properties-chart-panel");
  const prop = (key: string) =>
    chart.locator(`[data-testid=properties-chart-prop][data-key=${key}]`);
  return {
    name: ["getting-started", "changed"],
    frame: chart,
    callouts: [
      { label: "A", target: prop("TotalFats"), placement: "left" },
      { label: "B", target: prop("TotalSolids"), placement: "left" },
    ],
  };
});

guideShot("targets", async ({ page }) => {
  await loadAndReplace(page);

  const panel = page.locator("#balancing-panel");
  await page.getByTestId("balancing-fill-all-Ref A").click();
  await expect(panel.getByTestId("balancing-summary")).toBeVisible();

  return {
    name: ["getting-started", "targets"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("balancing-fill-all-Ref A"), placement: "top-left" },
      { label: "B", target: panel.getByTestId("balancing-summary"), placement: "left" },
      { label: "C", target: panel.getByTestId("balancing-row-TotalFats"), placement: "left" },
      { label: "D", target: panel.getByTestId("balancing-balance-button"), placement: "top-right" },
    ],
  };
});

guideShot("balanced", async ({ page }) => {
  await loadAndReplace(page);

  const balancing = page.locator("#balancing-panel");
  await page.getByTestId("balancing-fill-all-Ref A").click();
  await lockStabilizers(page);
  await balancing.getByTestId("balancing-balance-button").click();
  await expect(balancing.getByTestId("balancing-banner")).toBeVisible();

  const editor = page.locator("#recipe-editor-panel");
  return {
    name: ["getting-started", "balanced"],
    frame: editor.getByTestId("recipe-editor-table-pane").locator("table"),
    callouts: [
      { label: "A", target: getIngredientQtyInputAtIdx(page, 0), placement: "right" },
      { label: "B", target: getIngredientQtyInputAtIdx(page, REPLACED_IDX), placement: "right" },
      { label: "C", target: getLockAtIdx(page, STABILIZER_IDXS[0]), placement: "left" },
    ],
  };
});
