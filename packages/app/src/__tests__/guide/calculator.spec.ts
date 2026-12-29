import { RecipeID } from "@/__tests__/assets";
import {
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
  setCompositionBreakdownPanelRecipe,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's calculator page, `content/docs/guide/calculator.md`. */

/** Tall enough for every panel of the default layout at this width, which runs three rows deep. */
const WHOLE_VIEWPORT = { width: 1280, height: 2000 };

guideShot("whole", async ({ page, browserName }) => {
  await page.setViewportSize(WHOLE_VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);

  // Pasting leaves the editor and the breakdown on the last slot filled; show the recipe in both
  await getRecipeEditorSlotButton(page, "Recipe").click();
  await setCompositionBreakdownPanelRecipe(page, "Recipe");

  // Targets from Ref A, so Balancing shows how far the recipe is from them
  await page.getByTestId("balancing-fill-all-Ref A").click();

  const panel = (id: string) => page.locator(`#${id}`);
  // Each box sits inside its panel, so a badge on its corner stays clear of the next panel's box,
  // and its badge is on the bottom corner, where it covers no panel's name
  const inside = {
    placement: "bottom-left",
    outset: { left: -6, top: -6, right: -6, bottom: -6 },
  } as const;
  return {
    name: ["calculator", "whole"],
    frame: page.locator(".calculator-grid"),
    // The grid runs nearly to the viewport's right edge, and the badges reach only just past it
    padding: 8,
    callouts: [
      { label: "A", target: panel("recipe-editor-panel"), ...inside },
      { label: "B", target: panel("properties-overview-panel"), ...inside },
      { label: "C", target: panel("properties-chart-panel"), ...inside },
      { label: "D", target: panel("balancing-panel"), ...inside },
      { label: "E", target: panel("fpd-graph-panel"), ...inside },
      { label: "F", target: panel("properties-panel"), ...inside },
      { label: "G", target: panel("composition-breakdown-panel"), ...inside },
    ],
  };
});
