import { test, expect } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  fillRecipeAndWaitForUpdate,
  getIngredientQtyInputAtIdx,
  goToPageAndWaitFor,
} from "@/__tests__/e2e/util";

test.describe("Recipe Editor", () => {
  test("a click on a grams field's arrows first only focuses it, without stepping", async ({
    page,
    browserName,
    isMobile,
  }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    const qty = getIngredientQtyInputAtIdx(page, 2);
    const before = await qty.inputValue();
    const box = (await qty.boundingBox())!;
    // Where the up arrow sits, at the field's right end, once the field has focus
    const arrow = { x: box.x + box.width - 6, y: box.y + box.height * 0.3 };

    await page.mouse.click(arrow.x, arrow.y);
    await expect(qty).toBeFocused();
    await expect(qty).toHaveValue(before);

    // Focused, the arrows show and step the value: checked in desktop Chromium, as Firefox and
    // mobile show none
    if (browserName === "chromium" && !isMobile) {
      await page.mouse.click(arrow.x, arrow.y);
      await expect(qty).not.toHaveValue(before);
    }
  });

  test("the Total's lock-all lines up with the rows' locks", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    // Locked rows show their locks on touch too, where the remove buttons beside them are hidden
    await page.getByTestId("recipe-lock-all").click();
    const lockAll = (await page.getByTestId("recipe-lock-all").boundingBox())!;
    const rowLock = (await page.getByTestId("recipe-row-0-lock-toggle").boundingBox())!;

    expect(lockAll.x).toBeCloseTo(rowLock.x, 0);
    expect(lockAll.width).toBeCloseTo(rowLock.width, 0);
  });

  test("a row's ingredient page opens in place, and Back returns to the recipe", async ({
    page,
  }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    // An edit made just before leaving is kept too
    const qty = getIngredientQtyInputAtIdx(page, 0);
    await qty.fill("123");
    await page.getByTestId("recipe-row-0-expand").click();
    await page.getByTestId("recipe-row-0-details").getByRole("link").click();

    await expect(page).toHaveURL(/\/ingredients\//);
    expect(page.context().pages()).toHaveLength(1);

    await page.goBack();
    await expect(getIngredientQtyInputAtIdx(page, 0)).toHaveValue("123");
  });

  test("Back from a row's ingredient page opens that row's details again", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);

    await page.getByTestId("recipe-row-1-expand").click();
    await page.getByTestId("recipe-row-1-details").getByRole("link").click();
    await expect(page).toHaveURL(/\/ingredients\//);

    await page.goBack();
    await expect(page.getByTestId("recipe-row-1-details")).toBeVisible();
    await expect(page.getByTestId("recipe-row-1-expand")).toHaveAttribute("aria-expanded", "true");
  });
});
