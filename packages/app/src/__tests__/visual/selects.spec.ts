import { test, expect } from "@playwright/test";

import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { QtyToggle, QTY_TOGGLE_SHORT_LABELS } from "@/app/_elements/selects/qty-toggle-select";
import { GroupBy, GROUP_BY_LABELS } from "@/lib/group-by";
import { RecipeID, recipeIdToOption } from "@/__tests__/assets";
import {
  goToPageAndWaitFor,
  getRecipeEditorSlotToggle,
  getRecipeEditorSlotButton,
  selectRecipeEditorSlot,
  clearFocusAndHover,
  parkCursor,
  getPropertiesPanelKeyFilterSelectInput,
  getPropertiesPanelKeyFilterSelectBox,
  getGroupBySelectInput,
  getCompositionBreakdownPanelQtyToggleSelectInput,
  getCompositionBreakdownPanelQtyToggleSelectBox,
  getKeyFilterCustomPopup,
  openCompositionBreakdownPanelSettings,
  openPropertiesPanelSettings,
  getBalancingPanelKeyFilterSelectInput,
  getBalancingPanelKeyFilterSelectBox,
  openBalancingPanelSettings,
  showHeaderActionButtons,
} from "@/__tests__/e2e/util";
import { getSelectControl, getOpenSelectMenu, selectOption } from "@/__tests__/e2e/select";
import { expandToFullHeight } from "@/__tests__/visual/util";

// ---------------------------------------------------------------------------
// QtyToggleSelect
// ---------------------------------------------------------------------------

test.describe("Visual Regression: QtyToggleSelect", () => {
  test("Select Comp, Qty(g), Qty(%)", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openCompositionBreakdownPanelSettings(page);
    const selector = getCompositionBreakdownPanelQtyToggleSelectInput(page);
    const box = getCompositionBreakdownPanelQtyToggleSelectBox(page);
    await expect(selector).toBeVisible();

    await selectOption(page, selector, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Composition]);
    await expect.soft(box).toHaveScreenshot("qty-toggle-select-comp.png");

    await selectOption(page, selector, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity]);
    await expect.soft(box).toHaveScreenshot("qty-toggle-select-qty.png");

    await selectOption(page, selector, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Percentage]);
    await expect.soft(box).toHaveScreenshot("qty-toggle-select-percentage.png");
  });

  test("Clicked, hovered", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openCompositionBreakdownPanelSettings(page);
    const selector = getCompositionBreakdownPanelQtyToggleSelectInput(page);
    const box = getCompositionBreakdownPanelQtyToggleSelectBox(page);
    await expect(selector).toBeVisible();

    await selector.click();
    await expect.soft(box).toHaveScreenshot("qty-toggle-select-clicked.png");

    // Blur, not Escape: the select sits in the panel's settings, which Escape would close too
    await selector.blur();
    await selector.hover();
    await expect.soft(box).toHaveScreenshot("qty-toggle-select-hovered.png");
  });
});

// ---------------------------------------------------------------------------
// KeyFilterSelect
// ---------------------------------------------------------------------------

test.describe("Visual Regression: KeyFilterSelect", () => {
  test("Select Auto", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    // The Balancing panel's select, since the properties panel's offers no `Auto`
    await openBalancingPanelSettings(page);
    const selector = getBalancingPanelKeyFilterSelectInput(page);
    const box = getBalancingPanelKeyFilterSelectBox(page);
    await expect(selector).toBeVisible();

    await selectOption(page, selector, KeyFilter.Auto);
    await expect.soft(box).toHaveScreenshot("key-filter-select-auto.png");
  });

  test("Select Active, All, Custom", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openPropertiesPanelSettings(page);
    const selector = getPropertiesPanelKeyFilterSelectInput(page);
    const box = getPropertiesPanelKeyFilterSelectBox(page);
    await expect(selector).toBeVisible();

    await selectOption(page, selector, KeyFilter.Active);
    await expect.soft(box).toHaveScreenshot("key-filter-select-active.png");

    await selectOption(page, selector, KeyFilter.All);
    await expect.soft(box).toHaveScreenshot("key-filter-select-all.png");

    await selectOption(page, selector, KeyFilter.Custom);
    await expect.soft(box).toHaveScreenshot("key-filter-select-custom.png");
  });

  test("Clicked, hovered", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openPropertiesPanelSettings(page);
    const selector = getPropertiesPanelKeyFilterSelectInput(page);
    const box = getPropertiesPanelKeyFilterSelectBox(page);
    await expect(selector).toBeVisible();

    await selector.click();
    await expect.soft(box).toHaveScreenshot("key-filter-select-clicked.png");

    // Blur, not Escape: the select sits in the panel's settings, which Escape would close too
    await selector.blur();
    await selector.hover();
    await expect.soft(box).toHaveScreenshot("key-filter-select-hovered.png");
  });

  test("Custom popup open", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openPropertiesPanelSettings(page);
    const selector = getPropertiesPanelKeyFilterSelectInput(page);
    await expect(selector).toBeVisible();
    await selectOption(page, selector, KeyFilter.Custom);

    await page.locator('[data-testid="panel-settings-panel"] #customize-keys-button').click();
    const popup = getKeyFilterCustomPopup(page);
    await expect(popup).toBeVisible();
    await expect.soft(popup).toHaveScreenshot("key-filter-select-custom-popup.png");

    await popup.evaluate((el) => (el.scrollTop = el.scrollHeight / 2));
    await page.waitForTimeout(200);
    await expect.soft(popup).toHaveScreenshot("key-filter-select-custom-popup-scrolled.png");
  });

  test("Custom popup full content", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await openPropertiesPanelSettings(page);
    const selector = getPropertiesPanelKeyFilterSelectInput(page);
    await expect(selector).toBeVisible();
    await selectOption(page, selector, KeyFilter.Custom);

    await page.locator('[data-testid="panel-settings-panel"] #customize-keys-button').click();
    const popup = getKeyFilterCustomPopup(page);
    await expect(popup).toBeVisible();

    await expandToFullHeight(page, popup);
    await expect.soft(popup).toHaveScreenshot("key-filter-select-custom-popup-full.png");
  });

  test("Custom popup grouped by hierarchy", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    await openPropertiesPanelSettings(page);
    const selector = getPropertiesPanelKeyFilterSelectInput(page);
    await expect(selector).toBeVisible();
    await selectOption(page, selector, KeyFilter.Custom);

    const modes: [GroupBy, string][] = [
      [GroupBy.Ungrouped, "flat"],
      [GroupBy.GroupedOnce, "grouped-once"],
      [GroupBy.GroupedRepeat, "grouped-repeat"],
    ];

    for (const [mode, suffix] of modes) {
      await selectOption(page, getGroupBySelectInput(page), GROUP_BY_LABELS[mode]);

      // Choosing the grouping closes the settings, so open them again for the custom keys
      await openPropertiesPanelSettings(page);
      await page.locator('[data-testid="panel-settings-panel"] #customize-keys-button').click();
      const popup = getKeyFilterCustomPopup(page);
      await expect(popup).toBeVisible();

      await expandToFullHeight(page, popup);
      await expect.soft(popup).toHaveScreenshot(`key-filter-select-custom-popup-${suffix}.png`);

      // Close before switching modes so the next iteration re-opens the popup fresh.
      await page.keyboard.press("Escape");
    }
  });
});

// ---------------------------------------------------------------------------
// GroupBySelect
// ---------------------------------------------------------------------------

test.describe("Visual Regression: GroupBySelect", () => {
  test("Select Flat, Grouped once, Grouped repeat", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getGroupBySelectInput(page);
    await expect(selector).toBeVisible();

    await selectOption(page, selector, GROUP_BY_LABELS[GroupBy.Ungrouped]);
    await expect.soft(selector).toHaveScreenshot("group-by-select-ungrouped.png");

    await selectOption(page, selector, GROUP_BY_LABELS[GroupBy.GroupedOnce]);
    await expect.soft(selector).toHaveScreenshot("group-by-select-grouped-once.png");

    await selectOption(page, selector, GROUP_BY_LABELS[GroupBy.GroupedRepeat]);
    await expect.soft(selector).toHaveScreenshot("group-by-select-grouped-repeat.png");
  });

  test("Popup open", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getGroupBySelectInput(page);
    await selector.click();

    const menu = getOpenSelectMenu(page);
    await expect(menu).toBeVisible();
    await expect.soft(menu).toHaveScreenshot("group-by-select-popup.png");
  });

  test("Clicked, hovered", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getGroupBySelectInput(page);
    await expect(selector).toBeVisible();

    await selector.click();
    await expect.soft(selector).toHaveScreenshot("group-by-select-clicked.png");

    await page.keyboard.press("Escape");
    await selector.hover();
    await expect.soft(selector).toHaveScreenshot("group-by-select-hovered.png");
  });
});

// ---------------------------------------------------------------------------
// RecipeSlotToggle
// ---------------------------------------------------------------------------

test.describe("Visual Regression: RecipeSlotToggle", () => {
  test("Recipe, Ref A, Ref B checked", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    const toggle = getRecipeEditorSlotToggle(page);
    await expect(toggle).toBeVisible();

    await selectRecipeEditorSlot(page, recipeIdToOption(RecipeID.Main));
    await clearFocusAndHover(page);
    await expect.soft(toggle).toHaveScreenshot("recipe-slot-toggle-main.png");

    await selectRecipeEditorSlot(page, recipeIdToOption(RecipeID.RefA));
    await clearFocusAndHover(page);
    await expect.soft(toggle).toHaveScreenshot("recipe-slot-toggle-ref-a.png");

    await selectRecipeEditorSlot(page, recipeIdToOption(RecipeID.RefB));
    await clearFocusAndHover(page);
    await expect.soft(toggle).toHaveScreenshot("recipe-slot-toggle-ref-b.png");
  });

  test("Hovered, focused", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    const toggle = getRecipeEditorSlotToggle(page);
    await expect(toggle).toBeVisible();

    await getRecipeEditorSlotButton(page, recipeIdToOption(RecipeID.RefA)).hover();
    await expect.soft(toggle).toHaveScreenshot("recipe-slot-toggle-hovered.png");

    // Focus without a click, so the button shows its focus-visible ring
    await parkCursor(page);
    await getRecipeEditorSlotButton(page, recipeIdToOption(RecipeID.Main)).focus();
    await expect.soft(toggle).toHaveScreenshot("recipe-slot-toggle-focused.png");
  });
});

// ---------------------------------------------------------------------------
// ThemeSelect
// ---------------------------------------------------------------------------

test.describe("Visual Regression: ThemeSelect", () => {
  test("Select Light, Dark, System", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getSelectControl(page, "#theme-select");

    await selectOption(page, selector, "Light");
    await expect.soft(selector).toHaveScreenshot("theme-select-light.png");

    await selectOption(page, selector, "Dark");
    await expect.soft(selector).toHaveScreenshot("theme-select-dark.png");

    await selectOption(page, selector, "System");
    await expect.soft(selector).toHaveScreenshot("theme-select-system.png");
  });

  test("Popup open", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getSelectControl(page, "#theme-select");
    await selector.click();

    const menu = getOpenSelectMenu(page);
    await expect(menu).toBeVisible();
    await expect.soft(menu).toHaveScreenshot("theme-select-popup.png");
  });

  test("Clicked, hovered", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await showHeaderActionButtons(page);

    const selector = getSelectControl(page, "#theme-select");

    await selector.click();
    await expect.soft(selector).toHaveScreenshot("theme-select-clicked.png");

    await page.keyboard.press("Escape");
    await selector.hover();
    await expect.soft(selector).toHaveScreenshot("theme-select-hovered.png");
  });
});
