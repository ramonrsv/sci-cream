import { RecipeID } from "@/__tests__/assets";
import {
  getEvaporationInput,
  getRecipeEditorBatchSizeInput,
  getRecipeEditorSlotToggle,
  goToPageAndPasteRecipes,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's calculator page, `content/docs/guide/calculator.md`. */

guideShot("recipe editor", async ({ page, browserName }) => {
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main]);

  const panel = page.locator("#recipe-editor-panel");
  const actions = panel.getByRole("button", { name: "Paste recipe from clipboard" }).locator("..");
  const nameRow = panel.getByRole("textbox", { name: "Recipe name" }).locator("..");
  return {
    name: ["calculator", "recipe-editor"],
    frame: panel,
    callouts: [
      { label: "A", target: getRecipeEditorSlotToggle(page) },
      { label: "B", target: actions, placement: "top-right" },
      { label: "C", target: nameRow, placement: "left" },
      // Both labels start at the left edge, which a box pulled in to clear a neighbour would cover
      {
        label: "D",
        target: getRecipeEditorBatchSizeInput(page).locator(".."),
        placement: "left",
        outset: { left: 6 },
      },
      {
        label: "E",
        target: getEvaporationInput(page).locator(".."),
        placement: "right",
        outset: { left: 6 },
      },
      { label: "F", target: panel.getByTestId("recipe-editor-table-pane"), placement: "left" },
    ],
  };
});
