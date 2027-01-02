import { test, expect, type Page } from "@playwright/test";

import { TEST_USER_B } from "@/__tests__/seed-assets";
import {
  getRecipeTab,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  parkCursor,
  selectRecipeByName,
} from "@/__tests__/e2e/util";
import { RecipeTab } from "@/lib/recipe/tab";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";
import { appContent, captureFullContent, getOverflow } from "./util";

const RECIPES_URL = "/recipes";

/** Navigate to the recipes page and wait for the WASM-backed search to be ready */
async function goToRecipesPage(page: Page) {
  await goToPageAndWaitFor(page, RECIPES_URL);
}

test.describe("Visual Regression: Recipe Search", () => {
  test("empty state - no recipe selected", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);

    await expect(page.locator(".search-empty")).toBeVisible();
    await expect.soft(page.locator("#recipe-search")).toHaveScreenshot("recipe-search-empty.png");
  });

  test("recipe selected", async ({ page }) => {
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Standard Base");

    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-selected.png");

    await expect(page.locator(".search-list-item-active")).toBeVisible();
    await expect
      .soft(page.locator(".search-list-item-active"))
      .toHaveScreenshot("recipe-search-active-list-item.png");
  });

  test("recipe selected - detail panel with table and mix properties", async ({ page }) => {
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Standard Base");

    // A Load button per slot is rendered by the recipes page (onLoadRecipe + slots=[0,1,2])
    for (const slot of ["Recipe", "Ref A", "Ref B"]) {
      await expect(page.getByRole("button", { name: `Load into ${slot}` })).toBeVisible();
    }

    expect(await captureFullContent(page, page.getByTestId("search-detail-panel"))).toMatchSnapshot(
      `recipe-search-detail-panel.png`,
    );
  });

  test("search query - filtered list", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);

    await page.locator('input[type="search"]').fill("Standard Base");

    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-query-some-results.png");
  });

  test("search query - no results", async ({ page }) => {
    await goToRecipesPage(page);

    await page.locator('input[type="search"]').fill("zzz-no-match");

    await expect(page.getByText("No recipes found.")).toBeVisible();
    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-query-no-results.png");
  });

  test("source filter - built-in only (user logged in)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);

    await page.getByRole("radio", { name: "Built-in" }).click();

    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-source-builtin.png");
  });

  test("source filter - saved only (user logged in)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);

    await page.getByRole("radio", { name: "Saved" }).click();
    // TEST_USER_B is seeded with this recipe, which no built-in shares the name of
    await expect(page.getByText("Standard Base (with user-defined)")).toBeVisible();

    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-source-saved.png");
  });

  test("source filter - saved only (empty, user not logged in)", async ({ page }) => {
    await goToRecipesPage(page);

    await page.getByRole("radio", { name: "Saved" }).click();

    await expect(page.getByText("No recipes found.")).toBeVisible();
    await expect
      .soft(page.locator("#recipe-search"))
      .toHaveScreenshot("recipe-search-source-saved-empty.png");
  });

  test("saved recipe with invalid ingredient - cell highlighted red", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Recipe with Invalid Ingredients");

    await expect(page.locator(".search-detail-panel")).toBeVisible();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-invalid-ingredient.png");
  });

  test("built-in recipe with evaporation - table shows post-evaporation yield", async ({
    page,
  }) => {
    await goToRecipesPage(page);
    // Not logged in, so the built-in "Ice Cream Science: Chocolate Ice Cream" is the only match
    await selectRecipeByName(page, "Chocolate Ice Cream");

    await expect(page.getByTitle("Yield: final mix mass after evaporation")).toHaveText(/939 g/);
    await expect(page.getByTitle("Grams of water evaporated during preparation")).toContainText(
      "150",
    );

    await expect(page.locator(".search-detail-panel")).toBeVisible();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-evaporation-yield.png");
  });

  test("built-in recipe's long file intro, opened - arrow turns, page doesn't scroll", async ({
    page,
  }) => {
    await goToRecipesPage(page);
    await selectRecipeByName(page, "White Cream, -11°C");

    const panel = page.locator(".search-detail-panel");
    const intro = panel.locator("details");
    await intro.getByText("About Corvitto Recipes").click();
    await expect(intro).toHaveJSProperty("open", true);

    // The intro outgrows the panel, which scrolls; the page mustn't, as it does when the
    // footnotes' `sr-only` heading, being absolute, is placed outside the panel
    expect(await getOverflow(panel)).toBeGreaterThan(0);
    expect(await getOverflow(page.locator("html"))).toBe(0);
    expect(await getOverflow(appContent(page))).toBe(0);

    // Only the "About" row and the intro's first paragraph, which names the book, so edits
    // further into the intro leave the snapshot alone
    await parkCursor(page);
    await page.addStyleTag({
      content: ".search-detail-panel details .prose > :not(:first-child) { display: none; }",
    });
    await expect.soft(intro).toHaveScreenshot("recipe-search-file-intro-open.png");
  });

  test("saved recipe with long ingredient name - table truncates, layout intact", async ({
    page,
  }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Recipe with Long Ingredient Name");

    await expect(page.locator(".search-detail-panel")).toBeVisible();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-long-ingredient-name.png");
  });

  test("saved recipe - editable comments pre-filled from seed", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    // Source-filter to Saved so we don't accidentally pick a built-in with the same name
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Chocolate Ice Cream");

    // The rich editor, a contenteditable: it holds text, not a value
    const comments = page.getByLabel("Recipe comments");
    // Default-to-latest: the seeded v2 comments appear first
    await expect(comments).toContainText("Slightly sweeter");
    await expect(page.getByRole("button", { name: "Save comments" })).toBeAttached();

    await comments.scrollIntoViewIfNeeded();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-saved-comments-prefilled.png");
  });

  test("saved recipe - editable comments empty (placeholder visible)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Sugar-Free Base");

    const comments = page.getByLabel("Recipe comments");
    await expect(comments).toHaveText("");
    await expect(comments).toHaveAttribute("data-placeholder", "Add comments…");
    await expect(page.getByRole("button", { name: "Save comments" })).toBeAttached();

    await comments.scrollIntoViewIfNeeded();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-saved-comments-empty.png");
  });

  test("saved recipe - typed comments shown in the editor (dirty state)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Sugar-Free Base");

    const comments = page.getByLabel("Recipe comments");
    await comments.fill("Try with 70% cocoa.");
    await expect(comments).toHaveText("Try with 70% cocoa.");

    await comments.scrollIntoViewIfNeeded();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-saved-comments-edited.png");
  });

  test("saved recipe with excess evaporation - readout flagged, panel intact", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Recipe with Excess Evaporation");

    // Invalid evaporation, so calculation fails: evap amount cell is fagged, error is in tooltip
    const readout = page.getByTitle(/Invalid evaporation/);
    await expect(readout).toContainText("500");
    await expect(readout).toHaveClass(/outline-red-400/);

    await expect(page.locator(".search-detail-panel")).toBeVisible();
    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-excess-evaporation.png");
  });

  test("saved recipe with multiple versions - version selector in toolbar band", async ({
    page,
  }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Chocolate Ice Cream");

    // Two seeded versions surface the version select in the table's toolbar, default latest v2
    const versionSelect = page.getByLabel("Recipe version");
    await expect(versionSelect).toBeVisible();

    await expect
      .soft(page.locator(".search-detail-panel"))
      .toHaveScreenshot("recipe-search-multiple-versions.png");
  });

  test("saved recipe - version details popup pre-filled from the selected version", async ({
    page,
  }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Chocolate Ice Cream");

    await page.getByLabel("Edit version details").click();

    // The popup (portaled, so captured on its own) seeds from the latest version
    const popup = page.locator(".popup");
    await expect(popup.getByLabel("Version label")).toHaveValue("sweeter tweak");
    await expect(popup.getByRole("button", { name: "Save details" })).toBeVisible();

    await expect.soft(popup).toHaveScreenshot("recipe-search-version-details-popup.png");
  });
});

// The ingredients, the first tab, are in the layout shots of the recipes page
test.describe("Visual Regression: Recipe Tabs on a Phone", () => {
  const { viewport, hasTouch } = VIEWPORT_MOBILE_SMALL_PORTRAIT;
  test.use({ viewport, hasTouch });

  test("properties", async ({ page }) => {
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Standard Base");
    await getRecipeTab(page, RecipeTab.Properties).click();

    await expect(page.getByTestId("overview-rows")).toBeVisible();
    await expect.soft(page).toHaveScreenshot("recipe-tabs-phone-properties.png");
  });

  test("comments", async ({ page }) => {
    await goToRecipesPage(page);
    await selectRecipeByName(page, "Standard Base");
    await getRecipeTab(page, RecipeTab.Comments).click();

    await expect(page.getByText("About Underbelly Recipes")).toBeVisible();
    await expect.soft(page).toHaveScreenshot("recipe-tabs-phone-comments.png");
  });

  test("comments, of a saved recipe, with unsaved edits", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToRecipesPage(page);
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectRecipeByName(page, "Sugar-Free Base");
    await getRecipeTab(page, RecipeTab.Comments).click();

    await page.getByLabel("Recipe comments").click();
    await page.keyboard.type("Less sugar.");
    await expect(getRecipeTab(page, RecipeTab.Comments)).toHaveAccessibleName(/Unsaved changes$/);
    await expect.soft(page).toHaveScreenshot("recipe-tabs-phone-comments-unsaved.png");
  });
});
