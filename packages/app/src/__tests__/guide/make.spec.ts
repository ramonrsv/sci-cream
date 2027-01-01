import { expect, type Page } from "@playwright/test";

import {
  addRecipeToBatch,
  clearFocusAndHover,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  showBatchEditor,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { TEST_USER_B } from "@/__tests__/seed-assets";
import type { RecipeStore } from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/** Shots for the guide's Make page, `content/docs/guide/make.md`. */

/** The make page at a laptop's width, tall enough for the whole of the batch in its editor */
const PAGE_VIEWPORT = { width: 1280, height: 830 };

/** TEST_USER_B's seeded batch of two recipes, which share "Sucrose", with notes and a star */
const SAVED_BATCH = "Friday tasting batch";

/** The cells the page and checklist shots tick: all of recipe A, and one of recipe B's */
const TICKED = [
  ["Strawberry", 0],
  ["Sucrose", 0],
  ["Water", 0],
  ["Whole Milk", 1],
] as const;

/** The builder shot's batch: a saved recipe with two versions, and a calculator slot's recipe */
const BUILDER_TITLE = "Chocolate and sorbet";
const BUILDER_DATE = "2026-07-25";
const BUILDER_SAVED_RECIPE = "Chocolate Ice Cream";
const BUILDER_NOTES = "Age both overnight. Churn the sorbet first.";
const SLOTS: RecipeStore[] = [
  { name: "Strawberry Sorbet", serializedRows: "Strawberry\t300\nSucrose\t100\nWater\t250" },
  { name: "", serializedRows: "" },
  { name: "", serializedRows: "" },
];

/** Sign in as TEST_USER_B and open the make page. */
async function openSignedIn(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await goToPageAndWaitFor(page, "/calculator");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);
  await goToPageAndWaitFor(page, "/make-recipe");
  await waitForHydration(page);
  await expect(page.getByTestId("make-recipe-view")).toBeVisible();
}

/** Load {@link SAVED_BATCH} into the editor and tick {@link TICKED}. */
async function openSavedBatch(page: Page) {
  await openSignedIn(page, PAGE_VIEWPORT);
  await page.getByTestId("batch-list").getByRole("button", { name: SAVED_BATCH }).click();
  await expect(page.getByTestId("batch-checklist")).toBeVisible();
  for (const [name, recipe] of TICKED) {
    await page.getByTestId(`checklist-cell-${String(recipe)}-${name}`).click();
  }
  await expect(page.getByTestId("batch-progress")).toHaveText("4 of 6 weighed");
  await clearFocusAndHover(page);
}

guideShot("page", async ({ page }) => {
  await openSavedBatch(page);
  const view = page.getByTestId("make-recipe-view");

  return {
    name: ["make", "page"],
    frame: view,
    callouts: [
      { label: "A", target: view.getByRole("searchbox") },
      { label: "B", target: page.getByTestId("new-batch-button"), placement: "left" },
      { label: "C", target: page.locator(".search-list-item-active"), placement: "bottom-left" },
      { label: "D", target: page.getByTestId("batch-editor"), placement: "bottom-right" },
    ],
  };
});

guideShot("checklist", async ({ page }) => {
  await openSavedBatch(page);
  const editor = page.getByTestId("batch-editor");
  const header = page.getByTestId("checklist-header");
  /** A row's ingredient name, its first cell, which a done row strikes through */
  const nameCell = (name: string) =>
    page.getByTestId(`checklist-row-${name}`).locator("td").first();

  return {
    name: ["make", "checklist"],
    frame: editor,
    callouts: [
      { label: "A", target: page.getByTestId("batch-progress"), placement: "right" },
      {
        label: "B",
        target: page.getByTestId("save-batch-button").locator(".."),
        placement: "top-right",
      },
      { label: "C", target: header.getByRole("columnheader", { name: "Total (g)" }) },
      { label: "D", target: header.getByTestId("recipe-badge-0"), placement: "top-right" },
      { label: "E", target: nameCell("Sucrose"), placement: "left" },
      { label: "F", target: page.getByTestId("checklist-cell-0-Sucrose"), placement: "top-right" },
      { label: "G", target: nameCell("Whole Milk"), placement: "left" },
    ],
  };
});

guideShot("builder", async ({ page }) => {
  await page.addInitScript(
    ([key, stores]) => window.localStorage.setItem(key as string, JSON.stringify(stores)),
    [STORAGE_KEYS.recipeStores, SLOTS] as const,
  );
  await openSignedIn(page, PAGE_VIEWPORT);
  await showBatchEditor(page);

  await page.getByTestId("batch-title").fill(BUILDER_TITLE);
  await page.getByTestId("batch-date").fill(BUILDER_DATE);
  await page.getByTestId("batch-add-recipe").click();
  await page.getByTestId("recipe-picker-input").fill(BUILDER_SAVED_RECIPE);
  await page
    .getByTestId("recipe-picker-option")
    .filter({ hasText: "versions" })
    .filter({ hasText: BUILDER_SAVED_RECIPE })
    .first()
    .click();
  await addRecipeToBatch(page, "slot:0");
  await page.getByTestId("batch-notes").fill(BUILDER_NOTES);
  await expect(page.getByTestId("builder-row-1")).toBeVisible();
  await clearFocusAndHover(page);

  const builder = page.getByTestId("batch-builder");
  const row = page.getByTestId("builder-row-0");

  return {
    name: ["make", "builder"],
    frame: builder,
    callouts: [
      { label: "A", target: page.getByTestId("batch-title"), placement: "left" },
      { label: "B", target: page.getByTestId("batch-date"), placement: "top-right" },
      { label: "C", target: row.getByTestId("builder-color-button"), placement: "left" },
      { label: "D", target: row.getByRole("combobox") },
      { label: "E", target: row.locator(".comp-val"), placement: "left" },
      { label: "F", target: page.getByTestId("builder-remove-0"), placement: "right" },
      { label: "G", target: page.getByTestId("batch-add-recipe"), placement: "bottom-left" },
      { label: "H", target: page.getByTestId("batch-notes"), placement: "bottom-left" },
    ],
  };
});
