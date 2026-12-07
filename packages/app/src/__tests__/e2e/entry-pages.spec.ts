import { test, expect } from "@playwright/test";

import { goToPageAndWaitFor, waitForHydration } from "@/__tests__/e2e/util";

/** A built-in recipe, its page, and its page's embed. */
const RECIPE = "Standard Base";
const RECIPE_PAGE = "/recipes/underbelly/standard-base";
const RECIPE_EMBED = "/share/embed/recipes/underbelly/standard-base";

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
});
