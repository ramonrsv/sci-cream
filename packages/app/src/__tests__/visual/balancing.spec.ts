import { test, expect, Page } from "@playwright/test";

import {
  detectProfile,
  getPropKeys,
  getMixProperty,
  isBalanceableKey,
  PropKey,
  LightRecipe,
  propToCompKey,
} from "@workspace/sci-cream";

import {
  DEFAULT_PROFILE_SETTING,
  getComposedRanges,
  resolveProfile,
} from "@/lib/sci-cream/profile";
import {
  goToPageAndWaitFor,
  goToPageAndPasteRecipes,
  presetBalancingSelection,
  locateBalancingRowByKeyAndExpectVisible,
  selectBalancingKeyFilterCustom,
} from "@/__tests__/e2e/util";
import { makeRecipesTestName, makeRecipesScreenshotFilename } from "@/__tests__/visual/assets";
import { RecipeID, getLightRecipe } from "@/__tests__/assets";
import { WASM_BRIDGE } from "@/__tests__/util";

/** Locate the `BalancingView` and assert that it is visible. */
async function locateBalancingViewAndExpectVisible(page: Page) {
  const view = page.locator("#balancing-panel");
  await expect(view).toBeVisible();
  return view;
}

/**
 * `PropKey`s used to exercise the various code paths in `BalancingRow` close-ups, e.g. with and
 * without range, with and without reference values, etc.
 *
 * These are intentionally chosen for their specific behavior, e.g. whether {@link MAIN_RANGES} has
 * a range for it, whether the reference recipe(s) have a non-zero value for it, etc., not for what
 * they represent. If definitions change in the future that alter those behaviors, then the
 * invariant check below will fail loudly so the test choices can be updated.
 */
const KEY_IN_AUTO_FILTER = PropKey.TotalSolids;
const KEY_WITH_RANGE = PropKey.MSNF;
const KEY_WITHOUT_RANGE = PropKey.TotalSugars;
const KEY_MIXED_REF_VALS = PropKey.ABV;
const KEY_UNAFFECTABLE = PropKey.Sucralose;

/** The ranges the calculator grades the main recipe against, under the default profile setting */
const MAIN_RANGES = getComposedRanges(
  resolveProfile(
    DEFAULT_PROFILE_SETTING,
    detectProfile(
      DEFAULT_PROFILE_SETTING.style,
      WASM_BRIDGE.calculate_recipe_mix_properties(getLightRecipe(RecipeID.Main)),
    ),
  ),
).ranges;

test("KEY_WITH_RANGE and KEY_WITHOUT_RANGE match the current range definitions", () => {
  expect(MAIN_RANGES.get(KEY_WITH_RANGE)).toBeDefined();
  expect(MAIN_RANGES.get(KEY_WITHOUT_RANGE)).toBeUndefined();
});

test("KEY_MIXED_REF_VALS has a value for Ref B but not Ref A recipes", () => {
  const refAProps = WASM_BRIDGE.calculate_recipe_mix_properties(getLightRecipe(RecipeID.RefA));
  const refBProps = WASM_BRIDGE.calculate_recipe_mix_properties(getLightRecipe(RecipeID.RefB));
  expect(getMixProperty(refAProps, KEY_MIXED_REF_VALS)).toBe(0);
  expect(getMixProperty(refBProps, KEY_MIXED_REF_VALS)).toBeGreaterThan(0);
});

test("KEY_UNAFFECTABLE is not affected by any recipe changes", () => {
  const isUnaffectable = (propKey: PropKey, recipe: LightRecipe) =>
    recipe.every(([name]) => {
      const val = WASM_BRIDGE.get_ingredient_by_name(name).composition.get(propToCompKey(propKey));
      return Number.isNaN(val) || val === 0;
    });

  // It's affectable in RefB, so make sure to only test Main and RefA
  for (const recipeId of [RecipeID.Main, RecipeID.RefA]) {
    expect(isUnaffectable(KEY_UNAFFECTABLE, getLightRecipe(recipeId))).toBe(true);
  }
});

test("All keys are balanceable", () => {
  for (const propKey of getPropKeys()) {
    expect(isBalanceableKey(propKey)).toBe(true);
  }
});

test.describe("Visual Regression: BalancingRow, Empty State", () => {
  test("with range, empty", async ({ page }) => {
    await presetBalancingSelection(page, [KEY_WITH_RANGE]);

    await goToPageAndWaitFor(page, "/calculator");
    await selectBalancingKeyFilterCustom(page);

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_WITH_RANGE);
    await expect(card).toHaveScreenshot("balancing-row-with-range-empty.png");
  });

  test("no range, empty", async ({ page }) => {
    await presetBalancingSelection(page, [KEY_WITHOUT_RANGE]);

    await goToPageAndWaitFor(page, "/calculator");
    await selectBalancingKeyFilterCustom(page);

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_WITHOUT_RANGE);
    await expect(card).toHaveScreenshot("balancing-row-no-range-empty.png");
  });
});

test.describe("Visual Regression: BalancingRow, Main and Reference Recipes Populated", () => {
  const testBalancingRow = (prefix: string, propKey: PropKey, recipeIds: RecipeID[]) => {
    test(makeRecipesTestName(prefix, recipeIds), async ({ page, browserName }) => {
      await presetBalancingSelection(page, [propKey]);

      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      await selectBalancingKeyFilterCustom(page);

      const card = await locateBalancingRowByKeyAndExpectVisible(page, propKey);
      await expect(card).toHaveScreenshot(
        makeRecipesScreenshotFilename(`balancing-row-${prefix}`, recipeIds),
      );
    });
  };

  const testCases: [string, PropKey][] = [
    ["with range", KEY_WITH_RANGE],
    ["no range", KEY_WITHOUT_RANGE],
    ["mixed ref vals", KEY_MIXED_REF_VALS],
  ];

  for (const [prefix, propKey] of testCases) {
    testBalancingRow(prefix, propKey, [RecipeID.Main]);
    testBalancingRow(prefix, propKey, [RecipeID.Main, RecipeID.RefA]);
    testBalancingRow(prefix, propKey, [RecipeID.Main, RecipeID.RefB]);
    testBalancingRow(prefix, propKey, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    testBalancingRow(prefix, propKey, [RecipeID.RefA]);
    testBalancingRow(prefix, propKey, [RecipeID.RefB]);
    testBalancingRow(prefix, propKey, [RecipeID.RefA, RecipeID.RefB]);
  }
});

test.describe("Visual Regression: BalancingView, Main and Reference Recipes Populated", () => {
  const testBalancingView = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("BalancingView", recipeIds), async ({ page, browserName }) => {
      await presetBalancingSelection(page, [KEY_WITH_RANGE, KEY_WITHOUT_RANGE, KEY_MIXED_REF_VALS]);

      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      await selectBalancingKeyFilterCustom(page);

      const view = await locateBalancingViewAndExpectVisible(page);
      await expect(view).toHaveScreenshot(
        makeRecipesScreenshotFilename("balancing-view", recipeIds),
      );
    });
  };

  testBalancingView([RecipeID.Main]);
  testBalancingView([RecipeID.Main, RecipeID.RefA]);
  testBalancingView([RecipeID.Main, RecipeID.RefB]);
  testBalancingView([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  testBalancingView([RecipeID.RefA]);
  testBalancingView([RecipeID.RefB]);
  testBalancingView([RecipeID.RefA, RecipeID.RefB]);
});

test.describe("Visual Regression: BalancingRow remove button, highlights", () => {
  test("remove button hidden under Auto, shown under Custom", async ({ page }) => {
    await presetBalancingSelection(page, [KEY_IN_AUTO_FILTER]);
    await goToPageAndWaitFor(page, "/calculator");

    const removeButton = page.locator(`[data-testid="balancing-row-${KEY_IN_AUTO_FILTER}-remove"]`);

    let card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_IN_AUTO_FILTER);
    await expect(removeButton).toHaveCount(0);
    await expect(card).toHaveScreenshot("balancing-row-auto-filter.png");

    await selectBalancingKeyFilterCustom(page);
    card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_IN_AUTO_FILTER);
    await expect(removeButton).toBeVisible();
    await expect(card).toHaveScreenshot("balancing-row-custom-filter.png");
  });

  test("highlights for warnings and errors", async ({ page, browserName }) => {
    await presetBalancingSelection(page, [KEY_UNAFFECTABLE]);
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    await selectBalancingKeyFilterCustom(page);

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_UNAFFECTABLE);
    const input = card.getByTestId(`balancing-row-${KEY_UNAFFECTABLE}-target`);

    await input.fill("2");
    await expect(card).toHaveScreenshot("balancing-row-warning-highlight.png");

    await input.fill("-2");
    await expect(card).toHaveScreenshot("balancing-row-error-highlight.png");
  });
});

test.describe("Visual Regression: BalancingRow priority toggle", () => {
  test("priority marker at each of the four priority states", async ({ page }) => {
    await presetBalancingSelection(page, [KEY_WITH_RANGE]);
    await goToPageAndWaitFor(page, "/calculator");
    await selectBalancingKeyFilterCustom(page);

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_WITH_RANGE);
    const priorityButton = card.getByTestId(`balancing-row-${KEY_WITH_RANGE}-priority`);

    await expect(card).toHaveScreenshot("balancing-row-priority-normal.png");

    // Using .dispatchEvent("click") instead of .click() to avoid hover state styling

    await priorityButton.dispatchEvent("click");
    await expect(card).toHaveScreenshot("balancing-row-priority-high.png");

    await priorityButton.dispatchEvent("click");
    await expect(card).toHaveScreenshot("balancing-row-priority-critical.png");

    await priorityButton.dispatchEvent("click");
    await expect(card).toHaveScreenshot("balancing-row-priority-low.png");
  });
});

test.describe("Visual Regression: BalancingView balancing issues", () => {
  test("warnings and errors hint and dropdown", async ({ page, browserName }) => {
    await presetBalancingSelection(page, [KEY_WITH_RANGE, KEY_UNAFFECTABLE]);
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    await selectBalancingKeyFilterCustom(page);

    let card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_WITH_RANGE);
    let input = card.getByTestId(`balancing-row-${KEY_WITH_RANGE}-target`);
    await input.fill("-2");

    card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_UNAFFECTABLE);
    input = card.getByTestId(`balancing-row-${KEY_UNAFFECTABLE}-target`);
    await input.fill("2");

    const view = await locateBalancingViewAndExpectVisible(page);
    await expect(view).toHaveScreenshot("balancing-view-warnings-and-error-highlights.png");

    await view.getByTestId("issues-chip-toggle").click();
    const popup = page.locator(`[data-testid="issues-chip-popup"]`);
    await expect(popup).toBeVisible();
    await expect(popup).toHaveScreenshot("balancing-issues-popup.png");
  });
});
