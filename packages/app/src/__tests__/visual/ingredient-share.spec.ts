import { test, expect } from "@playwright/test";

import { getIngredientTab, goToPageAndWaitFor, selectIngredientByName } from "@/__tests__/e2e/util";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "@/__tests__/visual/assets";
import { setViewportHeightForAllAppContentScreenshot } from "@/__tests__/visual/util";
import { IngredientTab } from "@/lib/ingredient-tab";

test.describe("Visual Regression: Ingredient Share Dialog", () => {
  test("share dialog - built-in ingredient", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients");
    await selectIngredientByName(page, "Sucrose");
    await page.getByTestId("share-ingredient-button").click();

    const dialog = page.getByTestId("share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("share-link")).toHaveValue(/\/ingredients\/sucrose$/);

    // The link carries the origin, which varies by run; mask it so the snapshot pins the dialog's
    // chrome and layout rather than its URL.
    await expect
      .soft(dialog)
      .toHaveScreenshot("ingredient-share-dialog.png", { mask: [page.getByTestId("share-link")] });
  });
});

test.describe("Visual Regression: Ingredient Share Viewer", () => {
  test("built-in ingredient page", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients/cocoa-powder-10-12-fat");
    await expect(page.getByTestId("panel-title")).toHaveText(["Specification", "Composition"]);

    await setViewportHeightForAllAppContentScreenshot(page);
    await expect
      .soft(page.getByTestId("ingredient-share-viewer"))
      .toHaveScreenshot("ingredient-page.png");
  });

  test("built-in ingredient page - on a phone, with no comments", async ({ page }) => {
    await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
    await goToPageAndWaitFor(page, "/ingredients/3-25-milk");
    await expect(getIngredientTab(page, IngredientTab.Comments)).toBeDisabled();

    await expect
      .soft(page.getByTestId("ingredient-share-viewer"))
      .toHaveScreenshot("ingredient-page-phone.png");
  });

  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    test(`composition header and its settings${theme}`, async ({ page }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndWaitFor(page, "/ingredients/cocoa-powder-10-12-fat");

      const composition = page.getByTestId("ingredient-composition-frame");
      const header = composition.getByTestId("panel-header");
      await expect.soft(header).toHaveScreenshot(`ingredient-page-composition-header${theme}.png`);

      await header.getByTestId("panel-settings-button").click();
      const settings = page.getByTestId("panel-settings-panel");
      await expect(settings).toBeVisible();
      await expect
        .soft(settings)
        .toHaveScreenshot(`ingredient-page-composition-settings${theme}.png`);
    });
  }
});
