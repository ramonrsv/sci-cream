import { devices, expect, test, type Page } from "@playwright/test";

import {
  getIngredientTab,
  getRecipeTab,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectIngredientByName,
  selectRecipeByName,
  showBatchEditor,
  showSearchList,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { TEST_USER_B } from "@/__tests__/seed-assets";
import { IngredientTab } from "@/lib/ingredient-tab";
import { RecipeTab } from "@/lib/recipe/tab";

/** The search pages on a phone, where one side at a time fills the screen. */

const { viewport, hasTouch } = devices["Pixel 5"];
test.use({ viewport, hasTouch });

/** The list's search input, in view only while the list is. */
function searchInput(page: Page) {
  return page.locator('input[type="search"]');
}

/** The open entry's panel, or Make's editor. */
function detailPanel(page: Page) {
  return page.locator(".search-detail-panel");
}

/** Open `path` with its list ready to tap. */
async function openSearch(page: Page, path: string) {
  await goToPageAndWaitFor(page, path);
  await waitForHydration(page);
  await expect(searchInput(page)).toBeVisible();
}

test.describe("Search pages on a phone", () => {
  test("the list fills the screen, and an entry opens over it", async ({ page }) => {
    await openSearch(page, "/recipes");
    const items = page.locator(".search-list-item");
    await expect(items.nth(5)).toBeInViewport({ ratio: 1 });
    await expect(detailPanel(page)).toBeHidden();

    await selectRecipeByName(page, "Standard Base");

    await expect(searchInput(page)).toBeHidden();
    await expect(page).toHaveURL(/\/recipes$/);
    // The panel scrolls inside itself, so the page around it doesn't
    const content = page.locator("#app-content");
    expect(await content.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  });

  test("the browser's Back returns to the list, with its query and scroll", async ({ page }) => {
    await openSearch(page, "/ingredients");
    await searchInput(page).fill("e");
    const items = page.locator(".search-list-item");
    const target = items.nth(15);
    await target.scrollIntoViewIfNeeded();
    const scrollTop = () => items.first().evaluate((el) => el.parentElement?.scrollTop);
    const before = await scrollTop();
    expect(before).toBeGreaterThan(0);

    await target.click();
    await expect(detailPanel(page)).toBeVisible();
    await page.goBack();

    await expect(searchInput(page)).toBeVisible();
    await expect(page).toHaveURL(/\/ingredients$/);
    await expect(searchInput(page)).toHaveValue("e");
    await expect(target).toHaveAttribute("aria-current", "true");
    expect(await scrollTop()).toBe(before);

    // The way forward opens the entry again
    await page.goForward();
    await expect(detailPanel(page)).toBeVisible();
  });

  test("an open entry steps to the next, and one Back leaves it", async ({ page }) => {
    await openSearch(page, "/ingredients");
    await selectIngredientByName(page, "Sucrose");
    await detailPanel(page).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));

    const next = page.getByTestId("phone-next");
    const name = (await next.getAttribute("aria-label"))?.replace("Next: ", "") ?? "";
    await expect(next).toContainText(name);
    await next.click();

    await expect(detailPanel(page).getByRole("heading", { name, exact: true })).toBeInViewport();
    await expect(page.getByTestId("phone-previous")).toHaveAccessibleName("Previous: Sucrose");

    await page.getByTestId("phone-back").click();
    await expect(searchInput(page)).toBeVisible();
    await expect(page.locator('.search-list-item[aria-current="true"]')).toContainText(name);
  });

  test("Make opens on its list, and on its editor from the current batch", async ({ page }) => {
    await openSearch(page, "/make-recipe");
    const editor = page.getByTestId("batch-editor");
    await expect(editor).toBeHidden();

    await showBatchEditor(page);
    await expect(searchInput(page)).toBeHidden();
    await expect(page).toHaveURL(/\/make-recipe$/);
    await page.getByTestId("batch-title").fill("Draft name");

    await page.goBack();
    await expect(editor).toBeHidden();
    await expect(page.getByTestId("current-batch")).toContainText("Draft name");
  });

  test("a reload keeps Make's editor open, and one Back leaves it", async ({ page }) => {
    await openSearch(page, "/make-recipe");
    await showBatchEditor(page);

    await page.reload();
    await expect(page.getByTestId("batch-editor")).toBeVisible();

    await page.getByTestId("phone-back").click();
    await expect(searchInput(page)).toBeVisible();
  });

  test("New batch opens an empty editor, unless the draft is kept", async ({ page }) => {
    await openSearch(page, "/make-recipe");
    await showBatchEditor(page);
    const title = page.getByTestId("batch-title");
    await title.fill("Draft name");
    await showSearchList(page);

    // Keeping the unsaved draft stays on the list
    page.once("dialog", (dialog) => void dialog.dismiss());
    await page.getByTestId("new-batch-button").click();
    await expect(searchInput(page)).toBeVisible();
    await expect(page.getByTestId("batch-editor")).toBeHidden();

    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByTestId("new-batch-button").click();
    await expect(page.getByTestId("batch-editor")).toBeVisible();
    await expect(title).toHaveValue("");
  });

  test("turning the phone to a wider screen shows both sides, keeping the entry", async ({
    page,
  }) => {
    await openSearch(page, "/recipes");
    await selectRecipeByName(page, "Standard Base");

    await page.setViewportSize({ width: 900, height: 500 });
    await expect(searchInput(page)).toBeVisible();
    await expect(detailPanel(page)).toBeVisible();
    await expect(page.getByTestId("phone-entry-bar")).toBeHidden();
  });
});

test.describe("A recipe's tabs on a phone", () => {
  test("its ingredients, its properties and its comments take turns", async ({ page }) => {
    await openSearch(page, "/recipes");
    await selectRecipeByName(page, "Standard Base");
    const panel = detailPanel(page);
    const ingredient = panel.getByRole("link", { name: "Skimmed Milk Powder", exact: true });
    const properties = panel.getByTestId("overview-rows");
    const intro = panel.getByText("About Underbelly Recipes");

    await expect(getRecipeTab(page, RecipeTab.Ingredients)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(ingredient).toBeVisible();
    await expect(properties).toBeHidden();
    await expect(intro).toBeHidden();

    await getRecipeTab(page, RecipeTab.Properties).click();
    await expect(properties).toBeInViewport();
    await expect(ingredient).toBeHidden();

    await getRecipeTab(page, RecipeTab.Comments).click();
    await expect(intro).toBeInViewport();
    await expect(properties).toBeHidden();

    // The tabs are no steps of the history, so one Back leaves the recipe
    await page.goBack();
    await expect(searchInput(page)).toBeVisible();
  });

  test("the tabs stay in view, and a part opens at its top", async ({ page }) => {
    await openSearch(page, "/recipes");
    await selectRecipeByName(page, "Standard Base");
    const panel = detailPanel(page);
    await getRecipeTab(page, RecipeTab.Comments).click();
    await panel.getByText("About Underbelly Recipes").click();
    await panel.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));

    const tab = getRecipeTab(page, RecipeTab.Ingredients);
    await expect(tab).toBeInViewport({ ratio: 1 });
    await tab.click();

    await expect(panel.getByRole("columnheader").first()).toBeInViewport({ ratio: 1 });
  });

  test("the tab stays through the arrows, and in a recipe from the list", async ({ page }) => {
    await openSearch(page, "/recipes");
    await selectRecipeByName(page, "Standard Base");
    await getRecipeTab(page, RecipeTab.Properties).click();

    await page.getByTestId("phone-next").click();
    await expect(getRecipeTab(page, RecipeTab.Properties)).toHaveAttribute("aria-selected", "true");
    await expect(detailPanel(page).getByTestId("overview-rows")).toBeVisible();

    await selectRecipeByName(page, "Standard Base");
    await expect(getRecipeTab(page, RecipeTab.Properties)).toHaveAttribute("aria-selected", "true");
    await expect(detailPanel(page).getByTestId("overview-rows")).toBeVisible();
  });

  test("unsaved comments mark their tab, and stay through a look at another", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await openSearch(page, "/recipes");
    await page.getByRole("radio", { name: "Saved", exact: true }).click();
    await selectRecipeByName(page, "Sugar-Free Base");
    await getRecipeTab(page, RecipeTab.Comments).click();

    // The box fills the screen, with its button still in view
    const comments = page.getByLabel("Recipe comments");
    await expect(comments).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Save comments" })).toBeInViewport({ ratio: 1 });

    await comments.click();
    await page.keyboard.type("Less sugar.");
    await getRecipeTab(page, RecipeTab.Ingredients).click();
    await expect(getRecipeTab(page, RecipeTab.Comments)).toHaveAccessibleName(/Unsaved changes$/);

    await getRecipeTab(page, RecipeTab.Comments).click();
    await expect(comments).toContainText("Less sugar.");
  });
});

test.describe("An ingredient's tabs on a phone", () => {
  const INGREDIENT = "Cocoa Powder, 10/12% Fat";

  test("its spec, its composition and its comments take turns", async ({ page }) => {
    await openSearch(page, "/ingredients");
    await selectIngredientByName(page, INGREDIENT);
    const panel = detailPanel(page);
    const spec = panel.getByTestId("ingredient-spec");
    const composition = panel.getByTestId("ingredient-composition-frame");
    const intro = panel.getByText("About Chocolates");

    await expect(getIngredientTab(page, IngredientTab.Spec)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(spec).toBeVisible();
    await expect(composition).toBeHidden();
    await expect(intro).toBeHidden();

    await getIngredientTab(page, IngredientTab.Composition).click();
    await expect(composition).toBeInViewport();
    await expect(spec).toBeHidden();

    await getIngredientTab(page, IngredientTab.Comments).click();
    await expect(intro).toBeInViewport();
    await expect(composition).toBeHidden();

    // The tabs are no steps of the history, so one Back leaves the ingredient
    await page.goBack();
    await expect(searchInput(page)).toBeVisible();
  });

  test("the tab stays through the arrows, and in one opened from the list", async ({ page }) => {
    await openSearch(page, "/ingredients");
    await selectIngredientByName(page, INGREDIENT);
    const compositionTab = getIngredientTab(page, IngredientTab.Composition);
    const composition = detailPanel(page).getByTestId("ingredient-composition-frame");
    await compositionTab.click();

    await page.getByTestId("phone-next").click();
    await expect(page.getByTestId("phone-previous")).toHaveAccessibleName(
      `Previous: ${INGREDIENT}`,
    );
    await expect(compositionTab).toHaveAttribute("aria-selected", "true");
    await expect(composition).toBeVisible();

    await selectIngredientByName(page, "Sucrose");
    await expect(compositionTab).toHaveAttribute("aria-selected", "true");
    await expect(composition).toBeVisible();
  });
});
