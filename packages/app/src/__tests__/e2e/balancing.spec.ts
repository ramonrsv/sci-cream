import { test, expect } from "@playwright/test";

import { RecipeID } from "@/__tests__/assets";
import {
  fillRecipeAndWaitForUpdate,
  goToPageAndWaitFor,
  showCalculatorPanel,
} from "@/__tests__/e2e/util";

test.describe("Balancing", () => {
  test("a click on a target's arrows first only focuses it, without stepping", async ({
    page,
    browserName,
    isMobile,
  }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);
    await showCalculatorPanel(page, "balancing");

    const target = page.locator('#balancing-panel input[data-testid$="-target"]').first();
    await target.scrollIntoViewIfNeeded();
    await target.fill("10");
    await target.blur();
    const box = (await target.boundingBox())!;
    // Where the up arrow sits, at the field's right end, once the field has focus
    const arrow = { x: box.x + box.width - 6, y: box.y + box.height * 0.3 };

    await page.mouse.click(arrow.x, arrow.y);
    await expect(target).toBeFocused();
    await expect(target).toHaveValue("10");

    // Focused, the arrows show and step the value: checked in desktop Chromium, as Firefox and
    // mobile show none
    if (browserName === "chromium" && !isMobile) {
      await page.mouse.click(arrow.x, arrow.y);
      await expect(target).not.toHaveValue("10");
    }
  });
});
