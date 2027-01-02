import { test, expect, type Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  selectIngredientByName,
  selectRecipeByName,
  showIngredientTab,
  showRecipeTab,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { IngredientTab } from "@/lib/ingredient-tab";
import { RecipeTab } from "@/lib/recipe/tab";

/** A built-in recipe, its page, and its page's embed, and its author's page. */
const RECIPE = "Standard Base";
const RECIPE_PAGE = "/recipes/underbelly/standard-base";
const RECIPE_EMBED = "/share/embed/recipes/underbelly/standard-base";
const AUTHOR_PAGE = "/recipes/underbelly";
const AUTHOR_HEADING = "Recipes by Underbelly";

/** Open the author page's rail of recipes when the viewport collapses it into a bar. */
async function openAuthorRail(page: Page) {
  const toggle = page.getByRole("navigation", { name: "Recipes" }).getByRole("button");
  if (await toggle.isVisible()) await toggle.click();
}

/** The search's detail panel heading for `name`, shown while that entry is selected. */
function detailHeading(page: Page, name: string) {
  return page.locator(".search-detail-panel").getByRole("heading", { name, exact: true });
}

/** Open `searchPath`, select the built-in `name` with `select`, and wait for its detail. */
async function selectInSearch(
  page: Page,
  searchPath: string,
  name: string,
  select: (page: Page, name: string) => Promise<void>,
) {
  await goToPageAndWaitFor(page, searchPath);
  await waitForHydration(page);
  await select(page, name);
  await expect(detailHeading(page, name)).toBeVisible();
}

/** Open the detail panel's share popup with `button` and read the link it offers. */
async function readShareLink(page: Page, button: string): Promise<string> {
  await page.getByTestId(button).click();
  return page.getByTestId("share-link").inputValue();
}

test.describe("Pages of built-in recipes", () => {
  test("a recipe's page shows it, with its author and its data file's intro", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_PAGE);

    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();
    await expect(viewer.getByText("Underbelly", { exact: true })).toBeVisible();
    await showRecipeTab(page, RecipeTab.Comments);
    await expect(viewer.getByText("About Underbelly Recipes")).toBeVisible();
    await expect(page.locator('#sidebar a[href="/recipes"]')).toHaveClass(/sidebar-item-active/);
  });

  test("a recipe's page is served with the recipe in its HTML", async ({ request }) => {
    const response = await request.get(RECIPE_PAGE);

    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain("<title>Standard Base by Underbelly | Sci-Cream</title>");
    expect(html).toContain("Skimmed Milk Powder");
  });

  test("a recipe's page leads back to the search", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_PAGE);
    await waitForHydration(page);

    await page.getByRole("link", { name: "All recipes" }).click();

    await expect(page).toHaveURL(/\/recipes$/);
  });

  test("an unknown recipe gets the site's 404, linking to the searches", async ({ page }) => {
    const response = await page.goto("/recipes/underbelly/no-such-recipe");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "recipes", exact: true })).toHaveAttribute(
      "href",
      "/recipes",
    );
  });

  test("a recipe's embed shows it, chromeless, linking to its page", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_EMBED);

    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();
    await expect(page.locator("#header")).toHaveCount(0);
    await expect(viewer.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
      "href",
      RECIPE_PAGE,
    );
  });

  test("an author's page lists their recipes, with their data file's intro", async ({ page }) => {
    await goToPageAndWaitFor(page, AUTHOR_PAGE);

    await expect(page.getByRole("heading", { name: AUTHOR_HEADING })).toBeVisible();
    await openAuthorRail(page);
    await expect(page.getByRole("link", { name: RECIPE, exact: true })).toHaveAttribute(
      "href",
      RECIPE_PAGE,
    );
    await expect(
      page.getByRole("article").getByText(/These are recipes from Underbelly's/),
    ).toBeVisible();
    await expect(page.locator('#sidebar a[href="/recipes"]')).toHaveClass(/sidebar-item-active/);
  });

  test("an author's page is served with their recipes in its HTML", async ({ request }) => {
    const response = await request.get(AUTHOR_PAGE);

    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain("<title>Recipes by Underbelly | Sci-Cream</title>");
    expect(html).toContain(`href="${RECIPE_PAGE}"`);
  });

  test("Back and Forward move between a recipe's page and its author's", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_PAGE);
    await waitForHydration(page);
    const viewer = page.getByTestId("share-viewer");
    const recipeHeading = viewer.getByRole("heading", { name: RECIPE });
    const authorHeading = page.getByRole("heading", { name: AUTHOR_HEADING });

    await viewer.getByRole("link", { name: "Underbelly", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${AUTHOR_PAGE}$`));
    await expect(authorHeading).toBeVisible();

    await openAuthorRail(page);
    await page.getByRole("link", { name: RECIPE, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${RECIPE_PAGE}$`));
    await expect(recipeHeading).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${AUTHOR_PAGE}$`));
    await expect(authorHeading).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${RECIPE_PAGE}$`));
    await expect(recipeHeading).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`${AUTHOR_PAGE}$`));
    await expect(authorHeading).toBeVisible();
  });

  test("the search opens a built-in recipe's page, and Back returns to it", async ({ page }) => {
    await selectInSearch(page, "/recipes", RECIPE, selectRecipeByName);

    await page.getByRole("link", { name: "Open recipe page" }).click();
    await expect(page).toHaveURL(new RegExp(`${RECIPE_PAGE}$`));
    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/recipes$/);
    await expect(detailHeading(page, RECIPE)).toBeVisible();
  });

  test("a built-in recipe's shared link opens its page", async ({ page }) => {
    await selectInSearch(page, "/recipes", RECIPE, selectRecipeByName);

    const link = await readShareLink(page, "share-recipe-button");
    expect(new URL(link).pathname).toBe(RECIPE_PAGE);
    await goToPageAndWaitFor(page, link);

    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();
  });

  test("an unknown author gets the site's 404", async ({ page }) => {
    const response = await page.goto("/recipes/nobody");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

/** A built-in ingredient, by a name its slug drops a `/` from, and its page. */
const INGREDIENT = "Cocoa Powder, 10/12% Fat";
const INGREDIENT_PAGE = "/ingredients/cocoa-powder-10-12-fat";

test.describe("Pages of built-in ingredients", () => {
  test("an ingredient's page shows it, with its category and data file's intro", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, INGREDIENT_PAGE);

    const viewer = page.getByTestId("ingredient-share-viewer");
    await expect(viewer.getByRole("heading", { name: INGREDIENT })).toBeVisible();
    await expect(viewer.getByText("Chocolate", { exact: true })).toBeVisible();
    await expect(viewer.getByTestId("panel-title")).toHaveText(["Specification", "Composition"]);
    await showIngredientTab(page, IngredientTab.Comments);
    await expect(viewer.getByText("About Chocolates")).toBeVisible();
    await expect(page.locator('#sidebar a[href="/ingredients"]')).toHaveClass(
      /sidebar-item-active/,
    );
  });

  test("an ingredient's page is served with its composition in its HTML", async ({ request }) => {
    const response = await request.get(INGREDIENT_PAGE);

    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${INGREDIENT} | Sci-Cream</title>`);
    expect(html).toContain(">Cocoa Butter</div></td>");
  });

  test("an ingredient's page leads back to the search", async ({ page }) => {
    await goToPageAndWaitFor(page, INGREDIENT_PAGE);
    await waitForHydration(page);

    await page.getByRole("link", { name: "All ingredients" }).click();

    await expect(page).toHaveURL(/\/ingredients$/);
  });

  test("the search opens a built-in ingredient's page, and Back returns to it", async ({
    page,
  }) => {
    await selectInSearch(page, "/ingredients", INGREDIENT, selectIngredientByName);

    await page.getByRole("link", { name: "Open ingredient page" }).click();
    await expect(page).toHaveURL(new RegExp(`${INGREDIENT_PAGE}$`));
    const viewer = page.getByTestId("ingredient-share-viewer");
    await expect(viewer.getByRole("heading", { name: INGREDIENT })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/ingredients$/);
    await expect(detailHeading(page, INGREDIENT)).toBeVisible();
  });

  test("a built-in ingredient's shared link opens its page", async ({ page }) => {
    await selectInSearch(page, "/ingredients", INGREDIENT, selectIngredientByName);

    const link = await readShareLink(page, "share-ingredient-button");
    expect(new URL(link).pathname).toBe(INGREDIENT_PAGE);
    await goToPageAndWaitFor(page, link);

    const viewer = page.getByTestId("ingredient-share-viewer");
    await expect(viewer.getByRole("heading", { name: INGREDIENT })).toBeVisible();
  });

  test("an unknown ingredient gets the site's 404", async ({ page }) => {
    const response = await page.goto("/ingredients/no-such-ingredient");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

test.describe("Links from one built-in entry to another", () => {
  test("a built-in recipe's ingredient opens that ingredient's page", async ({ page }) => {
    await selectInSearch(page, "/recipes", RECIPE, selectRecipeByName);

    await page
      .locator(".search-detail-panel")
      .getByRole("link", { name: "Skimmed Milk Powder", exact: true })
      .click();

    await expect(page).toHaveURL(/\/ingredients\/skimmed-milk-powder$/);
    const viewer = page.getByTestId("ingredient-share-viewer");
    await expect(viewer.getByRole("heading", { name: "Skimmed Milk Powder" })).toBeVisible();
  });

  test("an alias's page opens the entry it stands for", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients/whole-milk");
    await waitForHydration(page);
    const viewer = page.getByTestId("ingredient-share-viewer");

    // Beside its "Alias" badge, and again over its spec
    const links = viewer.getByRole("link", { name: "3.25% Milk", exact: true });
    await expect(links).toHaveCount(2);
    await links.first().click();

    await expect(page).toHaveURL(/\/ingredients\/3-25-milk$/);
    await expect(viewer.getByRole("heading", { name: "3.25% Milk" })).toBeVisible();
  });

  test("an entry's notes open the entry they name", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients/salted-butter");
    await waitForHydration(page);
    const viewer = page.getByTestId("ingredient-share-viewer");

    await showIngredientTab(page, IngredientTab.Comments);
    await viewer.getByRole("link", { name: "USDA Salted Butter", exact: true }).click();

    await expect(page).toHaveURL(/\/ingredients\/usda-salted-butter$/);
    await expect(viewer.getByRole("heading", { name: "USDA Salted Butter" })).toBeVisible();
  });

  test("a recipe's embed opens its ingredients' pages in a new tab", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_EMBED);

    const link = page
      .getByTestId("share-viewer")
      .getByRole("link", { name: "Skimmed Milk Powder", exact: true });
    await expect(link).toHaveAttribute("href", "/ingredients/skimmed-milk-powder");
    await expect(link).toHaveAttribute("target", "_blank");
  });
});
