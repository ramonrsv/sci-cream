import { test, expect, Page } from "@playwright/test";

import {
  getPropKeys,
  getMixProperty,
  isBalanceableKey,
  PropKey,
  LightRecipe,
  propToCompKey,
} from "@workspace/sci-cream";

import { DeltaToggle } from "@/app/_elements/selects/delta-toggle-select";
import { roundToCompositionValueFormat, TARGET_FEASIBILITY_REL_TOL } from "@/lib/comp-value-format";
import { targetStatus } from "@/lib/sci-cream/balancing";
import { Color } from "@/lib/styles/colors";
import {
  clearFocusAndHover,
  getBalancingAutoBalanceToggle,
  getBalancingBalanceButton,
  goToPageAndWaitFor,
  goToPageAndPasteRecipes,
  openBalancingPanelSettings,
  parkCursor,
  presetBalancingSelection,
  presetBalancingTargets,
  presetBalancingView,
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
 * `PropKey`s used to exercise particular code paths in `BalancingRow` close-ups, e.g. with and
 * without reference values, a key the recipe can't change, etc.
 *
 * These are intentionally chosen for their specific behavior, e.g. whether the reference recipe(s)
 * have a non-zero value for it, not for what they represent. If definitions change in the future
 * that alter those behaviors, then the invariant checks below will fail loudly so the test choices
 * can be updated.
 */
const KEY_IN_AUTO_FILTER = PropKey.TotalSolids;
const KEY_MIXED_REF_VALS = PropKey.ABV;
const KEY_UNAFFECTABLE = PropKey.Sucralose;
const KEY_PRIORITY = PropKey.MSNF;

/** Main's mix properties, which the targets below are set against */
const MAIN_PROPS = WASM_BRIDGE.calculate_recipe_mix_properties(getLightRecipe(RecipeID.Main));

/** Main's value for `propKey`, rounded as the Balancing rows show and grade it */
function mainShown(propKey: PropKey): number {
  return roundToCompositionValueFormat(getMixProperty(MAIN_PROPS, propKey))!;
}

/**
 * A target for `propKey` that Main's shown value is `off` of, as a signed fraction of the target,
 * positive when over; rounded as a target typed in would be.
 */
function targetOff(propKey: PropKey, off: number): number {
  return roundToCompositionValueFormat(mainShown(propKey) / (1 + off))!;
}

/** A row set against Main: its key, how far Main is off its target, and the status that gives */
interface TargetCase {
  name: string;
  propKey: PropKey;
  off: number;
  color: Color;
  met?: boolean;
}

/**
 * One row per status, each a different property of Main, so the off by figures vary in size: met,
 * then good, close, off and far off, alternating under and over so the bars run both ways. Far off
 * is past the bar's reach, so its bar runs to the end of the track.
 */
const BAND_CASES: TargetCase[] = [
  { name: "met", propKey: PropKey.TotalSolids, off: 0, color: Color.GraphGreen, met: true },
  { name: "good, under", propKey: PropKey.MSNF, off: -0.025, color: Color.GraphGreen },
  { name: "close, over", propKey: PropKey.TotalFats, off: 0.075, color: Color.GraphYellow },
  { name: "off, under", propKey: PropKey.TotalSugars, off: -0.125, color: Color.GraphOrange },
  { name: "far off, over", propKey: PropKey.POD, off: 0.8, color: Color.GraphRedDull },
];

/** Every target good, so the panel shows its "Balanced" banner: one met, one under, one over */
const BALANCED_CASES: TargetCase[] = [
  BAND_CASES[0],
  BAND_CASES[1],
  { name: "good, over", propKey: PropKey.TotalFats, off: 0.02, color: Color.GraphGreen },
];

/** A property shown without a target, beside the targeted rows */
const KEY_NO_TARGET = PropKey.Water;

/** The targets of `cases`, keyed as {@link presetBalancingTargets} takes them */
function targetsOf(cases: TargetCase[]): Record<string, number> {
  return Object.fromEntries(cases.map((c) => [String(c.propKey), targetOff(c.propKey, c.off)]));
}

/** The rows of `cases`, then {@link KEY_NO_TARGET} */
function keysOf(cases: TargetCase[]): PropKey[] {
  return [...cases.map((c) => c.propKey), KEY_NO_TARGET];
}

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

test("Each target case grades Main as it says, and raises no target issues", () => {
  for (const cases of [BAND_CASES, BALANCED_CASES]) {
    for (const c of cases) {
      const status = targetStatus(mainShown(c.propKey), targetOff(c.propKey, c.off));
      expect(status?.color, c.name).toBe(c.color);
      expect(status?.met, c.name).toBe(c.met === true);
    }

    // An issue would outline its rows and add a chip to the header, muddying the shots.
    const targets = cases.map((c) => [c.propKey, targetOff(c.propKey, c.off)] as const);
    const report = WASM_BRIDGE.validate_recipe_targets(
      getLightRecipe(RecipeID.Main),
      targets as never,
      TARGET_FEASIBILITY_REL_TOL,
      undefined,
      [],
      undefined,
    ) as { issues: unknown[] };
    expect(report.issues).toEqual([]);
  }

  expect(mainShown(KEY_NO_TARGET)).toBeGreaterThan(0);
});

/**
 * Preset the panel to show `cases` and {@link KEY_NO_TARGET} with their targets, Off by reading
 * `offBy`, then paste Main and locate the panel. Asserts each row grades as its case says, and that
 * every row fits without scrolling, so a shot of the panel holds them all.
 */
async function goToBalancingWithTargets(
  page: Page,
  browserName: string,
  cases: TargetCase[],
  offBy: DeltaToggle.Absolute | DeltaToggle.Relative = DeltaToggle.Relative,
) {
  await presetBalancingView(page, keysOf(cases), offBy);
  await presetBalancingTargets(page, targetsOf(cases));
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

  const view = await locateBalancingViewAndExpectVisible(page);
  await view.scrollIntoViewIfNeeded();

  for (const c of cases) {
    const row = await locateBalancingRowByKeyAndExpectVisible(page, c.propKey);
    await expect(row, c.name).toHaveAttribute("data-status", c.color);
  }
  const noTarget = await locateBalancingRowByKeyAndExpectVisible(page, KEY_NO_TARGET);
  await expect(noTarget).toHaveAttribute("data-status", "");

  const scroller = view.getByTestId("balancing-rows").locator("..");
  expect(await scroller.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);

  await parkCursor(page);
  return view;
}

test.describe("Visual Regression: BalancingView, target statuses", () => {
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    for (const [offBy, mode] of [
      [DeltaToggle.Relative, "rel"],
      [DeltaToggle.Absolute, "abs"],
    ] as const) {
      // Every status, its bar and its off by, the summary strip with its counts, and the legend.
      // Under Abs, the figures line up on their decimal point, with Met centered on them.
      test(`every status, off by ${mode}${theme}`, async ({ page, browserName }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        const view = await goToBalancingWithTargets(page, browserName, BAND_CASES, offBy);

        await expect(view.getByTestId("balancing-summary")).toBeVisible();
        await expect.soft(view).toHaveScreenshot(`balancing-view-statuses-${mode}${theme}.png`);
      });
    }

    test(`every target good, Balanced${theme}`, async ({ page, browserName }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      const view = await goToBalancingWithTargets(page, browserName, BALANCED_CASES);

      await expect(view.getByTestId("balancing-banner")).toBeVisible();
      await expect.soft(view).toHaveScreenshot(`balancing-view-balanced${theme}.png`);
    });
  }

  test("Balanced banner and summary strip take the same height", async ({ page, browserName }) => {
    const view = await goToBalancingWithTargets(page, browserName, BALANCED_CASES);

    const banner = view.getByTestId("balancing-banner");
    await expect.soft(banner).toHaveScreenshot("balancing-banner.png");
    const bannerHeight = (await banner.boundingBox())!.height;

    // Push one target far off, so the banner gives way to the strip and its counts.
    const { propKey } = BALANCED_CASES[2];
    const row = await locateBalancingRowByKeyAndExpectVisible(page, propKey);
    await row.getByTestId(`balancing-row-${propKey}-target`).fill("5");
    await clearFocusAndHover(page);
    await expect(row).toHaveAttribute("data-status", Color.GraphRedDull);

    const summary = view.getByTestId("balancing-summary");
    await expect(summary).toContainText("2 of 3 within 5%");
    await expect.soft(summary).toHaveScreenshot("balancing-summary.png");
    expect((await summary.boundingBox())!.height).toBe(bannerHeight);
  });

  test("legend", async ({ page, browserName }) => {
    const view = await goToBalancingWithTargets(page, browserName, BAND_CASES);

    await expect
      .soft(view.getByTestId("balancing-legend"))
      .toHaveScreenshot("balancing-legend.png");
  });

  test("met row", async ({ page, browserName }) => {
    await goToBalancingWithTargets(page, browserName, BAND_CASES);

    const { propKey } = BAND_CASES[0];
    const row = await locateBalancingRowByKeyAndExpectVisible(page, propKey);
    await expect(row.getByTestId(`balancing-row-${propKey}-target-met`)).toBeVisible();
    await expect.soft(row).toHaveScreenshot("balancing-row-met.png");
  });

  test("narrow panel", async ({ page, browserName }) => {
    const view = await goToBalancingWithTargets(page, browserName, BAND_CASES);

    // Narrower than the rows' columns need, so the header's actions wrap and the rows scroll
    await view.evaluate((el) => {
      (el as HTMLElement).style.width = "380px";
    });
    await page.waitForTimeout(200);
    await expect.soft(view).toHaveScreenshot("balancing-view-narrow.png");
  });
});

test.describe("Visual Regression: BalancingRow target input", () => {
  test("clear button shows on hover, and on focus", async ({ page, browserName }) => {
    await goToBalancingWithTargets(page, browserName, BAND_CASES);

    // The close row, as it rests, then with its target hovered, then focused
    const { propKey } = BAND_CASES[2];
    const row = await locateBalancingRowByKeyAndExpectVisible(page, propKey);
    const input = row.getByTestId(`balancing-row-${propKey}-target`);
    const clear = row.getByTestId(`balancing-row-${propKey}-clear-target`);

    await expect(clear).toHaveCSS("opacity", "0");
    await expect.soft(row).toHaveScreenshot("balancing-row-close.png");

    await input.hover();
    await expect(clear).toHaveCSS("opacity", "1");
    await expect.soft(row).toHaveScreenshot("balancing-row-clear-target-hover.png");

    await parkCursor(page);
    await input.focus();
    await expect(clear).toHaveCSS("opacity", "1");
    await expect.soft(row).toHaveScreenshot("balancing-row-clear-target-focus.png");
  });
});

test.describe("Visual Regression: BalancingView settings", () => {
  test("settings dropdown, Custom and Abs", async ({ page, browserName }) => {
    await presetBalancingView(page, keysOf(BAND_CASES), DeltaToggle.Absolute);
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    await openBalancingPanelSettings(page);
    const settings = page.getByTestId("panel-settings-panel");
    await expect(settings).toBeVisible();
    await expect.soft(settings).toHaveScreenshot("balancing-settings.png");
  });
});

/** The states of the Auto half of the Balance split button, as its `data-state` names them */
type AutoState = "off" | "on" | "paused";

/**
 * Go to the panel with {@link BALANCED_CASES}' targets and put Auto in `state`, then locate the
 * Balance split button, both halves. Auto isn't kept between visits, so a click turns it on, which
 * balances Main to its targets; paused then follows from an error, a negative target.
 */
async function goToBalanceButton(page: Page, browserName: string, state: AutoState) {
  await goToBalancingWithTargets(page, browserName, BALANCED_CASES);

  const balance = getBalancingBalanceButton(page);
  const toggle = getBalancingAutoBalanceToggle(page);

  // Using .dispatchEvent("click") instead of .click() to avoid hover state styling
  if (state !== "off") {
    await toggle.dispatchEvent("click");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  }
  if (state === "paused") {
    const { propKey } = BALANCED_CASES[1];
    const row = await locateBalancingRowByKeyAndExpectVisible(page, propKey);
    await row.getByTestId(`balancing-row-${propKey}-target`).fill("-2");
  }

  await clearFocusAndHover(page);
  await expect(toggle).toHaveAttribute("data-state", state);
  // A failed Balance would outline the button as an error, which isn't what these shots cover.
  await expect(balance).not.toHaveClass(/issue-border-error/);
  return balance.locator("..");
}

test.describe("Visual Regression: BalancingView Balance button", () => {
  for (const dark of [false, true]) {
    const theme = dark ? "-dark" : "";

    // Balance stays the one filled button; the Auto half is grey while off, tinted green while on
    // and yellow while paused, with the switch inside to match.
    for (const state of ["off", "on", "paused"] as const) {
      test(`Auto ${state}${theme}`, async ({ page, browserName }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        const button = await goToBalanceButton(page, browserName, state);

        await expect
          .soft(button)
          .toHaveScreenshot(`balancing-balance-button-auto-${state}${theme}.png`);
      });
    }
  }

  test("Auto off, hovered", async ({ page, browserName }) => {
    const button = await goToBalanceButton(page, browserName, "off");

    await getBalancingAutoBalanceToggle(page).hover();
    await expect.soft(button).toHaveScreenshot("balancing-balance-button-auto-off-hover.png");
  });
});

test.describe("Visual Regression: BalancingRow, Empty State", () => {
  test("no recipe, no target", async ({ page }) => {
    await presetBalancingView(page, [KEY_NO_TARGET]);
    await goToPageAndWaitFor(page, "/calculator");

    const row = await locateBalancingRowByKeyAndExpectVisible(page, KEY_NO_TARGET);
    await expect.soft(row).toHaveScreenshot("balancing-row-empty.png");
  });
});

test.describe("Visual Regression: BalancingRow, reference buttons", () => {
  // A reference without a value for the key keeps its column, but hides its button.
  const testMixedRefVals = (recipeIds: RecipeID[]) => {
    test(makeRecipesTestName("mixed ref vals", recipeIds), async ({ page, browserName }) => {
      await presetBalancingView(page, [KEY_MIXED_REF_VALS]);
      await goToPageAndPasteRecipes(page, browserName, recipeIds);

      const row = await locateBalancingRowByKeyAndExpectVisible(page, KEY_MIXED_REF_VALS);
      await clearFocusAndHover(page);
      await expect
        .soft(row)
        .toHaveScreenshot(makeRecipesScreenshotFilename("balancing-row-mixed-ref-vals", recipeIds));
    });
  };

  testMixedRefVals([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  testMixedRefVals([RecipeID.RefA, RecipeID.RefB]);
});

test.describe("Visual Regression: BalancingRow remove button, highlights", () => {
  test("remove button hidden under Auto, shown under Custom", async ({ page }) => {
    await presetBalancingSelection(page, [KEY_IN_AUTO_FILTER]);
    await goToPageAndWaitFor(page, "/calculator");

    const removeButton = page.locator(`[data-testid="balancing-row-${KEY_IN_AUTO_FILTER}-remove"]`);

    let card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_IN_AUTO_FILTER);
    await expect(removeButton).toHaveCount(0);
    await expect.soft(card).toHaveScreenshot("balancing-row-auto-filter.png");

    await selectBalancingKeyFilterCustom(page);
    card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_IN_AUTO_FILTER);
    await expect(removeButton).toBeVisible();
    await expect.soft(card).toHaveScreenshot("balancing-row-custom-filter.png");
  });

  test("highlights for warnings and errors", async ({ page, browserName }) => {
    await presetBalancingView(page, [KEY_UNAFFECTABLE]);
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_UNAFFECTABLE);
    const input = card.getByTestId(`balancing-row-${KEY_UNAFFECTABLE}-target`);

    await input.fill("2");
    await clearFocusAndHover(page);
    await expect.soft(card).toHaveScreenshot("balancing-row-warning-highlight.png");

    await input.fill("-2");
    await clearFocusAndHover(page);
    await expect.soft(card).toHaveScreenshot("balancing-row-error-highlight.png");
  });
});

test.describe("Visual Regression: BalancingRow priority toggle", () => {
  test("priority marker at each of the four priority states", async ({ page }) => {
    await presetBalancingView(page, [KEY_PRIORITY]);
    await goToPageAndWaitFor(page, "/calculator");

    const card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_PRIORITY);
    const priorityButton = card.getByTestId(`balancing-row-${KEY_PRIORITY}-priority`);

    await expect.soft(card).toHaveScreenshot("balancing-row-priority-normal.png");

    // Using .dispatchEvent("click") instead of .click() to avoid hover state styling

    await priorityButton.dispatchEvent("click");
    await expect.soft(card).toHaveScreenshot("balancing-row-priority-high.png");

    await priorityButton.dispatchEvent("click");
    await expect.soft(card).toHaveScreenshot("balancing-row-priority-critical.png");

    await priorityButton.dispatchEvent("click");
    await expect.soft(card).toHaveScreenshot("balancing-row-priority-low.png");
  });
});

test.describe("Visual Regression: BalancingView balancing issues", () => {
  test("warnings and errors hint and dropdown", async ({ page, browserName }) => {
    await presetBalancingView(page, [KEY_PRIORITY, KEY_UNAFFECTABLE]);
    await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

    let card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_PRIORITY);
    let input = card.getByTestId(`balancing-row-${KEY_PRIORITY}-target`);
    await input.fill("-2");

    card = await locateBalancingRowByKeyAndExpectVisible(page, KEY_UNAFFECTABLE);
    input = card.getByTestId(`balancing-row-${KEY_UNAFFECTABLE}-target`);
    await input.fill("2");
    await clearFocusAndHover(page);

    const view = await locateBalancingViewAndExpectVisible(page);
    await expect.soft(view).toHaveScreenshot("balancing-view-warnings-and-error-highlights.png");

    await view.getByTestId("issues-chip-toggle").click();
    const popup = page.locator(`[data-testid="issues-chip-popup"]`);
    await expect(popup).toBeVisible();
    await expect.soft(popup).toHaveScreenshot("balancing-issues-popup.png");
  });
});
