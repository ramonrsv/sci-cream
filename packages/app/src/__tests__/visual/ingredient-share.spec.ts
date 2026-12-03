import { test, expect } from "@playwright/test";

import { goToPageAndWaitFor, selectIngredientByName } from "@/__tests__/e2e/util";

test.describe("Visual Regression: Ingredient Share Dialog", () => {
  test("share dialog - built-in ingredient", async ({ page }) => {
    await goToPageAndWaitFor(page, "/ingredients");
    await selectIngredientByName(page, "Sucrose");
    await page.getByTestId("share-ingredient-button").click();

    const dialog = page.getByTestId("share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("share-link")).toHaveValue(/\/ingredients\?name=Sucrose$/);

    // The link carries the origin, which varies by run; mask it so the snapshot pins the dialog's
    // chrome and layout rather than its URL.
    await expect(dialog).toHaveScreenshot("ingredient-share-dialog.png", {
      mask: [page.getByTestId("share-link")],
    });
  });
});
