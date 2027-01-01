import { test, expect, type Page } from "@playwright/test";

import { QtyToggle, QTY_TOGGLE_SHORT_LABELS } from "@/app/_elements/selects/qty-toggle-select";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { CompKey, comp_key_as_med_str, PropKey } from "@workspace/sci-cream";

import { RecipeID, getRecipeText, getLightRecipe } from "@/__tests__/assets";

import {
  addIngredientToEditor,
  getAddIngredientButton,
  getIngredientNameAtIdx,
  getIngredientPickerInput,
  getIngredientQtyInputAtIdx,
  getRecipeEditorSlotButton,
  setPropertiesPanelQtyToggle,
  getPropertiesPanelValueElement,
  getCompositionBreakdownPanelRecipeSelector,
  openCompositionBreakdownPanelSettings,
  setCompositionBreakdownPanelQtyToggle,
  setCompositionBreakdownPanelKeyFilter,
  getCompositionBreakdownTableValueElement,
  pasteToClipboard,
  getPasteButton,
  getRecipeUpdateCheckElements,
  getExpectedRecipeUpdateValues,
  expectRecipeElementsToHaveExpected,
  makeExpectedRecipeUpdates,
  pasteRecipeAndWaitForUpdate,
  PASTE_CHECK_DEFAULT_ING_IDX,
  expectRecipePasteCompleted,
  loginAsTestUserWithCredentials,
  goToPageAndWaitFor,
} from "@/__tests__/e2e/util";

import { selectOption } from "@/__tests__/e2e/select";
import { formatTimeBenchmarkResultForUpload } from "@/__benches__/util";
import {
  allBenchmarkResultsForUpload,
  doBenchmarkTimeMeasurements as doBenchmarkTimeMeasurementsGeneric,
  timeExecution,
} from "@/__benches__/e2e/util";

import { STORAGE_KEYS } from "@/lib/storage-keys";
import { sleep_ms } from "@/lib/util";
import { TEST_USER_B } from "@/__tests__/seed-assets";

const COUNT_TIME_RUNS = 10; // Number of runs for each execution time benchmark
const QTY_UPDATES_PER_LOOP = 50; // Number of times to update an ingredient's quantity per loop

/**
 * Helper function to run time measurements benchmarks and collect results for upload
 *
 * It wraps the generic {@link doBenchmarkTimeMeasurements} function, providing a fixed number of
 * runs, automatically formatting results for upload, and storing them in a shared array for output.
 */
function doBenchmarkTimeMeasurements(name: string, run: () => Promise<number>) {
  return doBenchmarkTimeMeasurementsGeneric(COUNT_TIME_RUNS, name, run).then((result) => {
    allBenchmarkResultsForUpload.push(formatTimeBenchmarkResultForUpload(result));
    return result;
  });
}

/**
 * Start each load of `page` with an empty recipe editor, so a run doesn't find its result already
 * restored from the run before. The editor stores its recipes as a page is left, so they can only
 * be removed once the next one loads.
 */
async function forgetRecipesOnLoad(page: Page) {
  await page.addInitScript((key) => localStorage.removeItem(key), STORAGE_KEYS.recipeStores);
}

test.describe("Recipe Responsiveness Performance Benchmarks", () => {
  test.setTimeout(10 * 60 * 1000);

  test("should measure initial page load time", async ({ page }) => {
    await doBenchmarkTimeMeasurements("Initial page load", async () => {
      return timeExecution(async () => {
        await page.goto("/calculator");
        await page.waitForLoadState("networkidle");
      });
    });
  });

  test("should measure recipe ingredient input responsiveness", async ({ page }) => {
    await forgetRecipesOnLoad(page);
    await doBenchmarkTimeMeasurements("Ingredient name input", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await getAddIngredientButton(page).click();
      const pickerInput = getIngredientPickerInput(page);

      return timeExecution(async () => {
        await pickerInput.fill("2% Milk");
        await pickerInput.press("Enter");
        await expect(getIngredientNameAtIdx(page, 0)).toHaveText("2% Milk");
      });
    });
  });

  test("should measure composition grid ingredient input responsiveness", async ({ page }) => {
    await forgetRecipesOnLoad(page);
    await doBenchmarkTimeMeasurements("Ingredient name input to composition", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await setCompositionBreakdownPanelQtyToggle(
        page,
        QTY_TOGGLE_SHORT_LABELS[QtyToggle.Composition],
      );

      await getAddIngredientButton(page).click();
      const pickerInput = getIngredientPickerInput(page);
      const milkFatStr = comp_key_as_med_str(CompKey.MilkFat);

      return timeExecution(async () => {
        await pickerInput.fill("2% Milk");
        await pickerInput.press("Enter");
        await page.getByRole("columnheader", { name: milkFatStr }).waitFor();
        const milkFatCompValue = await getCompositionBreakdownTableValueElement(
          page,
          0,
          CompKey.MilkFat,
        );
        await expect(milkFatCompValue).toHaveText("2");
      });
    });
  });

  test("should measure recipe quantity input responsiveness", async ({ page }) => {
    await forgetRecipesOnLoad(page);
    await doBenchmarkTimeMeasurements("Ingredient quantity input", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await addIngredientToEditor(page, "2% Milk");
      const ingQtyInput = getIngredientQtyInputAtIdx(page, 0);

      return timeExecution(async () => {
        await ingQtyInput.fill("100");
        await expect(ingQtyInput).toHaveValue("100");
      });
    });
  });

  test("should measure properties grid quantity input responsiveness", async ({ page }) => {
    await forgetRecipesOnLoad(page);
    await doBenchmarkTimeMeasurements("Ingredient quantity input to mix property", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await setPropertiesPanelQtyToggle(page, QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity]);

      await addIngredientToEditor(page, "2% Milk");

      const ingQtyInput = getIngredientQtyInputAtIdx(page, 0);
      const milkFatPropValue = getPropertiesPanelValueElement(page, PropKey.MilkFat);

      return timeExecution(async () => {
        await ingQtyInput.fill("100");
        await expect(milkFatPropValue).toHaveText("2");
      });
    });
  });

  test("should measure recipe paste responsiveness", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    await forgetRecipesOnLoad(page);
    await doBenchmarkTimeMeasurements("Recipe paste", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await setCompositionBreakdownPanelKeyFilter(page, KeyFilter.All);

      const elements = await getRecipeUpdateCheckElements(page, RecipeID.Main);
      const expected = getExpectedRecipeUpdateValues(getLightRecipe(RecipeID.Main));

      await pasteToClipboard(page, browserName, getRecipeText(RecipeID.Main));
      const pasteButton = getPasteButton(page);

      return timeExecution(async () => {
        await pasteButton.click();
        await expectRecipeElementsToHaveExpected(elements, expected);
      });
    });
  });

  test("should measure recipe switch responsiveness", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    await doBenchmarkTimeMeasurements("Recipe switch", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.Main);
      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.RefA);

      const editorMainSlot = getRecipeEditorSlotButton(page, RecipeID.Main);
      const compGridRecipeSelect = getCompositionBreakdownPanelRecipeSelector(page);

      const elements = await getRecipeUpdateCheckElements(page, RecipeID.Main);
      const expected = getExpectedRecipeUpdateValues(getLightRecipe(RecipeID.Main));

      // Untimed: open the settings with the breakdown's recipe select; the slot click closes them
      await openCompositionBreakdownPanelSettings(page);

      return timeExecution(async () => {
        await selectOption(page, compGridRecipeSelect, RecipeID.Main);
        await editorMainSlot.click();
        await expectRecipeElementsToHaveExpected(elements, expected);
      });
    });
  });

  const RECIPE_QTY_UPDATES_EXPECTED_VALUES = makeExpectedRecipeUpdates(
    QTY_UPDATES_PER_LOOP,
    getLightRecipe(RecipeID.Main),
    PASTE_CHECK_DEFAULT_ING_IDX,
  );

  test("should measure rapid ingredient quantity updates, waiting each update completion", async ({
    page,
    browserName,
  }) => {
    await doBenchmarkTimeMeasurements("Rapid ingredient quantity updates, each", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.Main);
      const elements = await getRecipeUpdateCheckElements(page, RecipeID.Main);

      return timeExecution(async () => {
        for (const expected of RECIPE_QTY_UPDATES_EXPECTED_VALUES) {
          await elements.ingQtyInput.fill(expected.ingQty);
          await expectRecipeElementsToHaveExpected(elements, expected);
        }
      }, RECIPE_QTY_UPDATES_EXPECTED_VALUES.length);
    });
  });

  test("should measure rapid ingredient quantity updates, checking final completion", async ({
    page,
    browserName,
  }) => {
    await doBenchmarkTimeMeasurements("Rapid ingredient quantity updates, final", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.Main);
      const elements = await getRecipeUpdateCheckElements(page, RecipeID.Main);

      const finalExpected =
        RECIPE_QTY_UPDATES_EXPECTED_VALUES[RECIPE_QTY_UPDATES_EXPECTED_VALUES.length - 1];

      return timeExecution(async () => {
        for (const expected of RECIPE_QTY_UPDATES_EXPECTED_VALUES)
          await elements.ingQtyInput.fill(expected.ingQty);

        await expectRecipeElementsToHaveExpected(elements, finalExpected);
      }, RECIPE_QTY_UPDATES_EXPECTED_VALUES.length);
    });
  });

  test("should measure page refresh and recipe paste from storage", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    await doBenchmarkTimeMeasurements("Page refresh to paste from storage", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.Main);

      // Wait for interval to save to local storage
      await sleep_ms(2000);

      return timeExecution(async () => {
        await page.goto("/calculator");
        await page.waitForLoadState("domcontentloaded");

        await expectRecipePasteCompleted(page, RecipeID.Main);
      });
    });
  });

  test("should measure page refresh and recipe paste from storage, with user-defined ingredients", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    await goToPageAndWaitFor(page, "/calculator");

    await loginAsTestUserWithCredentials(page, TEST_USER_B);

    await doBenchmarkTimeMeasurements("Refresh to paste, with user-defined ings", async () => {
      await goToPageAndWaitFor(page, "/calculator");

      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.MainWithUserDefined);

      // Wait for interval to save to local storage
      await sleep_ms(2000);

      return timeExecution(async () => {
        await page.goto("/calculator");
        await page.waitForLoadState("domcontentloaded");

        await expectRecipePasteCompleted(page, RecipeID.MainWithUserDefined);
      });
    });
  });
});
