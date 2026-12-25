import { devices, expect, test, type Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  selectIngredientByName,
  selectRecipeByName,
  showBatchEditor,
  showSearchList,
  waitForHydration,
} from "@/__tests__/e2e/util";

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
