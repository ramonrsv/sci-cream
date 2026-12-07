import { test, expect } from "@playwright/test";

import { goToPageAndWaitFor, waitForHydration } from "@/__tests__/e2e/util";

/** A built-in recipe, its page, and its page's embed, and its author's page. */
const RECIPE = "Standard Base";
const RECIPE_PAGE = "/recipes/underbelly/standard-base";
const RECIPE_EMBED = "/share/embed/recipes/underbelly/standard-base";
const AUTHOR_PAGE = "/recipes/underbelly";
const AUTHOR_HEADING = "Recipes by Underbelly";

test.describe("Pages of built-in recipes", () => {
  test("a recipe's page shows it, with its author and its data file's intro", async ({ page }) => {
    await goToPageAndWaitFor(page, RECIPE_PAGE);

    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();
    await expect(viewer.getByText("Underbelly", { exact: true })).toBeVisible();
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
    await expect(page.getByRole("link", { name: RECIPE, exact: true })).toHaveAttribute(
      "href",
      RECIPE_PAGE,
    );
    await expect(page.getByRole("region", { name: "About Underbelly Recipes" })).toBeVisible();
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
    await expect(viewer.locator("#key-filter-select")).toBeVisible();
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
    expect(html).toContain(">Cocoa Butter</td>");
  });

  test("an ingredient's page leads back to the search", async ({ page }) => {
    await goToPageAndWaitFor(page, INGREDIENT_PAGE);
    await waitForHydration(page);

    await page.getByRole("link", { name: "All ingredients" }).click();

    await expect(page).toHaveURL(/\/ingredients$/);
  });

  test("an unknown ingredient gets the site's 404", async ({ page }) => {
    const response = await page.goto("/ingredients/no-such-ingredient");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
