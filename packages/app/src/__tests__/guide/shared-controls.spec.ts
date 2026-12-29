import { type Page } from "@playwright/test";

import { PropKey } from "@workspace/sci-cream";

import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { RecipeID } from "@/__tests__/assets";
import { getSelectBox, getSelectControl, selectOption } from "@/__tests__/e2e/select";
import {
  clearFocusAndHover,
  closePanelSettings,
  getBalancingRowTargetInput,
  getKeyFilterCustomPopup,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
  openPanelSettings,
  setPropertiesPanelKeyFilter,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's shared controls page, `content/docs/guide/shared-controls.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/** The open settings behind a panel's gear; one is open at a time. */
const OPEN_SETTINGS = '[data-testid="panel-settings-panel"]';

/** A recipe in Recipe and two references, the editor back on Recipe, as on the calculator page. */
async function loadRecipes(page: Page, browserName: string) {
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
}

guideShot("header", async ({ page, browserName }) => {
  await loadRecipes(page, browserName);

  // Off by in grams, so the gear's dot shows a setting changed from its default
  await openPanelSettings(page, "#balancing-panel");
  await selectOption(page, getSelectControl(page, `${OPEN_SETTINGS} #delta-toggle-select`), "Abs");
  await closePanelSettings(page);

  // Targets from Ref A, then two slips: a negative target, an error, and a milk fat target above
  // the fats target, which holds it, a warning
  await page.getByTestId("balancing-fill-all-Ref A").click();
  await getBalancingRowTargetInput(page, PropKey.TotalSolids).fill("-5");
  await getBalancingRowTargetInput(page, PropKey.MilkFat).fill("17");
  await clearFocusAndHover(page);

  const panel = page.locator("#balancing-panel");
  await panel.getByTestId("issues-chip-toggle").click();
  const popup = page.getByTestId("issues-chip-popup");
  const issue = (severity: string) => popup.locator(`[data-severity="${severity}"]`).first();

  return {
    name: ["shared-controls", "header"],
    frame: panel.getByTestId("panel-header"),
    include: [popup],
    // The popup keeps 8px from the viewport's left edge, so no more padding than that fits
    padding: 8,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      { label: "B", target: panel.getByTestId("issues-chip-toggle"), placement: "top-right" },
      { label: "C", target: issue("Error"), placement: "right" },
      { label: "D", target: issue("Warning"), placement: "right" },
      {
        label: "E",
        target: panel.getByTestId("balancing-balance-button").locator("../.."),
        placement: "top-right",
      },
    ],
  };
});

guideShot("settings", async ({ page, browserName }) => {
  await loadRecipes(page, browserName);
  await openPanelSettings(page, "#properties-panel");
  await clearFocusAndHover(page);

  const settings = page.locator(OPEN_SETTINGS);
  return {
    name: ["shared-controls", "settings"],
    frame: page.locator("#properties-panel").getByTestId("panel-header"),
    include: [settings],
    padding: 8,
    callouts: [
      {
        label: "A",
        target: getSelectBox(page, `${OPEN_SETTINGS} #key-filter-select`),
        placement: "right",
      },
      {
        label: "B",
        target: getSelectBox(page, `${OPEN_SETTINGS} #qty-toggle-select`),
        placement: "right",
      },
      {
        label: "C",
        target: getSelectBox(page, `${OPEN_SETTINGS} #delta-toggle-select`),
        placement: "right",
      },
    ],
  };
});

guideShot("custom", async ({ page, browserName }) => {
  await loadRecipes(page, browserName);
  await setPropertiesPanelKeyFilter(page, KeyFilter.Custom);
  await openPanelSettings(page, "#properties-panel");
  await page.locator("#customize-keys-button").click();
  const checklist = getKeyFilterCustomPopup(page);
  await checklist.waitFor();
  await clearFocusAndHover(page);

  const row = (text: string) =>
    checklist.locator("li").filter({ hasText: new RegExp(`^\\s*${text}$`) });
  return {
    name: ["shared-controls", "custom"],
    frame: page.locator("#properties-panel").getByTestId("panel-header"),
    include: [page.locator(OPEN_SETTINGS), checklist],
    padding: 8,
    callouts: [
      { label: "A", target: page.locator("#customize-keys-button"), placement: "top-left" },
      { label: "B", target: row("All Properties"), placement: "right" },
      { label: "C", target: row("Milk Solids"), placement: "right" },
    ],
  };
});
