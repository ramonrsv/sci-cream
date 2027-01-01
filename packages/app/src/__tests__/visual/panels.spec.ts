import { test, expect, Page, Locator } from "@playwright/test";

import { Flavor, IceCreamTier, PropKey, Style } from "@workspace/sci-cream";

import { ChartRange } from "@/app/_components/fpd-graph-panel";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import {
  DeltaToggle,
  DELTA_TOGGLE_SHORT_LABELS,
} from "@/app/_elements/selects/delta-toggle-select";
import { NormMode, NORM_MODE_SHORT_LABELS } from "@/app/_elements/selects/normalize-toggle-select";
import { DEFAULT_GRID_LAYOUTS, GRID_COLS } from "@/lib/calculator-grid";
import { LAYOUT_VERSION, layoutFingerprint } from "@/lib/calculator-layout";
import { GroupBy } from "@/lib/group-by";
import type { ProfileSetting } from "@/lib/sci-cream/profile";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { REACT_GRID_ROW_HEIGHT, RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";
import { verifyDefined } from "@/lib/util";

import { RecipeID, getLightRecipe, lightRecipeToText } from "@/__tests__/assets";
import {
  makeRecipesTestName,
  makeRecipesScreenshotFilename,
  VIEWPORT_MOBILE_SMALL_PORTRAIT,
} from "@/__tests__/visual/assets";
import {
  addIngredientToEditor,
  getAddIngredientButton,
  getIngredientNameAtIdx,
  getIngredientPickerInput,
  getIngredientQtyInputAtIdx,
  getPasteButton,
  pasteToClipboard,
  getEvaporationInput,
  setPropertiesPanelKeyFilter,
  setPropertiesPanelDeltaToggle,
  setCompositionBreakdownPanelKeyFilter,
  setCompositionBreakdownPanelRecipe,
  openPropertiesPanelSettings,
  openCompositionBreakdownPanelSettings,
  setPropertiesChartPanelNormMode,
  setGroupBy,
  goToPageAndWaitFor,
  goToPageAndPasteRecipes,
  parkCursor,
  presetBalancingTargets,
  showCalculatorPanel,
  waitForRecipeEditorHydrationReady,
} from "@/__tests__/e2e/util";
import { captureFullContent } from "@/__tests__/visual/util";

// The empty chart panels show run-to-run aliasing differences in their canvas text, so they don't
// reproduce pixel-for-pixel; populated charts don't, so only these need tolerance. This budget
// absorbs the observed shimmer (~450 px) without hiding a real regression. Bump it if they flake.
const EMPTY_CHART_MAX_DIFF_PIXELS = 750;

/** Locate a panel by its ID and expect it to be visible */
async function locatePanelAndExpectVisible(page: Page, panelId: string) {
  const panel = page.locator(panelId);
  await expect(panel).toBeVisible();
  return panel;
}

test.describe("Visual Regression: Panels, Empty State", () => {
  test("initial page load - empty recipe panel", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#recipe-editor-panel");
    await expect.soft(panel).toHaveScreenshot("recipe-editor-panel-empty.png");
  });

  test("empty properties panel", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#properties-panel");
    await expect.soft(panel).toHaveScreenshot("properties-panel-empty.png");
  });

  test("empty overview panel", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#properties-overview-panel");
    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-empty.png");
  });

  test("empty composition panel", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#composition-breakdown-panel");
    await expect.soft(panel).toHaveScreenshot("composition-breakdown-panel-empty.png");
  });

  test("empty properties chart", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    await expect
      .soft(panel)
      .toHaveScreenshot("properties-chart-panel-empty.png", {
        maxDiffPixels: EMPTY_CHART_MAX_DIFF_PIXELS,
      });
  });

  test("empty FPD graph", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#fpd-graph-panel");

    await expect
      .soft(panel)
      .toHaveScreenshot("fpd-graph-panel-empty.png", {
        maxDiffPixels: EMPTY_CHART_MAX_DIFF_PIXELS,
      });
  });

  test("empty balancing panel", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    const panel = await locatePanelAndExpectVisible(page, "#balancing-panel");

    await panel.scrollIntoViewIfNeeded();
    await expect.soft(panel).toHaveScreenshot("balancing-panel-empty.png");
  });
});

test.describe("Visual Regression: Panels, Main and Reference Recipes Populated", () => {
  const testRecipeEditorPanel = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("RecipeEditorPanel", recipeIds), async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      const panel = await locatePanelAndExpectVisible(page, "#recipe-editor-panel");

      await expect
        .soft(panel)
        .toHaveScreenshot(makeRecipesScreenshotFilename("recipe-editor-panel", recipeIds));
    });
  };

  const testPropertiesPanel = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("PropertiesPanel", recipeIds), async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      const panel = await locatePanelAndExpectVisible(page, "#properties-panel");

      await panel.locator("div").nth(1).scrollIntoViewIfNeeded();
      await expect
        .soft(panel)
        .toHaveScreenshot(makeRecipesScreenshotFilename("properties-panel", recipeIds));
    });
  };

  const testCompositionBreakdownPanel = (recipeIds: RecipeID[]) => {
    test(
      makeRecipesTestName("CompositionBreakdownPanel", recipeIds),
      async ({ page, browserName }) => {
        await goToPageAndPasteRecipes(page, browserName, recipeIds);
        const panel = await locatePanelAndExpectVisible(page, "#composition-breakdown-panel");

        await panel.locator("div").nth(1).scrollIntoViewIfNeeded();
        await expect
          .soft(panel)
          .toHaveScreenshot(
            makeRecipesScreenshotFilename("composition-breakdown-panel", recipeIds),
          );
      },
    );
  };

  const testPropertiesChartPanel = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("PropertiesChartPanel", recipeIds), async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

      await expect
        .soft(panel)
        .toHaveScreenshot(makeRecipesScreenshotFilename("properties-chart-panel", recipeIds));
    });
  };

  const testFpdGraphPanel = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("FpdGraphPanel", recipeIds), async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      const panel = await locatePanelAndExpectVisible(page, "#fpd-graph-panel");

      await expect
        .soft(panel)
        .toHaveScreenshot(makeRecipesScreenshotFilename("fpd-graph-panel", recipeIds));
    });
  };

  const testBalancingPanel = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("BalancingPanel", recipeIds), async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, recipeIds);
      const panel = await locatePanelAndExpectVisible(page, "#balancing-panel");

      await panel.scrollIntoViewIfNeeded();
      await expect
        .soft(panel)
        .toHaveScreenshot(makeRecipesScreenshotFilename("balancing-panel", recipeIds));
    });
  };

  testRecipeEditorPanel([RecipeID.Main]);
  testCompositionBreakdownPanel([RecipeID.Main]);

  for (const testFunc of [
    testPropertiesPanel,
    testPropertiesChartPanel,
    testFpdGraphPanel,
    testBalancingPanel,
  ]) {
    testFunc([RecipeID.Main]);
    testFunc([RecipeID.Main, RecipeID.RefA]);
    testFunc([RecipeID.Main, RecipeID.RefB]);
    testFunc([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    testFunc([RecipeID.RefA]);
    testFunc([RecipeID.RefB]);
    testFunc([RecipeID.RefA, RecipeID.RefB]);
  }
});

/** All three recipes, so each shot has every slot's lines, labels and readout dots */
const FPD_RECIPES = [RecipeID.Main, RecipeID.RefA, RecipeID.RefB];

/** The Freezing Curves panel's range toggle labels, for test names */
const FPD_RANGE_LABELS: Record<ChartRange, string> = {
  [ChartRange.Focus]: "Focus",
  [ChartRange.Full]: "Full",
};

/** Paste the recipes, then locate the Freezing Curves panel and scroll it into view */
async function goToFpdGraphPanel(page: Page, browserName: string, recipeIds: RecipeID[]) {
  await goToPageAndPasteRecipes(page, browserName, recipeIds);
  await showCalculatorPanel(page, "fpd-graph");
  const panel = await locatePanelAndExpectVisible(page, "#fpd-graph-panel");
  await panel.scrollIntoViewIfNeeded();
  return panel;
}

/** Pick the Freezing Curves chart's range with its toggle, then park the cursor off the toggle */
async function setFpdGraphPanelRange(page: Page, panel: Locator, range: ChartRange) {
  const option = panel.getByTestId(`fpd-range-${range}`);
  await option.click();
  await expect(option).toHaveAttribute("aria-checked", "true");
  await parkCursor(page);
}

/**
 * The Freezing Curves panel's states beyond the populated shots above, which show its default
 * Focus range: the Full range, the readout, the dark theme and a phone's width.
 *
 * The chart is an SVG with no animation, so a shot needs no settling once its marks are in.
 */
test.describe("Visual Regression: Panels, Freezing Curves States", () => {
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    for (const range of [ChartRange.Focus, ChartRange.Full]) {
      // Light Focus is the populated shot above, so it isn't taken twice
      if (!dark && range === ChartRange.Focus) continue;

      const name = `FpdGraphPanel ${FPD_RANGE_LABELS[range]} range, all recipes${theme}`;
      test(name, async ({ page, browserName }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        const panel = await goToFpdGraphPanel(page, browserName, FPD_RECIPES);
        await setFpdGraphPanelRange(page, panel, range);

        // The storage freezer's line is drawn in the Full range only
        const storage = panel.locator('[data-mark="storage-freezer"]');
        await expect(storage).toHaveCount(range === ChartRange.Full ? 1 : 0);
        await expect.soft(panel).toHaveScreenshot(`fpd-graph-panel-${range}${theme}.png`);
      });
    }
  }

  test("FpdGraphPanel Full range, Main only", async ({ page, browserName }) => {
    const panel = await goToFpdGraphPanel(page, browserName, [RecipeID.Main]);
    await setFpdGraphPanelRange(page, panel, ChartRange.Full);

    await expect.soft(panel).toHaveScreenshot("fpd-graph-panel-full-main.png");
  });

  test("FpdGraphPanel readout from the arrow keys", async ({ page, browserName }) => {
    const panel = await goToFpdGraphPanel(page, browserName, FPD_RECIPES);
    const chart = panel.getByTestId("freezing-curves-chart");

    // Four steps of 0.5°C up from the home freezer's -18°C, with the chart's focus ring
    await chart.focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
    await expect(chart).toHaveAttribute("aria-valuenow", "-16");
    await expect(panel.locator('[data-mark="readout"]')).toBeVisible();

    await expect.soft(panel).toHaveScreenshot("fpd-graph-panel-readout-keys.png");
  });

  test("FpdGraphPanel readout from the pointer, Full range", async ({ page, browserName }) => {
    const panel = await goToFpdGraphPanel(page, browserName, FPD_RECIPES);
    await setFpdGraphPanelRange(page, panel, ChartRange.Full);
    const chart = panel.getByTestId("freezing-curves-chart");

    // Halfway down the chart, so the readout crosses every recipe's lines; no focus ring
    const box = await chart.boundingBox();
    verifyDefined(box, "No box for the freezing curves chart");
    await chart.hover({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(panel.locator('[data-mark="readout"]')).toBeVisible();

    await expect.soft(panel).toHaveScreenshot("fpd-graph-panel-readout-pointer.png");
  });

  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    // A phone's width, where three recipes' serving labels crowd the most
    test("FpdGraphPanel Focus range, all recipes, mobile", async ({ page, browserName }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      const panel = await goToFpdGraphPanel(page, browserName, FPD_RECIPES);

      await expect.soft(panel).toHaveScreenshot("fpd-graph-panel-focus-mobile.png");
    });
  });
});

test.describe("Visual Regression: Panels, Properties Group-by Modes", () => {
  const testGroupedMode = (mode: GroupBy, keyFilter: KeyFilter, filenameSuffix: string) => {
    test(`PropertiesTable grouped (${filenameSuffix})`, async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
      await locatePanelAndExpectVisible(page, "#properties-panel");

      await setPropertiesPanelKeyFilter(page, keyFilter);
      await setGroupBy(page, mode);

      // captureFullContent crops to the pane's box, which overflows if it spills below the fold.
      const pane = page.getByTestId("properties-table-pane");
      await pane.scrollIntoViewIfNeeded();

      expect(
        await captureFullContent(page, pane, { stickyHeader: pane.locator("thead") }),
      ).toMatchSnapshot(`properties-table-grouped-${filenameSuffix}.png`);
    });
  };

  testGroupedMode(GroupBy.Ungrouped, KeyFilter.All, "flat-all");
  testGroupedMode(GroupBy.GroupedOnce, KeyFilter.All, "once-all");
  testGroupedMode(GroupBy.GroupedRepeat, KeyFilter.All, "repeat-all");
  testGroupedMode(GroupBy.Ungrouped, KeyFilter.Active, "flat-active");
  testGroupedMode(GroupBy.GroupedOnce, KeyFilter.Active, "once-active");
  testGroupedMode(GroupBy.GroupedRepeat, KeyFilter.Active, "repeat-active");
});

test.describe("Visual Regression: Panels, Properties Delta Modes", () => {
  const testDeltaMode = (deltaToggle: DeltaToggle, filenameSuffix: string) => {
    test(`PropertiesTable delta (${filenameSuffix})`, async ({ page, browserName }) => {
      await goToPageAndPasteRecipes(page, browserName, [
        RecipeID.Main,
        RecipeID.RefA,
        RecipeID.RefB,
      ]);
      const panel = await locatePanelAndExpectVisible(page, "#properties-panel");

      await setPropertiesPanelDeltaToggle(page, DELTA_TOGGLE_SHORT_LABELS[deltaToggle]);

      await panel.locator("div").nth(1).scrollIntoViewIfNeeded();
      await expect.soft(panel).toHaveScreenshot(`properties-panel-delta-${filenameSuffix}.png`);
    });
  };

  testDeltaMode(DeltaToggle.Off, "off");
  testDeltaMode(DeltaToggle.Absolute, "absolute");
  testDeltaMode(DeltaToggle.Relative, "relative");
});

test.describe("Visual Regression: Panels, Table Headers and Settings", () => {
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    test(`Properties header, comparing references${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
      const panel = await locatePanelAndExpectVisible(page, "#properties-panel");
      await setPropertiesPanelDeltaToggle(page, DELTA_TOGGLE_SHORT_LABELS[DeltaToggle.Relative]);

      const header = panel.getByTestId("panel-header");
      await expect.soft(header).toHaveScreenshot(`properties-panel-header${theme}.png`);
    });

    test(`Properties settings dropdown${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
      await locatePanelAndExpectVisible(page, "#properties-panel");

      await openPropertiesPanelSettings(page);
      const settings = page.getByTestId("panel-settings-panel");
      await expect.soft(settings).toHaveScreenshot(`properties-panel-settings${theme}.png`);
    });

    test(`Breakdown header${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
      const panel = await locatePanelAndExpectVisible(page, "#composition-breakdown-panel");

      const header = panel.getByTestId("panel-header");
      await expect.soft(header).toHaveScreenshot(`composition-breakdown-panel-header${theme}.png`);
    });

    test(`Breakdown settings dropdown${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
      await locatePanelAndExpectVisible(page, "#composition-breakdown-panel");

      await openCompositionBreakdownPanelSettings(page);
      const settings = page.getByTestId("panel-settings-panel");
      await expect(settings.locator("#recipe-selection")).toBeVisible();
      await expect
        .soft(settings)
        .toHaveScreenshot(`composition-breakdown-panel-settings${theme}.png`);
    });
  }

  test("Properties header, gear marked changed", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-panel");
    await setPropertiesPanelKeyFilter(page, KeyFilter.All);

    const header = panel.getByTestId("panel-header");
    await expect(header.getByTestId("panel-settings-changed")).toBeVisible();
    await expect.soft(header).toHaveScreenshot("properties-panel-header-changed.png");
  });

  test("Breakdown header, another recipe shown", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
    const panel = await locatePanelAndExpectVisible(page, "#composition-breakdown-panel");

    await setCompositionBreakdownPanelRecipe(page, "Ref A");

    const header = panel.getByTestId("panel-header");
    await expect(header.getByTestId("panel-caption")).toHaveText("Ref A, grams in the mix");
    await expect.soft(header).toHaveScreenshot("composition-breakdown-panel-header-ref-a.png");
  });
});

test.describe("Visual Regression: Panels, Interactive States", () => {
  test("add ingredient picker, filtered", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await getAddIngredientButton(page).click();
    const input = getIngredientPickerInput(page);
    await input.fill("whole milk");
    await expect(page.getByTestId("ingredient-picker-option").first()).toContainText("Whole Milk");

    const picker = page.locator(".popup", { has: input });
    await expect.soft(picker).toHaveScreenshot("ingredient-picker-filtered.png");
  });

  test("ingredient row with an unknown name", async ({ page, browserName }) => {
    await goToPageAndWaitFor(page, "/calculator");

    // A pasted name that is no ingredient keeps its row, flagged, for the user to replace. (A name
    // holding "Ingredient" would read as the header line, which a paste drops.)
    await pasteToClipboard(page, browserName, "Unknown Food\t100");
    await waitForRecipeEditorHydrationReady(page);
    await getPasteButton(page).click();
    await expect(getIngredientNameAtIdx(page, 0)).toHaveText("Unknown Food");

    const row = page.getByTestId("recipe-row-0");
    await expect.soft(row).toHaveScreenshot("ingredient-row-invalid.png");
  });

  test("ingredient row details", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    await page.getByTestId("recipe-row-0-expand").click();
    const details = page.getByTestId("recipe-row-0-details");
    await expect(details).toBeVisible();

    await expect.soft(details).toHaveScreenshot("ingredient-row-details.png");
  });

  test("ingredient row details, narrow panel", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    const panel = await locatePanelAndExpectVisible(page, "#recipe-editor-panel");

    // Narrower than the details' @min-[18rem] container query, so their buttons are icons alone.
    await panel.evaluate((el) => {
      (el as HTMLElement).style.width = "260px";
    });
    await page.getByTestId("recipe-row-0-expand").click();
    const details = page.getByTestId("recipe-row-0-details");
    await expect(details).toBeVisible();

    await expect.soft(details).toHaveScreenshot("ingredient-row-details-narrow.png");
  });

  // A row's figures depend on its ingredient's category: a chocolate's and a nut's end on their
  // hardness factor, and a sweetener, stabilizer, or emulsifier names the parts it has, largest
  // first, leaving the grid's cells empty past them where it has few.
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    test(`ingredient row figures, by category${theme}`, async ({ page }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndWaitFor(page, "/calculator");

      const ingredients = [
        ["inulin", "Inulin Powder"],
        ["dark-chocolate", "70% Dark Chocolate"],
        ["pistachio-paste", "Shoei Pistachio Paste"],
        ["stabilizer-blend", "Underbelly General Purpose Stabilizer Blend"],
        ["lecithin", "Liquid Soy Lecithin"],
      ] as const;
      for (const [, name] of ingredients) await addIngredientToEditor(page, name);

      for (const [idx, [slug]] of ingredients.entries()) {
        const toggle = page.getByTestId(`recipe-row-${idx}-expand`);
        await toggle.click();
        const figures = page.getByTestId(`recipe-row-${idx}-figures`);
        await expect(figures).toBeVisible();
        await parkCursor(page);
        await expect.soft(figures).toHaveScreenshot(`ingredient-row-figures-${slug}${theme}.png`);
        await toggle.click();
      }
    });
  }

  test("ingredient row hovered", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    // Hovering a row shows its lock and its remove, which a mouse otherwise doesn't see, and its
    // grip in place of its category dot.
    const row = page.getByTestId("recipe-row-1");
    await row.hover();
    await expect(page.getByTestId("recipe-row-1-grip").locator("svg")).toHaveCSS("opacity", "1");

    await expect.soft(row).toHaveScreenshot("ingredient-row-hovered.png");
  });

  test("ingredient rows locked", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    // A locked row keeps its lock in view, and the Total row's lock-all reads partly locked.
    for (const idx of [1, 3]) {
      await page.getByTestId(`recipe-row-${idx}`).hover();
      await page.getByTestId(`recipe-row-${idx}-lock-toggle`).click();
      await expect(page.getByTestId(`recipe-row-${idx}-lock-toggle`)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await parkCursor(page);

    const pane = page.getByTestId("recipe-editor-table-pane");
    await expect.soft(pane).toHaveScreenshot("recipe-editor-rows-locked.png");
  });

  test("undo after removing an ingredient row", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    await page.getByTestId("recipe-row-2").hover();
    await page.getByTestId("recipe-row-2-remove").click();
    await expect(page.getByTestId("recipe-undo-remove")).toBeVisible();
    await parkCursor(page);

    const panel = await locatePanelAndExpectVisible(page, "#recipe-editor-panel");
    await expect.soft(panel).toHaveScreenshot("recipe-editor-panel-undo-remove.png");
  });

  test("recipe full, Add ingredient disabled", async ({ page, browserName }) => {
    await goToPageAndWaitFor(page, "/calculator");

    // Main twice over fills all of the editor's rows.
    const lines = [...getLightRecipe(RecipeID.Main), ...getLightRecipe(RecipeID.Main)];
    expect(lines).toHaveLength(RECIPE_TOTAL_ROWS);
    await pasteToClipboard(page, browserName, lightRecipeToText(lines));
    await waitForRecipeEditorHydrationReady(page);
    await getPasteButton(page).click();
    await expect(page.getByTestId("recipe-row-count")).toHaveText(
      `${RECIPE_TOTAL_ROWS} of ${RECIPE_TOTAL_ROWS}`,
    );
    await expect(getAddIngredientButton(page)).toBeDisabled();
    await parkCursor(page);

    const panel = await locatePanelAndExpectVisible(page, "#recipe-editor-panel");
    await expect.soft(panel).toHaveScreenshot("recipe-editor-panel-full.png");
  });

  test("add ingredient picker, recent picks first", async ({ page }) => {
    await page.addInitScript(
      ([k, names]) => {
        localStorage.setItem(k, JSON.stringify(names));
      },
      [STORAGE_KEYS.recentIngredients, ["Egg Yolk", "Sucrose", "Whole Milk"]] as const,
    );
    await goToPageAndWaitFor(page, "/calculator");

    await getAddIngredientButton(page).click();
    const input = getIngredientPickerInput(page);
    await expect(page.getByTestId("ingredient-picker-option").first()).toContainText("Egg Yolk");

    const picker = page.locator(".popup", { has: input });
    await expect.soft(picker).toHaveScreenshot("ingredient-picker-recent.png");
  });

  test("valid evaporation input focused", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    const evapInput = getEvaporationInput(page);
    await evapInput.click();
    await evapInput.fill("50");
    await expect(evapInput).toHaveValue("50");

    await expect.soft(evapInput).toHaveScreenshot("evaporation-input-valid-focused.png");
  });

  test("invalid evaporation input focused", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    const evapInput = getEvaporationInput(page);
    await evapInput.click();
    // Far more than the mix's available water, so sci-cream rejects it and the input is flagged.
    await evapInput.fill("999");
    await expect(evapInput).toHaveAttribute("aria-invalid", "true");

    await expect.soft(evapInput).toHaveScreenshot("evaporation-input-invalid-focused.png");
  });

  test("invalid evaporation input unfocused", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    const evapInput = getEvaporationInput(page);
    await evapInput.click();
    await evapInput.fill("999");
    await page.click("body");
    await expect(evapInput).toHaveAttribute("aria-invalid", "true");

    await expect.soft(evapInput).toHaveScreenshot("evaporation-input-invalid-unfocused.png");
  });

  test("valid quantity input focused", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await addIngredientToEditor(page, "Whole Milk");

    const qtyInput = getIngredientQtyInputAtIdx(page, 0);
    await qtyInput.click();
    await qtyInput.fill("100");
    await expect(qtyInput).toHaveValue("100");

    await expect.soft(qtyInput).toHaveScreenshot("quantity-input-valid-focused.png");
  });

  /** Paste a row whose name is no ingredient, so its quantity is an orphan */
  async function pasteOrphanRow(page: Page, browserName: string) {
    await goToPageAndWaitFor(page, "/calculator");
    await pasteToClipboard(page, browserName, "Unknown Food\t50");
    await waitForRecipeEditorHydrationReady(page);
    await getPasteButton(page).click();
    await expect(getIngredientNameAtIdx(page, 0)).toHaveText("Unknown Food");
  }

  test("orphan quantity input focused", async ({ page, browserName }) => {
    await pasteOrphanRow(page, browserName);

    // A quantity on a row with no valid ingredient is an orphan: it isn't counted, so it's flagged.
    const qtyInput = getIngredientQtyInputAtIdx(page, 0);
    await qtyInput.click();
    await qtyInput.fill("100");
    await expect(qtyInput).toHaveValue("100");

    await expect.soft(qtyInput).toHaveScreenshot("quantity-input-orphan-focused.png");
  });

  test("orphan quantity input unfocused", async ({ page, browserName }) => {
    await pasteOrphanRow(page, browserName);

    const qtyInput = getIngredientQtyInputAtIdx(page, 0);
    await qtyInput.click();
    await qtyInput.fill("100");
    await page.click("body");
    await expect(qtyInput).toHaveValue("100");

    await expect.soft(qtyInput).toHaveScreenshot("quantity-input-orphan-unfocused.png");
  });
});

/**
 * Force a table's scroll container to a fixed viewport size and scroll offset, then screenshot it.
 *
 * Pins the sticky `<thead>` / pinned columns against scrolled content so their z-order, opaque
 * backgrounds, and edges can be regression-checked mid-scroll. The fixed size makes the shot
 * deterministic and guarantees overflow regardless of how far the data spills at the test viewport
 * (e.g. the breakdown's handful of ingredient rows don't otherwise overflow vertically).
 */
async function captureScrollState(
  page: Page,
  container: Locator,
  size: { width: number; height: number },
  offset: { left: number; top: number },
  snapshot: string,
) {
  await container.evaluate((el, s) => {
    const style = (el as HTMLElement).style;
    style.flex = "none";
    style.width = `${s.width}px`;
    style.height = `${s.height}px`;
    style.maxWidth = "none";
    style.maxHeight = "none";
  }, size);
  await container.evaluate((el, o) => {
    el.scrollLeft = o.left;
    el.scrollTop = o.top;
  }, offset);
  await page.waitForTimeout(200);
  await expect.soft(container).toHaveScreenshot(snapshot);
}

test.describe("Visual Regression: Panels, Table Scroll States", () => {
  test("recipe editor - vertical scroll freezes header", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    await captureScrollState(
      page,
      page.getByTestId("recipe-editor-table-pane"),
      { width: 340, height: 200 },
      { left: 0, top: 100 },
      "recipe-editor-scroll-vertical.png",
    );
  });

  test("properties table - vertical scroll freezes header", async ({ page, browserName }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    await setPropertiesPanelKeyFilter(page, KeyFilter.All);

    await captureScrollState(
      page,
      page.getByTestId("properties-table-pane"),
      { width: 300, height: 240 },
      { left: 0, top: 200 },
      "properties-table-scroll-vertical.png",
    );
  });

  test("properties table - horizontal scroll pins Property column", async ({
    page,
    browserName,
  }) => {
    // Multiple recipes plus a delta column give the table enough columns to overflow horizontally
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    await setPropertiesPanelDeltaToggle(page, DELTA_TOGGLE_SHORT_LABELS[DeltaToggle.Relative]);

    await captureScrollState(
      page,
      page.getByTestId("properties-table-pane"),
      { width: 300, height: 240 },
      { left: 140, top: 0 },
      "properties-table-scroll-horizontal.png",
    );
  });

  test("composition breakdown - horizontal scroll pins Ingredient/Qty", async ({
    page,
    browserName,
  }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    await setCompositionBreakdownPanelKeyFilter(page, KeyFilter.All);

    await captureScrollState(
      page,
      page.locator("#composition-breakdown-table"),
      { width: 360, height: 220 },
      { left: 180, top: 0 },
      "composition-breakdown-scroll-horizontal.png",
    );
  });

  test("composition breakdown - vertical scroll freezes header/totals", async ({
    page,
    browserName,
  }) => {
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    await setCompositionBreakdownPanelKeyFilter(page, KeyFilter.All);

    await captureScrollState(
      page,
      page.locator("#composition-breakdown-table"),
      { width: 360, height: 220 },
      { left: 0, top: 120 },
      "composition-breakdown-scroll-vertical.png",
    );
  });
});

/** Bar orientations of the properties chart, which it picks from its panel's aspect ratio */
type ChartOrientation = "horizontal" | "vertical";

/** A panel size (px) */
type PanelSize = { width: number; height: number };

/** Chart panel size (px) giving each orientation: a portrait box and a landscape one */
const CHART_PANEL_ORIENTATION_SIZES: Record<ChartOrientation, PanelSize> = {
  horizontal: { width: 360, height: 640 },
  vertical: { width: 640, height: 360 },
};

/**
 * Size the chart panel to `size` before the page loads, so its orientation doesn't depend on the
 * default layout. At `md`, the visual project's breakpoint, a stored layout moves it to a
 * full-width row below the other panels, at least as tall, and a style rule sizes it within.
 */
async function presetPropertiesChartPanel(page: Page, size: PanelSize) {
  const md = DEFAULT_GRID_LAYOUTS.md;
  verifyDefined(md, "No default md layout");

  const y = Math.max(...md.map((item) => item.y + item.h));
  // Rows are at least the row height each; the margins between them only add to it
  const cell = { x: 0, y, w: GRID_COLS.md, h: Math.ceil(size.height / REACT_GRID_ROW_HEIGHT) };
  const layouts = {
    ...DEFAULT_GRID_LAYOUTS,
    md: md.map((item) => (item.i === "props-chart" ? { ...item, ...cell } : item)),
  };
  const stored = { version: LAYOUT_VERSION, fingerprint: layoutFingerprint(layouts), layouts };

  await page.addInitScript(
    ([key, value, { width, height }]) => {
      localStorage.setItem(key, JSON.stringify(value));
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = `#properties-chart-panel { width: ${width}px; height: ${height}px; }`;
        document.head.append(style);
      });
    },
    [STORAGE_KEYS.calculatorLayouts, stored, size] as const,
  );
}

test.describe("Visual Regression: Panels, Properties Chart Orientation", () => {
  const testPropertiesChartPanelOrientation = (
    orientation: ChartOrientation,
    recipeIds: RecipeID[],
  ) => {
    test(
      makeRecipesTestName(`PropertiesChartPanel ${orientation}`, recipeIds),
      async ({ page, browserName }) => {
        await presetPropertiesChartPanel(page, CHART_PANEL_ORIENTATION_SIZES[orientation]);

        await goToPageAndPasteRecipes(page, browserName, recipeIds);
        const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

        await expect
          .soft(panel)
          .toHaveScreenshot(
            makeRecipesScreenshotFilename(`properties-chart-panel-${orientation}`, recipeIds),
          );
      },
    );
  };

  for (const orientation of ["horizontal", "vertical"] as const) {
    testPropertiesChartPanelOrientation(orientation, [RecipeID.Main]);
    testPropertiesChartPanelOrientation(orientation, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  }
});

/** Targets (percentage units) on keys the Auto filter keeps for Main, offset so ticks stand out. */
const CHART_TARGETS: Record<string, number> = {
  [PropKey.TotalSolids]: 40,
  [PropKey.MSNF]: 11,
  [PropKey.TotalFats]: 16,
};

test.describe("Visual Regression: Panels, Properties Chart Balancing Targets", () => {
  const testPropertiesChartPanelTargets = (recipeIds: RecipeID[]) => {
    test(
      makeRecipesTestName("PropertiesChartPanel targets", recipeIds),
      async ({ page, browserName }) => {
        await presetBalancingTargets(page, CHART_TARGETS);

        await goToPageAndPasteRecipes(page, browserName, recipeIds);
        const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

        await expect
          .soft(panel)
          .toHaveScreenshot(
            makeRecipesScreenshotFilename("properties-chart-panel-targets", recipeIds),
          );
      },
    );
  };

  testPropertiesChartPanelTargets([RecipeID.Main]);
  testPropertiesChartPanelTargets([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);

  test("PropertiesChartPanel targets, horizontal orientation", async ({ page, browserName }) => {
    await presetBalancingTargets(page, CHART_TARGETS);
    await presetPropertiesChartPanel(page, CHART_PANEL_ORIENTATION_SIZES.horizontal);

    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    await expect.soft(panel).toHaveScreenshot("properties-chart-panel-targets-horizontal.png");
  });

  /** Points at Fats' column or row, so the readout under the chart shows its values. */
  async function hoverTotalFats(panel: Locator) {
    await panel.locator(`[data-key="${PropKey.TotalFats}"] [data-part="hit"]`).hover();
  }

  test("PropertiesChartPanel readout, one property picked", async ({ page, browserName }) => {
    await presetBalancingTargets(page, CHART_TARGETS);

    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    await hoverTotalFats(panel);
    await expect.soft(panel).toHaveScreenshot("properties-chart-panel-readout.png");
  });

  test("PropertiesChartPanel readout, dark theme", async ({ page, browserName }) => {
    await presetBalancingTargets(page, CHART_TARGETS);
    await page.emulateMedia({ colorScheme: "dark" });

    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    await hoverTotalFats(panel);
    await expect.soft(panel).toHaveScreenshot("properties-chart-panel-readout-dark.png");
  });

  test("PropertiesChartPanel readout, horizontal orientation", async ({ page, browserName }) => {
    await presetBalancingTargets(page, CHART_TARGETS);
    await presetPropertiesChartPanel(page, CHART_PANEL_ORIENTATION_SIZES.horizontal);

    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    const chart = panel.getByTestId("properties-chart");
    await expect(chart).toHaveAttribute("data-orientation", "horizontal");
    // Pick by keyboard: the screenshot may scroll the tall panel under a resting pointer.
    await parkCursor(page);
    await chart.locator("svg").focus();
    await page.keyboard.press("Home");
    await expect.soft(panel).toHaveScreenshot("properties-chart-panel-readout-horizontal.png");
  });

  test("PropertiesChartPanel readout, nothing picked, narrow", async ({ page, browserName }) => {
    await presetBalancingTargets(page, CHART_TARGETS);
    await presetPropertiesChartPanel(page, CHART_PANEL_ORIENTATION_SIZES.horizontal);

    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
    const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

    // Every name stays, cut to the narrow panel's columns, with a dash for each value
    await parkCursor(page);
    await expect(panel.getByTestId("properties-chart-readout-prop")).toHaveText("Pick a property");
    await expect
      .soft(panel.getByTestId("properties-chart-legend"))
      .toHaveScreenshot("properties-chart-panel-readout-empty-narrow.png");
  });
});

/** Normalization modes to visually verify. */
const NORM_MODE_CASES: [NormMode, string][] = [
  [NormMode.FullSpread, "full-spread"],
  [NormMode.TargetCentered, "target-centered"],
  [NormMode.ValueCentered, "value-centered"],
  [NormMode.FillRange, "fill-range"],
];

test.describe("Visual Regression: Panels, Properties Chart Normalization Modes", () => {
  for (const [mode, suffix] of NORM_MODE_CASES) {
    test(`PropertiesChartPanel normalization (${suffix})`, async ({ page, browserName }) => {
      // Targets give TargetCentered an anchor (it falls back to FullSpread without one)
      await presetBalancingTargets(page, CHART_TARGETS);

      await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA]);
      const panel = await locatePanelAndExpectVisible(page, "#properties-chart-panel");

      await setPropertiesChartPanelNormMode(page, NORM_MODE_SHORT_LABELS[mode]);
      // Let the chart redraw at the new normalization before capturing.
      await page.waitForTimeout(300);

      await expect.soft(panel).toHaveScreenshot(`properties-chart-panel-norm-${suffix}.png`);
    });
  }
});

/** The profiles the Overview tests grade Main against, picked for the statuses they give it */
const OVERVIEW_PROFILES = {
  // All four statuses on auto: 7 good, 1 acceptable, 2 just out of range and 1 out, of 11.
  iceCreamLight: { style: Style.IceCream, tier: IceCreamTier.Light, base: "auto", flavors: "auto" },
  // All four statuses again, on a style without a base, so the profile editor is a row shorter.
  frozenYogurt: { style: Style.FrozenYogurt, flavors: "auto" },
  // Alcohol's ranges clash with sherbet's, so composing them raises a profile issue.
  sherbetAlcohol: { style: Style.Sherbet, flavors: [Flavor.Alcohol] },
} satisfies Record<string, ProfileSetting>;

/** Custom properties for the Overview: four the default profile ranges, then three it doesn't */
const OVERVIEW_CUSTOM_KEYS = [
  PropKey.TotalFats,
  PropKey.MSNF,
  PropKey.TotalSolids,
  PropKey.POD,
  PropKey.TotalSugars,
  PropKey.Water,
  PropKey.AbsPAC,
];

/** Store the calculator's profile before navigation, for the Overview to grade Main against */
async function presetCalculatorProfile(page: Page, setting: ProfileSetting) {
  await page.addInitScript(
    ([k, s]) => {
      localStorage.setItem(k, JSON.stringify(s));
    },
    [STORAGE_KEYS.calculatorProfile, setting] as const,
  );
}

/** Store the Overview's Custom property filter and its picked keys before navigation */
async function presetOverviewCustomKeys(page: Page, propKeys: PropKey[]) {
  const root = STORAGE_KEYS.propertiesOverviewPanelView;
  await page.addInitScript(
    ([filterKey, selectedKey, keys]) => {
      localStorage.setItem(filterKey, JSON.stringify("Custom"));
      localStorage.setItem(selectedKey, JSON.stringify(keys));
    },
    [`${root}:filter`, `${root}:selected`, propKeys.map(String)] as const,
  );
}

/** Store the Overview's property filter before navigation */
async function presetOverviewKeyFilter(page: Page, keyFilter: KeyFilter) {
  await page.addInitScript(
    ([k, filter]) => {
      localStorage.setItem(k, JSON.stringify(filter));
    },
    [`${STORAGE_KEYS.propertiesOverviewPanelView}:filter`, keyFilter] as const,
  );
}

/** Paste Main, then locate the Overview panel and scroll it into view */
async function goToOverviewWithMain(page: Page, browserName: string) {
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);
  const panel = await locatePanelAndExpectVisible(page, "#properties-overview-panel");
  await panel.scrollIntoViewIfNeeded();
  return panel;
}

/** Open the Overview's settings dropdown from its gear, and return the dropdown */
async function openOverviewSettings(page: Page, panel: Locator) {
  await panel.getByTestId("panel-settings-button").click();
  const settings = page.getByTestId("panel-settings-panel");
  await expect(settings).toBeVisible();
  return settings;
}

test.describe("Visual Regression: Panels, Overview States", () => {
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    test(`Overview default profile, Main${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      const panel = await goToOverviewWithMain(page, browserName);

      await expect(panel.getByTestId("overview-rows")).toBeVisible();
      await expect.soft(panel).toHaveScreenshot(`properties-overview-panel-main${theme}.png`);
    });

    test(`Overview all four statuses${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await presetCalculatorProfile(page, OVERVIEW_PROFILES.iceCreamLight);
      const panel = await goToOverviewWithMain(page, browserName);

      await expect(panel.getByTestId("overview-counts").locator("[data-status]")).toHaveCount(4);
      await expect.soft(panel).toHaveScreenshot(`properties-overview-panel-statuses${theme}.png`);
    });

    test(`Overview custom properties, some unranged${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await presetOverviewCustomKeys(page, OVERVIEW_CUSTOM_KEYS);
      const panel = await goToOverviewWithMain(page, browserName);

      await expect(panel.getByTestId("panel-settings-changed")).toBeVisible();
      await expect.soft(panel).toHaveScreenshot(`properties-overview-panel-custom${theme}.png`);
    });
  }

  test("Overview counts row, all four statuses", async ({ page, browserName }) => {
    await presetCalculatorProfile(page, OVERVIEW_PROFILES.iceCreamLight);
    const panel = await goToOverviewWithMain(page, browserName);

    const counts = panel.getByTestId("overview-counts");
    await expect.soft(counts).toHaveScreenshot("properties-overview-counts-statuses.png");
  });

  test("Overview all rows, scrolled through", async ({ page, browserName }) => {
    await presetOverviewKeyFilter(page, KeyFilter.Ranged);
    const panel = await goToOverviewWithMain(page, browserName);

    const rows = panel.getByTestId("overview-rows");
    expect(await captureFullContent(page, rows)).toMatchSnapshot(
      "properties-overview-rows-full.png",
    );
  });

  test("Overview frozen yogurt profile", async ({ page, browserName }) => {
    await presetCalculatorProfile(page, OVERVIEW_PROFILES.frozenYogurt);
    const panel = await goToOverviewWithMain(page, browserName);

    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-frozen-yogurt.png");
  });

  test("Overview profile issues chip", async ({ page, browserName }) => {
    await presetCalculatorProfile(page, OVERVIEW_PROFILES.sherbetAlcohol);
    const panel = await goToOverviewWithMain(page, browserName);

    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-issues.png");
  });

  test("Overview profile folded", async ({ page, browserName }) => {
    await presetCalculatorProfile(page, OVERVIEW_PROFILES.iceCreamLight);
    const panel = await goToOverviewWithMain(page, browserName);

    await panel.getByTestId("panel-fold-toggle").click();
    await expect(panel.getByTestId("panel-fold")).toHaveAttribute("data-open", "false");
    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-folded.png");
  });

  test("Overview narrow panel stacks the profile fields", async ({ page, browserName }) => {
    await presetCalculatorProfile(page, OVERVIEW_PROFILES.iceCreamLight);
    const panel = await goToOverviewWithMain(page, browserName);

    // Narrower than the profile editor's @sm container query, so each field takes its own row.
    await panel.evaluate((el) => {
      (el as HTMLElement).style.width = "260px";
    });
    await page.waitForTimeout(200);
    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-narrow.png");
  });

  test("Overview settings dropdown, Auto", async ({ page, browserName }) => {
    const panel = await goToOverviewWithMain(page, browserName);

    const settings = await openOverviewSettings(page, panel);
    await expect.soft(settings).toHaveScreenshot("properties-overview-settings-auto.png");
  });

  test("Overview settings dropdown, Custom", async ({ page, browserName }) => {
    await presetOverviewCustomKeys(page, OVERVIEW_CUSTOM_KEYS);
    const panel = await goToOverviewWithMain(page, browserName);

    const settings = await openOverviewSettings(page, panel);
    await expect.soft(settings).toHaveScreenshot("properties-overview-settings-custom.png");
  });

  test("Overview custom properties list", async ({ page, browserName }) => {
    await presetOverviewCustomKeys(page, OVERVIEW_CUSTOM_KEYS);
    const panel = await goToOverviewWithMain(page, browserName);

    const settings = await openOverviewSettings(page, panel);
    await settings.locator("#customize-keys-button").click();
    // The list's close button sits in the list's own popup, so its parent is that popup.
    const list = page.getByTestId("key-filter-close").locator("..");
    await expect(list).toBeVisible();
    await expect.soft(list).toHaveScreenshot("properties-overview-custom-keys-list.png");
  });

  test("Overview custom properties, none picked", async ({ page, browserName }) => {
    await presetOverviewCustomKeys(page, []);
    const panel = await goToOverviewWithMain(page, browserName);

    await expect(panel.getByTestId("overview-empty")).toBeVisible();
    await expect.soft(panel).toHaveScreenshot("properties-overview-panel-custom-none.png");
  });
});
