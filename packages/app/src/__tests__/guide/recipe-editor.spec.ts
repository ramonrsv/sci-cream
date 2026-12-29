import { expect, type Page } from "@playwright/test";

import { RecipeID, getRecipeText } from "@/__tests__/assets";
import {
  getAddIngredientButton,
  getEvaporationInput,
  getIngredientNameAtIdx,
  getIngredientPickerInput,
  getIngredientQtyInputAtIdx,
  getPasteButton,
  getRecipeEditorBatchSizeInput,
  getRecipeEditorSlotToggle,
  goToPageAndPasteRecipes,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  pasteToClipboard,
  selectRecipeByName,
  waitForHydration,
  waitForRecipeEditorHydrationReady,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { TEST_USER_B } from "@/__tests__/seed-assets";

/** Shots for the guide's recipe editor page, `content/docs/guide/recipe-editor.md`. */

/** TEST_USER_B's seeded recipe, loaded for the panel and save shots; it has two versions. */
const SAVED_RECIPE = "Chocolate Ice Cream";

// Loading a recipe involves several UI updates; generous timeout for parallel/underpowered runs.
const EXPECT_TIMEOUT_MS = 12000;

/**
 * Sign in as TEST_USER_B and load {@link SAVED_RECIPE}'s latest version into the main recipe, then
 * change it, so its name row shows a saved recipe with changes not yet saved.
 */
async function loadChangedSavedRecipe(page: Page) {
  await goToPageAndWaitFor(page, "/calculator");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);

  await goToPageAndWaitFor(page, "/recipes");
  await waitForHydration(page);
  // The embedded dataset has its own "Chocolate Ice Cream"; the Saved filter picks the seeded one
  await page.getByRole("radio", { name: "Saved", exact: true }).click();
  await selectRecipeByName(page, SAVED_RECIPE);
  await page.getByRole("button", { name: "Load into Recipe" }).click();
  await page.waitForURL((url) => url.pathname === "/calculator");
  await expect(getIngredientNameAtIdx(page, 0)).toHaveText("Whole Milk", {
    timeout: EXPECT_TIMEOUT_MS,
  });

  await getIngredientQtyInputAtIdx(page, 9).fill("8");
  await expect(page.getByTitle("Unsaved changes", { exact: true })).toBeVisible();
}

guideShot("panel", async ({ page }) => {
  await loadChangedSavedRecipe(page);

  // Evaporation, so the Total row shows the yield beside the recipe's total
  const panel = page.locator("#recipe-editor-panel");
  await getEvaporationInput(page).fill("50");
  const yieldMass = panel.getByTitle("Yield: final mix mass after evaporation");
  await expect(yieldMass).toBeVisible();

  const actions = panel.getByTestId("recipe-editor-actions");
  const nameRow = panel.getByRole("textbox", { name: "Recipe name" }).locator("..");
  return {
    name: ["recipe-editor", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: getRecipeEditorSlotToggle(page) },
      { label: "B", target: actions, placement: "top-right" },
      { label: "C", target: nameRow, placement: "left" },
      // Both labels start at the left edge, which a box pulled in to clear a neighbour would cover
      {
        label: "D",
        target: getRecipeEditorBatchSizeInput(page).locator(".."),
        placement: "left",
        outset: { left: 6 },
      },
      {
        label: "E",
        target: getEvaporationInput(page).locator(".."),
        placement: "right",
        outset: { left: 6 },
      },
      { label: "F", target: panel.getByTestId("recipe-editor-table-pane"), placement: "left" },
      { label: "G", target: yieldMass, placement: "right" },
      {
        label: "H",
        target: panel.getByTestId("recipe-row-count").locator(".."),
        placement: "left",
      },
    ],
  };
});

guideShot("save", async ({ page }) => {
  await loadChangedSavedRecipe(page);

  const panel = page.locator("#recipe-editor-panel");
  const status = panel.getByTitle("Unsaved changes", { exact: true });
  const name = panel.getByRole("textbox", { name: "Recipe name" });
  // Each part is too small to box apart from its neighbours, so badges mark them alone
  const mark = { outline: "none" } as const;
  return {
    name: ["recipe-editor", "save"],
    frame: name.locator(".."),
    callouts: [
      { label: "A", target: status, placement: "left", ...mark },
      { label: "B", target: name, ...mark },
      { label: "C", target: panel.getByTitle(/^Editing version /), ...mark },
      { label: "D", target: panel.getByRole("textbox", { name: "New version" }), ...mark },
      { label: "E", target: panel.getByRole("button", { name: "Save as new version" }), ...mark },
      { label: "F", target: panel.getByRole("button", { name: "Save recipe" }), ...mark },
    ],
  };
});

guideShot("rows", async ({ page, browserName }) => {
  // The main recipe pasted with one name misspelt, which only a paste can bring in
  await goToPageAndWaitFor(page, "/calculator");
  await waitForRecipeEditorHydrationReady(page);
  const text = getRecipeText(RecipeID.Main).replace("Egg Yolk", "Egg Yokl");
  await pasteToClipboard(page, browserName, text);
  await getPasteButton(page).click();
  const panel = page.locator("#recipe-editor-panel");
  const misspelt = panel.getByTestId("recipe-row-4-name");
  await expect(misspelt).toHaveText("Egg Yokl", { timeout: EXPECT_TIMEOUT_MS });

  // A locked row, whose lock stays shown where the others show only on hover
  const lock = panel.getByTestId("recipe-row-1-lock-toggle");
  await lock.click();
  await expect(lock).toHaveAttribute("aria-pressed", "true");

  return {
    name: ["recipe-editor", "rows"],
    frame: panel.getByTestId("recipe-editor-table-pane").locator("table"),
    callouts: [
      { label: "A", target: panel.getByTestId("recipe-row-0-expand"), placement: "left" },
      { label: "B", target: lock, placement: "top-right" },
      { label: "C", target: panel.getByTestId("recipe-lock-all"), placement: "top-right" },
      { label: "D", target: getIngredientQtyInputAtIdx(page, 2), placement: "right" },
      { label: "E", target: misspelt, placement: "left" },
    ],
  };
});

guideShot("details", async ({ page, browserName }) => {
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

  const panel = page.locator("#recipe-editor-panel");
  await panel.getByTestId("recipe-row-0-expand").click();
  const details = panel.getByTestId("recipe-row-0-details");
  await expect(details).toBeVisible();

  return {
    name: ["recipe-editor", "details"],
    frame: details,
    callouts: [
      { label: "A", target: details.getByTestId("recipe-row-0-replace"), placement: "left" },
      {
        label: "B",
        target: details.getByTestId("recipe-row-0-up").locator(".."),
        placement: "left",
      },
      {
        label: "C",
        target: details.getByText("Alias for", { exact: false }).locator(".."),
        placement: "left",
      },
      { label: "D", target: details.getByTestId("recipe-row-0-figures"), placement: "left" },
    ],
  };
});

guideShot("picker", async ({ page, browserName }) => {
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

  await getAddIngredientButton(page).click();
  const input = getIngredientPickerInput(page);
  await input.fill("whole");
  const options = page.getByTestId("ingredient-picker-option");
  const inRecipe = options.filter({ hasText: "Whole Milk" }).first();
  await expect(inRecipe).toContainText("in recipe");

  return {
    name: ["recipe-editor", "picker"],
    frame: page.locator(".popup").filter({ has: input }),
    // A blur would clear the query, though the list still shows its matches
    keepFocus: true,
    callouts: [
      { label: "A", target: input.locator(".."), placement: "right" },
      { label: "B", target: inRecipe, placement: "right" },
    ],
  };
});
