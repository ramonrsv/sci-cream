import { expect, type Page } from "@playwright/test";

import {
  clearFocusAndHover,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectIngredientByName,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { TEST_USER_B } from "@/__tests__/seed-assets";

/** Shots for the guide's Ingredients page, `content/docs/guide/ingredients.md`. */

/** The ingredients page at a laptop's width; its list and detail are 75% of the viewport's height */
const PAGE_VIEWPORT = { width: 1280, height: 930 };

/** A height that fits the whole of the built-in's detail, its notes included, with little spare */
const DETAIL_VIEWPORT = { width: 1280, height: 1220 };

/** A height that fits the saved ingredient's shorter detail */
const SAVED_VIEWPORT = { width: 1280, height: 740 };

/** The page shot's search, and the alias it selects */
const PAGE_QUERY = "whole milk";
const PAGE_INGREDIENT = "Whole Milk";

/** A built-in in a data file with an intro, with notes of its own and a spec of several parts */
const DETAIL_INGREDIENT = "30% Milk Chocolate";

/** TEST_USER_B's seeded ingredient */
const SAVED_INGREDIENT = "Fructose (User-Defined)";

/** Open the ingredients page, signed out, and select `name` after searching for `query`. */
async function openIngredient(
  page: Page,
  viewport: { width: number; height: number },
  query: string,
  name: string,
) {
  await page.setViewportSize(viewport);
  await goToPageAndWaitFor(page, "/ingredients");
  await waitForHydration(page);
  await page.getByRole("searchbox").fill(query);
  await selectIngredientByName(page, name);
  await clearFocusAndHover(page);
}

/** The row under a detail's title: the category, any alias's target, and built-in or saved */
function metaRow(detail: ReturnType<Page["getByTestId"]>) {
  // The composition beside the spec has a heading of its own, so take the first
  return detail.locator("h2").first().locator("xpath=following-sibling::div[1]");
}

guideShot("page", async ({ page }) => {
  await openIngredient(page, PAGE_VIEWPORT, PAGE_QUERY, PAGE_INGREDIENT);
  const detail = page.getByTestId("search-detail-panel");

  return {
    name: ["ingredients", "page"],
    frame: page.locator("#ingredient-search"),
    callouts: [
      { label: "A", target: page.getByRole("searchbox") },
      { label: "B", target: page.getByTestId("source-toggle"), placement: "top-right" },
      {
        label: "C",
        target: page.getByRole("group", { name: "Filter by category" }),
        placement: "right",
      },
      { label: "D", target: page.getByTestId("list-count"), placement: "left" },
      { label: "E", target: page.locator(".search-list-item-active"), placement: "bottom-left" },
      { label: "F", target: metaRow(detail), placement: "bottom-left" },
      { label: "G", target: detail, placement: "bottom-right" },
    ],
  };
});

guideShot("detail", async ({ page }) => {
  await openIngredient(page, DETAIL_VIEWPORT, "milk chocolate", DETAIL_INGREDIENT);
  const detail = page.getByTestId("search-detail-panel");
  const intro = detail.locator("details");

  return {
    name: ["ingredients", "detail"],
    frame: detail,
    callouts: [
      // The category's tag, the first under the title
      { label: "A", target: metaRow(detail).locator("> *").first() },
      { label: "B", target: detail.getByTestId("detail-panel-actions"), placement: "top-right" },
      { label: "C", target: detail.getByTestId("ingredient-parts") },
      { label: "D", target: detail.getByTestId("ingredient-spec"), placement: "left" },
      // The spec's documentation, under the spec
      {
        label: "E",
        target: detail.locator("[data-testid=ingredient-spec] + p"),
        placement: "bottom-left",
      },
      {
        label: "F",
        target: detail.getByTestId("ingredient-composition-frame"),
        placement: "top-right",
      },
      { label: "G", target: intro.locator("summary") },
      // The ingredient's own notes, right after its data file's
      { label: "H", target: intro.locator("xpath=following-sibling::*[1]") },
    ],
  };
});

guideShot("saved", async ({ page }) => {
  await page.setViewportSize(SAVED_VIEWPORT);
  await goToPageAndWaitFor(page, "/calculator");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);

  await goToPageAndWaitFor(page, "/ingredients");
  await waitForHydration(page);
  await page.getByRole("radio", { name: "Saved", exact: true }).click();
  await selectIngredientByName(page, SAVED_INGREDIENT);
  const detail = page.getByTestId("search-detail-panel");
  await expect(detail.getByRole("heading", { name: SAVED_INGREDIENT })).toBeVisible();
  await clearFocusAndHover(page);

  return {
    name: ["ingredients", "saved"],
    frame: page.locator("#ingredient-search"),
    callouts: [
      { label: "A", target: page.getByTestId("source-toggle"), placement: "top-right" },
      { label: "B", target: page.locator(".search-list-item-active"), placement: "bottom-left" },
      {
        label: "C",
        target: metaRow(detail).locator(".meta-tag", { hasText: "saved" }),
        placement: "right",
      },
      { label: "D", target: detail.getByTestId("detail-panel-actions"), placement: "top-right" },
    ],
  };
});
