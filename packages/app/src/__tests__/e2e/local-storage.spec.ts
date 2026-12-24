import { test, expect } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  expectRecipePasteCompleted,
  fillRecipeAndWaitForUpdate,
  getIngredientQtyInputAtIdx,
  pasteRecipeAndWaitForUpdate,
  goToPageAndWaitFor,
  navigateViaSidebar,
  showSidebarItems,
  waitForHydration,
} from "@/__tests__/e2e/util";

import { sleep_ms } from "@/lib/util";
import { STORAGE_KEYS } from "@/lib/storage-keys";

test.describe("Local Storage Functionality", () => {
  test("recipes should be stored in local storage and persist across page reloads", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    await goToPageAndWaitFor(page, "/calculator");

    for (const recipeId of [RecipeID.Main, RecipeID.RefA, RecipeID.RefB])
      await pasteRecipeAndWaitForUpdate(page, browserName, recipeId);

    // Wait for interval to save to local storage
    await sleep_ms(2000);

    const recipes = await page.evaluate((key) => {
      return JSON.parse(localStorage.getItem(key) || "[]") as unknown[];
    }, STORAGE_KEYS.recipeStores);
    expect(recipes).toHaveLength(3);

    // Reload the page to check persistence
    await page.reload();
    await page.waitForLoadState("networkidle");

    for (const recipeId of [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]) {
      await expectRecipePasteCompleted(page, recipeId);
    }
  });

  // Edits are stored every 2 seconds, and as the calculator is left, which these tests do at once

  test("an edit made just before following a link within the app is kept", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showSidebarItems(page);
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    await getIngredientQtyInputAtIdx(page, 0).fill("123");
    await navigateViaSidebar(page, "/ingredients");
    await navigateViaSidebar(page, "/calculator");

    await expect(getIngredientQtyInputAtIdx(page, 0)).toHaveValue("123");
  });

  test("an edit made just before a reload is kept", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    await getIngredientQtyInputAtIdx(page, 0).fill("123");
    await page.reload();
    await waitForHydration(page);

    await expect(getIngredientQtyInputAtIdx(page, 0)).toHaveValue("123");
  });
});
