import { expect, type Page } from "@playwright/test";

import { IceCreamBase, IceCreamTier, PropKey, Style } from "@workspace/sci-cream";

import { RecipeID } from "@/__tests__/assets";
import {
  clearFocusAndHover,
  getRecipeEditorSlotButton,
  goToPageAndPasteRecipes,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import type { ProfileSetting } from "@/lib/sci-cream/profile";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/** Shots for the guide's Overview page, `content/docs/guide/overview.md`. */

/** The calculator's default layout at this width, as on the calculator page's whole shot. */
const VIEWPORT = { width: 1280, height: 2000 };

/**
 * The profile the page grades the recipe against: Premium ice cream, its base and flavors read
 * from the recipe. The chocolate recipe is richer than Premium allows, so its tiles take every
 * status.
 */
const PREMIUM: ProfileSetting = {
  style: Style.IceCream,
  tier: IceCreamTier.Premium,
  base: "auto",
  flavors: "auto",
};

/** Set the calculator's profile to `setting` before the page loads. */
async function presetProfile(page: Page, setting: ProfileSetting) {
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    STORAGE_KEYS.calculatorProfile,
    JSON.stringify(setting),
  ] as const);
}

/** Show the Overview's tiles for `propKeys` alone, under Custom, before the page loads. */
async function presetOverviewProperties(page: Page, propKeys: PropKey[]) {
  const root = STORAGE_KEYS.propertiesOverviewPanelView;
  await page.addInitScript(
    ([filterKey, filter, selectedKey, selected]) => {
      localStorage.setItem(filterKey, filter);
      localStorage.setItem(selectedKey, selected);
    },
    [
      `${root}:filter`,
      JSON.stringify(KeyFilter.Custom),
      `${root}:selected`,
      JSON.stringify(propKeys.map(String)),
    ] as const,
  );
}

/** The recipes of the calculator page's shots, graded against `setting`; returns the panel. */
async function loadRecipes(page: Page, browserName: string, setting: ProfileSetting) {
  await presetProfile(page, setting);
  await page.setViewportSize(VIEWPORT);
  await goToPageAndPasteRecipes(page, browserName, [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
  await getRecipeEditorSlotButton(page, "Recipe").click();
  return page.locator("#properties-overview-panel");
}

guideShot("panel", async ({ page, browserName }) => {
  const panel = await loadRecipes(page, browserName, PREMIUM);
  // Folded to its summary, the profile leaves more of the panel to the tiles
  await panel.getByTestId("panel-fold-toggle").click();
  await expect(panel.getByTestId("panel-fold")).toHaveAttribute("data-open", "false");
  await clearFocusAndHover(page);

  return {
    name: ["overview", "panel"],
    frame: panel,
    callouts: [
      { label: "A", target: panel.getByTestId("panel-settings-button") },
      { label: "B", target: panel.getByTestId("panel-fold-toggle") },
      { label: "C", target: panel.getByTestId("overview-hardness") },
      // The counts' and the tiles' padding is all above them, so their boxes are pulled in to them
      {
        label: "D",
        target: panel.getByTestId("overview-counts"),
        placement: "left",
        outset: { top: -5, bottom: 3 },
      },
      {
        label: "E",
        target: panel.getByTestId("overview-rows"),
        placement: "left",
        outset: { top: -6 },
      },
      { label: "F", target: panel.getByTestId("overview-legend"), placement: "left" },
    ],
  };
});

guideShot("profile", async ({ page, browserName }) => {
  // A base chosen against the one detected, which the panel marks
  const panel = await loadRecipes(page, browserName, { ...PREMIUM, base: IceCreamBase.Custard });
  await expect(panel.getByTestId("profile-base-detected")).toHaveText("Detected: Normal");
  await clearFocusAndHover(page);

  return {
    name: ["overview", "profile"],
    frame: panel.getByTestId("panel-header"),
    callouts: [
      { label: "A", target: panel.getByLabel("Style"), placement: "right" },
      { label: "B", target: panel.getByLabel("Tier"), placement: "right" },
      // The base, with the one detected beside it
      { label: "C", target: panel.getByLabel("Base").locator(".."), placement: "right" },
      // Its box kept off the Flavors label, close on its left
      {
        label: "D",
        target: panel.getByTestId("profile-flavor-Chocolate"),
        placement: "bottom-right",
        outset: { left: 0 },
      },
      { label: "E", target: panel.getByTestId("profile-flavors-auto"), placement: "top-right" },
    ],
  };
});

guideShot("tiles", async ({ page, browserName }) => {
  // Four tiles, one at each status
  await presetOverviewProperties(page, [
    PropKey.TotalFats,
    PropKey.TotalSolids,
    PropKey.StabilizersPerWater,
    PropKey.Lactose,
  ]);
  const panel = await loadRecipes(page, browserName, PREMIUM);
  await clearFocusAndHover(page);
  const tile = (propKey: PropKey) => panel.getByTestId(`overview-row-${propKey}`);

  return {
    name: ["overview", "tiles"],
    frame: tile(PropKey.TotalSolids),
    include: [tile(PropKey.TotalFats), tile(PropKey.Lactose), tile(PropKey.StabilizersPerWater)],
    // Each badge on the tiles' outer corners, clear of its neighbors
    callouts: [
      { label: "A", target: tile(PropKey.TotalSolids) },
      { label: "B", target: tile(PropKey.TotalFats), placement: "top-right" },
      { label: "C", target: tile(PropKey.Lactose), placement: "bottom-left" },
      { label: "D", target: tile(PropKey.StabilizersPerWater), placement: "bottom-right" },
    ],
  };
});
