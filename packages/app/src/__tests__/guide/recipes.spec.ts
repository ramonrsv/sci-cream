import { expect, type Page } from "@playwright/test";

import {
  clearFocusAndHover,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectRecipeByName,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { TEST_USER_B } from "@/__tests__/seed-assets";

/** Shots for the guide's Recipes page, `content/docs/guide/recipes.md`. */

/**
 * The recipes page at a laptop's width. Its list and detail are three quarters of the viewport's
 * height, which here cuts the detail off between its properties and its intro.
 */
const PAGE_VIEWPORT = { width: 1280, height: 930 };

/** Heights that fit the whole of each recipe's detail, its comments included, with little spare */
const DETAIL_VIEWPORT = { width: 1280, height: 1140 };
const SAVED_VIEWPORT = { width: 1280, height: 1280 };

/** The built-in recipe the page and detail shots show, found by its author's name. */
const BUILT_IN_QUERY = "underbelly";
const BUILT_IN_RECIPE = "Standard Base";

/** TEST_USER_B's seeded recipe, with two rated versions, a star and comments. */
const SAVED_RECIPE = "Chocolate Ice Cream";

/** Open the recipes page, signed out, on {@link BUILT_IN_RECIPE}. Returns the page's search. */
async function openBuiltIn(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await goToPageAndWaitFor(page, "/recipes");
  await waitForHydration(page);
  await page.getByRole("searchbox").fill(BUILT_IN_QUERY);
  await selectRecipeByName(page, BUILT_IN_RECIPE);
  await clearFocusAndHover(page);
  return page.locator("#recipe-search");
}

guideShot("page", async ({ page }) => {
  const search = await openBuiltIn(page, PAGE_VIEWPORT);
  // The favourites and rating filters sit beside the source tabs, too close for a badge each
  const filters = page.getByTestId("source-toggle").locator("..");

  return {
    name: ["recipes", "page"],
    frame: search,
    callouts: [
      { label: "A", target: page.getByRole("searchbox") },
      { label: "B", target: filters, placement: "top-right" },
      { label: "C", target: page.getByTestId("list-count"), placement: "left" },
      { label: "D", target: page.locator(".search-list-item-active"), placement: "bottom-left" },
      { label: "E", target: page.getByTestId("search-detail-panel"), placement: "bottom-right" },
    ],
  };
});

guideShot("detail", async ({ page }) => {
  await openBuiltIn(page, DETAIL_VIEWPORT);
  const detail = page.getByTestId("search-detail-panel");
  const intro = detail.locator("details");

  return {
    name: ["recipes", "detail"],
    frame: detail,
    callouts: [
      { label: "A", target: detail.getByRole("link", { name: "Underbelly", exact: true }) },
      { label: "B", target: detail.getByTestId("detail-panel-actions"), placement: "top-right" },
      { label: "C", target: detail.getByRole("table"), placement: "bottom-left" },
      { label: "D", target: detail.getByTestId("recipe-properties-frame"), placement: "top-right" },
      { label: "E", target: intro.locator("summary") },
      // The recipe's own comments, right after its author's notes
      { label: "F", target: intro.locator("xpath=following-sibling::*[1]") },
    ],
  };
});

guideShot("saved", async ({ page }) => {
  await page.setViewportSize(SAVED_VIEWPORT);
  await goToPageAndWaitFor(page, "/calculator");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);

  await goToPageAndWaitFor(page, "/recipes");
  await waitForHydration(page);
  // The built-ins have their own "Chocolate Ice Cream"; the Saved filter picks the seeded one
  await page.getByRole("radio", { name: "Saved", exact: true }).click();
  await selectRecipeByName(page, SAVED_RECIPE);
  const detail = page.getByTestId("search-detail-panel");
  await expect(detail.getByText("bumped sucrose by 5g")).toBeVisible();
  await clearFocusAndHover(page);

  return {
    name: ["recipes", "saved"],
    frame: detail,
    callouts: [
      { label: "A", target: detail.getByTestId("detail-panel-actions"), placement: "top-right" },
      { label: "B", target: detail.getByRole("combobox", { name: "Recipe version" }) },
      // The version's buttons: its rating, Edit version details and Delete this version
      {
        label: "C",
        target: detail.getByTestId("rating-toggle").locator(".."),
        placement: "top-right",
      },
      // The comments field with its Save comments button
      { label: "D", target: detail.getByRole("button", { name: "Save comments" }).locator("..") },
    ],
  };
});
