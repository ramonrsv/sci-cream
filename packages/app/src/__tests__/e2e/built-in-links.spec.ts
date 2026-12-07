import { test, expect, type Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  navigateViaSidebar,
  selectIngredientByName,
  selectRecipeByName,
  showSidebarItems,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/** A built-in recipe, and the link to it by name. */
const RECIPE = "Standard Base";
const RECIPE_LINK = "/recipes?name=Standard+Base&author=Underbelly";

/** Another built-in recipe by the same author, to pick after following the link. */
const OTHER_RECIPE = "French Variation";

/** The detail panel's heading for `name`, shown while that entry is selected. */
function detailHeading(page: Page, name: string) {
  return page.locator(".search-detail-panel").getByRole("heading", { name, exact: true });
}

/** Open `url` cold and wait for the link to apply, which it does after hydration. */
async function openLink(page: Page, url: string) {
  await goToPageAndWaitFor(page, url);
  await waitForHydration(page);
}

/** Open the detail panel's share popup with `button` and read the link it offers. */
async function readShareLink(page: Page, button: string): Promise<string> {
  await page.getByTestId(button).click();
  return page.getByTestId("share-link").inputValue();
}

test.describe("Links to built-in entries", () => {
  test("/recipes opens on the recipe a link names, and drops the link from the URL", async ({
    page,
  }) => {
    await openLink(page, RECIPE_LINK);

    await expect(detailHeading(page, RECIPE)).toBeVisible();
    await expect(page.locator('.search-list-item[aria-current="true"]')).toContainText(RECIPE);
    await expect(page).toHaveURL(/\/recipes$/);
  });

  test("/recipes lists the linked recipe whatever the stored filters, which stay", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, "/recipes");
    // The Saved source and Favourites-only, which each hide every built-in recipe
    await page.evaluate(
      ([sourceKey, favouritesKey]) => {
        localStorage.setItem(sourceKey, JSON.stringify("saved"));
        localStorage.setItem(favouritesKey, JSON.stringify(true));
      },
      [`${STORAGE_KEYS.recipeSearch}:source`, `${STORAGE_KEYS.recipeSearch}:favourites`],
    );

    await openLink(page, RECIPE_LINK);

    await expect(detailHeading(page, RECIPE)).toBeVisible();
    await expect(page.locator('.search-list-item[aria-current="true"]')).toContainText(RECIPE);
    await expect(page.getByTestId("favourites-filter")).toHaveAttribute("aria-pressed", "true");
  });

  test("Back to /recipes keeps the recipe picked after following a link", async ({ page }) => {
    await openLink(page, RECIPE_LINK);
    await expect(detailHeading(page, RECIPE)).toBeVisible();
    await showSidebarItems(page);

    await selectRecipeByName(page, OTHER_RECIPE);
    await navigateViaSidebar(page, "/calculator");
    await page.goBack();

    await expect(page).toHaveURL(/\/recipes$/);
    await expect(detailHeading(page, OTHER_RECIPE)).toBeVisible();
  });

  test("/recipes tells of a link naming no built-in recipe", async ({ page }) => {
    await openLink(page, "/recipes?name=No+Such+Recipe");

    await expect(page.getByText('No built-in recipe named "No Such Recipe".')).toBeVisible();
  });

  test("/ingredients opens on the ingredient a link names", async ({ page }) => {
    await openLink(page, "/ingredients?name=35%25+Cream");

    await expect(detailHeading(page, "35% Cream")).toBeVisible();
    await expect(page).toHaveURL(/\/ingredients$/);
  });

  test("a built-in recipe's shared link opens it", async ({ page }) => {
    await goToPageAndWaitFor(page, "/recipes");
    await waitForHydration(page);
    await selectRecipeByName(page, RECIPE);

    await openLink(page, await readShareLink(page, "share-recipe-button"));

    await expect(detailHeading(page, RECIPE)).toBeVisible();
  });

  test("a built-in ingredient's shared link opens it", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients");
    await waitForHydration(page);
    await selectIngredientByName(page, "35% Cream");

    await openLink(page, await readShareLink(page, "share-ingredient-button"));

    await expect(detailHeading(page, "35% Cream")).toBeVisible();
  });

  test("/share/embed shows a built-in recipe by name, linking to its page", async ({ page }) => {
    await openLink(page, "/share/embed?name=Standard+Base&author=Underbelly");

    const viewer = page.getByTestId("share-viewer");
    await expect(viewer.getByRole("heading", { name: RECIPE })).toBeVisible();
    await expect(viewer.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
      "href",
      "/recipes/underbelly/standard-base",
    );
  });
});
