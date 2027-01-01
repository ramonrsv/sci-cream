import { expect, type Page } from "@playwright/test";

import { PropKey } from "@workspace/sci-cream";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
  presetBalancingView,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";

/** Shots for the guide's Balancing page, `content/docs/guide/balancing.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/** The row of the recipe's vanilla extract, which the page locks, as no property measures it. */
const VANILLA_EXTRACT_IDX = 9;

/** The recipe's own Cocoa SNF, which the page sets as its target, as Ref A has none to fill. */
const COCOA_SNF_TARGET = "3.39";

/** A recipe in Recipe and two references, the editor back on Recipe, as on the calculator page. */
async function loadRecipes(page: Page, browserName: string) {
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
}

/** The recipe with its targets filled from Ref A, as the page's first shot shows it. */
async function loadAndFillFromRefA(page: Page, browserName: string) {
  await loadRecipes(page, browserName);
  const panel = page.locator("#balancing-panel");
  await panel.getByTestId("balancing-fill-all-Ref A").click();
  await expect(panel.getByTestId("balancing-summary")).toBeVisible();
  return panel;
}

/** A row's priority button, which steps through Low, Normal, High and Critical on each press. */
function getPriority(page: Page, propKey: PropKey) {
  return page.locator("#balancing-panel").getByTestId(`balancing-row-${propKey}-priority`);
}

/** Lock the recipe's vanilla extract, so balancing keeps its grams. */
async function lockVanillaExtract(page: Page) {
  const lock = page
    .locator("#recipe-editor-panel")
    .getByTestId(`recipe-row-${String(VANILLA_EXTRACT_IDX)}-lock-toggle`);
  await lock.click();
  await expect(lock).toHaveAttribute("aria-pressed", "true");
}

guideShot("panel", async ({ page, browserName }) => {
  const panel = await loadAndFillFromRefA(page, browserName);
  await clearFocusAndHover(page);

  return {
    name: ["balancing", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      // The group's Fill label, apart from C's box at the group's other end
      {
        label: "B",
        target: panel.getByRole("group", { name: "Fill targets from" }).locator("> span").first(),
      },
      { label: "C", target: panel.getByTestId("balancing-clear-targets") },
      // Balance and its Auto half, as one
      {
        label: "D",
        target: panel.getByTestId("balancing-balance-button").locator(".."),
        placement: "top-right",
      },
      { label: "E", target: panel.getByTestId("balancing-summary"), placement: "left" },
      { label: "F", target: panel.getByTestId("balancing-legend"), placement: "left" },
    ],
  };
});

guideShot("row", async ({ page, browserName }) => {
  const panel = await loadAndFillFromRefA(page, browserName);
  // MSNF up to High, so its row shows a priority other than the default
  const priority = getPriority(page, PropKey.MSNF);
  await priority.click();
  await expect(priority).toHaveAttribute("title", /High/);
  await clearFocusAndHover(page);

  // The columns' callouts alternate between the two rows, since a badge in the narrow space between
  // two cells of one row would sit on its neighbour's box: Milk Fat's badges go above it, over the
  // column headings, and MSNF's below it
  const milkFat = `balancing-row-${PropKey.MilkFat}`;
  const msnf = `balancing-row-${PropKey.MSNF}`;
  const header = panel.getByTestId("balancing-rows").locator("> div").first();
  return {
    name: ["balancing", "row"],
    frame: panel.getByTestId(milkFat),
    include: [header, panel.getByTestId(msnf)],
    callouts: [
      { label: "A", target: priority, placement: "bottom-left" },
      { label: "B", target: panel.getByTestId(`${milkFat}-value`), placement: "top-left" },
      { label: "C", target: panel.getByTestId(`${msnf}-target`), placement: "bottom-left" },
      { label: "D", target: panel.getByTestId(`${milkFat}-bar`), placement: "top-left" },
      { label: "E", target: panel.getByTestId(`${msnf}-target-delta`), placement: "bottom-left" },
      { label: "F", target: panel.getByTestId(`${milkFat}-fill-Ref A`), placement: "top-left" },
    ],
  };
});

guideShot("balanced", async ({ page, browserName }) => {
  const panel = await loadAndFillFromRefA(page, browserName);
  await panel.getByTestId("balancing-balance-button").click();
  await expect(panel.getByTestId("balancing-banner")).toBeVisible();
  await clearFocusAndHover(page);

  return {
    name: ["balancing", "balanced"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("balancing-banner"), placement: "left" },
      {
        label: "B",
        target: panel.getByTestId(`balancing-row-${PropKey.CocoaButter}-value`),
        placement: "top-right",
      },
      {
        label: "C",
        target: panel.getByTestId(`balancing-row-${PropKey.CocoaSNF}-value`),
        placement: "bottom-right",
      },
    ],
  };
});

guideShot("locked", async ({ page, browserName }) => {
  const panel = await loadAndFillFromRefA(page, browserName);
  await panel.getByTestId(`balancing-row-${PropKey.CocoaSNF}-target`).fill(COCOA_SNF_TARGET);
  await lockVanillaExtract(page);

  // Auto on balances at once, then again at each step of Solids' priority, from Normal to Low
  const auto = panel.getByTestId("balancing-auto-balance-toggle");
  await auto.click();
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  const priority = getPriority(page, PropKey.TotalSolids);
  for (let i = 0; i < 3; i++) await priority.click();
  await expect(priority).toHaveAttribute("title", /Low/);
  await expect(panel.getByTestId("balancing-summary")).toContainText("10 of 11");
  await clearFocusAndHover(page);

  const solids = `balancing-row-${PropKey.TotalSolids}`;
  return {
    name: ["balancing", "locked"],
    frame: panel,
    callouts: [
      { label: "A", target: auto, placement: "top-right" },
      { label: "B", target: panel.getByTestId("balancing-summary"), placement: "left" },
      { label: "C", target: priority, placement: "left" },
      { label: "D", target: panel.getByTestId(`${solids}-target-delta`), placement: "top-left" },
    ],
  };
});

guideShot("no-contributor", async ({ page, browserName }) => {
  // Custom properties, among them Sucrose, which Ref A has and the recipe has no ingredient for
  await presetBalancingView(page, [
    PropKey.MilkFat,
    PropKey.MSNF,
    PropKey.TotalSolids,
    PropKey.TotalFats,
    PropKey.TotalSugars,
    PropKey.Sucrose,
    PropKey.POD,
    PropKey.ServingTemp,
  ]);
  const panel = await loadAndFillFromRefA(page, browserName);
  await panel.getByTestId("issues-chip-toggle").click();
  const popup = page.getByTestId("issues-chip-popup");
  await expect(popup).toContainText("Sucrose");

  return {
    name: ["balancing", "no-contributor"],
    frame: panel,
    include: [popup],
    // The popup keeps 8px from the viewport's left edge, so no more padding than that fits
    padding: 8,
    callouts: [
      { label: "A", target: panel.getByTestId("issues-chip-toggle"), placement: "top-right" },
      {
        label: "B",
        target: popup.locator('[data-severity="Warning"]').first(),
        placement: "right",
      },
      {
        label: "C",
        target: panel.getByTestId(`balancing-row-${PropKey.Sucrose}-issue`),
        placement: "right",
      },
    ],
  };
});
