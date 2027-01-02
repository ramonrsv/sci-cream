import { test, expect, type Page } from "@playwright/test";

import { TEST_USER_B } from "@/__tests__/seed-assets";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "@/__tests__/visual/assets";
import { captureFullContent } from "@/__tests__/visual/util";
import {
  getIngredientTab,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectIngredientByName,
} from "@/__tests__/e2e/util";
import { IngredientTab } from "@/lib/ingredient-tab";

const INGREDIENTS_URL = "/ingredients";

/** Navigate to the ingredients page and wait for the WASM-backed search to be ready */
async function goToIngredientsPage(page: Page) {
  await goToPageAndWaitFor(page, INGREDIENTS_URL);
}

test.describe("Visual Regression: Ingredient Search", () => {
  test("empty state - no ingredient selected", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToIngredientsPage(page);

    await expect(page.locator(".search-empty")).toBeVisible();
    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-empty.png");
  });

  test("ingredient selected", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "Sucrose");

    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-selected.png");

    await expect(page.locator(".search-list-item-active")).toBeVisible();
    await expect
      .soft(page.locator(".search-list-item-active"))
      .toHaveScreenshot("ingredient-search-active-list-item.png");
  });

  test("ingredient selected - detail panel with spec and composition", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "Sealtest 3.25% Milk");

    // No Load button on the read-only ingredients page
    await expect(page.getByRole("button", { name: "Load" })).toHaveCount(0);

    const detailPanel = page.locator(".search-detail-panel");
    // The 'comments' field is removed; the full text renders as a paragraph below
    await expect(detailPanel.getByTestId("ingredient-spec")).not.toContainText("comments");
    // The reference footnote links its title. Scoped to the comments prose because the
    // spec's rustdoc links sit in the same panel.
    await expect(detailPanel.locator(".prose").getByRole("link")).toBeVisible();
    // The spec type links to its rustdoc page
    await expect(detailPanel.getByRole("link", { name: "DairyLabelSpec" })).toHaveAttribute(
      "href",
      "/rustdoc/sci_cream/specs/dairy/label/struct.DairyLabelSpec.html",
    );

    expect(await captureFullContent(page, page.getByTestId("search-detail-panel"))).toMatchSnapshot(
      `ingredient-search-detail-panel.png`,
    );
  });

  test("ingredient notes - a <code> group's equation, as joined code", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "USDA Milk Chocolate");

    // gen-data rewrites `<code>` groups as joined code spans, since the app prints HTML as text.
    // The panel's text holds its file intro's as well, even collapsed.
    const panel = page.locator(".search-detail-panel");
    await expect(panel).not.toContainText("<code>");

    const equation = panel.locator(".prose li", { hasText: "MSNF / (1 -" });
    await expect(equation.locator("code", { hasText: "MSNF / (1 -" })).toBeVisible();
    const link = equation.getByRole("link", { name: "STD_BUTTERFAT_IN_WHOLE_MILK_POWDER" });
    await expect(link).toHaveAttribute(
      "href",
      /^\/rustdoc\/sci_cream\/.*\/constant\.STD_BUTTERFAT_IN_WHOLE_MILK_POWDER\.html$/,
    );

    // Just the equation's item, so edits elsewhere in the notes leave the snapshot alone
    await expect.soft(equation).toHaveScreenshot("ingredient-search-notes-code-group.png");
  });

  test("alias selected - 'Alias' badge in detail header", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "Whole Milk");

    const detailPanel = page.locator(".search-detail-panel");
    // Use { exact: true } so the substring match doesn't also hit the JSON viewer's
    // "alias": / "for": keys (Playwright's getByText is case-insensitive substring by default).
    await expect(detailPanel.getByText("Alias", { exact: true })).toBeVisible();
    await expect(detailPanel.getByText("Dairy", { exact: true })).toBeVisible();
    // The literal "alias for X" prose was removed in favour of the badge
    await expect(detailPanel.getByText(/alias for/i)).toHaveCount(0);

    await expect.soft(detailPanel).toHaveScreenshot("ingredient-search-detail-panel-alias.png");
  });

  test("saved selected - shows 'saved' source badge", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToIngredientsPage(page);
    // Source-filter to Saved so we don't accidentally pick a built-in entry with the same name
    await page.getByRole("radio", { name: "Saved" }).click();
    await selectIngredientByName(page, "Fructose (User-Defined)");

    const detailPanel = page.locator(".search-detail-panel");
    await expect(detailPanel.getByText("saved")).toBeVisible();

    await expect.soft(detailPanel).toHaveScreenshot("ingredient-search-detail-panel-saved.png");
  });

  test("search query - filtered list", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToIngredientsPage(page);

    await page.locator('input[type="search"]').fill("Sucrose");

    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-query-some-results.png");
  });

  test("search query - no results", async ({ page }) => {
    await goToIngredientsPage(page);

    await page.locator('input[type="search"]').fill("zzz-no-match");

    await expect(page.getByText("No ingredients found.")).toBeVisible();
    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-query-no-results.png");
  });

  test("source filter - built-in only (user logged in)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToIngredientsPage(page);

    await page.getByRole("radio", { name: "Built-in" }).click();

    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-source-builtin.png");
  });

  test("source filter - saved only (user logged in)", async ({ page }) => {
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToIngredientsPage(page);

    await page.getByRole("radio", { name: "Saved" }).click();
    // TEST_USER_B is seeded with the user-defined Fructose spec
    await expect(page.getByText("Fructose (User-Defined)")).toBeVisible();

    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-source-saved.png");
  });

  test("source filter - saved only (empty, user not logged in)", async ({ page }) => {
    await goToIngredientsPage(page);

    await page.getByRole("radio", { name: "Saved" }).click();

    await expect(page.getByText("No ingredients found.")).toBeVisible();
    await expect
      .soft(page.locator("#ingredient-search"))
      .toHaveScreenshot("ingredient-search-source-saved-empty.png");
  });
});

// The spec, the first tab, is in the layout shots of the ingredients page
test.describe("Visual Regression: Ingredient Tabs on a Phone", () => {
  const { viewport, hasTouch } = VIEWPORT_MOBILE_SMALL_PORTRAIT;
  test.use({ viewport, hasTouch });

  test("composition", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "Sealtest 3.25% Milk");
    await getIngredientTab(page, IngredientTab.Composition).click();

    await expect(page.getByTestId("ingredient-composition-frame")).toBeVisible();
    await expect.soft(page).toHaveScreenshot("ingredient-tabs-phone-composition.png");
  });

  test("comments, under the data file's intro", async ({ page }) => {
    await goToIngredientsPage(page);
    await selectIngredientByName(page, "Cocoa Powder, 10/12% Fat");
    await getIngredientTab(page, IngredientTab.Comments).click();

    await expect(page.getByText("About Chocolates")).toBeVisible();
    await expect.soft(page).toHaveScreenshot("ingredient-tabs-phone-comments.png");
  });
});
