import { RecipeID } from "@/__tests__/assets";
import {
  getEvaporationInput,
  getRecipeEditorPanelRecipeSelectBox,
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
      { label: "A", target: getRecipeEditorPanelRecipeSelectBox(page) },
      // Its label starts at its left edge, which a box pulled in to clear C would run over
      { label: "B", target: getEvaporationInput(page).locator(".."), outset: { left: 6 } },
      { label: "C", target: actions, placement: "top-right" },
      { label: "D", target: nameRow, placement: "left" },
      { label: "E", target: panel.getByTestId("recipe-editor-table-pane"), placement: "left" },
    ],
  };
});
