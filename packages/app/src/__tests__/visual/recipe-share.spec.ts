import { test, expect, type Page } from "@playwright/test";

import type { LightRecipe } from "@workspace/sci-cream";

import { RecipeID, getLightRecipe } from "@/__tests__/assets";
import {
  fillRecipeAndWaitForUpdate,
  getRecipeTab,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectRecipeByName,
} from "@/__tests__/e2e/util";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "@/__tests__/visual/assets";
import { setViewportHeightForAllAppContentScreenshot } from "@/__tests__/visual/util";
import { TEST_USER_B } from "@/__tests__/seed-assets";
import { encodeSharePayload, makeSharePayload } from "@/lib/recipe/share";
import { RecipeTab } from "@/lib/recipe/tab";

/** Encode the given recipe into a share link and open it, waiting for the viewer to render. */
async function goToShareLink(
  page: Page,
  name: string,
  rows: LightRecipe,
  options?: { embed?: boolean; evaporation?: number; comments?: string },
) {
  const encoded = await encodeSharePayload(
    makeSharePayload(name, rows, options?.evaporation, options?.comments),
  );
  await goToPageAndWaitFor(page, `${options?.embed ? "/share/embed" : "/share"}#${encoded}`);
  await expect(page.getByTestId("share-viewer")).toBeVisible();
}

test.describe("Visual Regression: Recipe Share Viewer", () => {
  test("share viewer - light", async ({ page }) => {
    await goToShareLink(page, "Shared Main", getLightRecipe(RecipeID.Main), { evaporation: 50 });
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    // Fit all content in the viewport: the FPD canvas only rasterizes while on-screen, so an
    // element screenshot of the taller-than-viewport viewer would capture it blank otherwise.
    await setViewportHeightForAllAppContentScreenshot(page);
    await expect.soft(page.getByTestId("share-viewer")).toHaveScreenshot("share-viewer-light.png");
  });

  test("share viewer - dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await goToShareLink(page, "Shared Main", getLightRecipe(RecipeID.Main), { evaporation: 50 });
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    await setViewportHeightForAllAppContentScreenshot(page);
    await expect.soft(page.getByTestId("share-viewer")).toHaveScreenshot("share-viewer-dark.png");
  });

  test("share viewer - with comments", async ({ page }) => {
    await goToShareLink(page, "Shared With Notes", getLightRecipe(RecipeID.Main), {
      comments:
        "Age the mix overnight at 4 °C, then churn cold. A pinch of salt lifts the flavour.",
    });
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    await setViewportHeightForAllAppContentScreenshot(page);
    await expect
      .soft(page.getByTestId("share-viewer"))
      .toHaveScreenshot("share-viewer-comments.png");
  });

  test("share viewer - unresolved ingredient state", async ({ page }) => {
    const rows: LightRecipe = [
      ["Whole Milk", 500],
      ["Not A Real Ingredient", 25],
    ];
    await goToShareLink(page, "Partly Unknown", rows);
    await expect(page.getByTestId("share-unresolved-warning")).toBeVisible();

    await expect
      .soft(page.getByTestId("share-viewer"))
      .toHaveScreenshot("share-viewer-unresolved.png");
  });

  test("share viewer - on a phone, with no comments", async ({ page }) => {
    await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
    await goToShareLink(page, "Shared Main", getLightRecipe(RecipeID.Main));
    await expect(getRecipeTab(page, RecipeTab.Comments)).toBeDisabled();

    await expect.soft(page.getByTestId("share-viewer")).toHaveScreenshot("share-viewer-phone.png");
  });

  test("share embed - compact layout", async ({ page }) => {
    // The iframe size suggested by the share dialog's copyable snippet
    await page.setViewportSize({ width: 600, height: 675 });
    await goToShareLink(page, "Embedded Main", getLightRecipe(RecipeID.Main), { embed: true });
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    await expect.soft(page.getByTestId("share-viewer")).toHaveScreenshot("share-embed.png");
  });

  test("share embed - built-in recipe", async ({ page }) => {
    // The iframe size suggested by the share dialog's copyable snippet
    await page.setViewportSize({ width: 600, height: 675 });
    await goToPageAndWaitFor(page, "/share/embed/recipes/underbelly/standard-base");
    await expect(page.getByTestId("share-viewer")).toBeVisible();
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    await expect
      .soft(page.getByTestId("share-viewer"))
      .toHaveScreenshot("share-embed-built-in.png");
  });

  test("built-in recipe page", async ({ page }) => {
    await goToPageAndWaitFor(page, "/recipes/underbelly/standard-base");
    await expect(page.getByTestId("overview-rows")).toBeVisible();

    await setViewportHeightForAllAppContentScreenshot(page);
    await expect.soft(page.getByTestId("share-viewer")).toHaveScreenshot("recipe-page.png");
  });
});

test.describe("Visual Regression: Recipe Author Page", () => {
  test("built-in recipe author page", async ({ page }) => {
    await goToPageAndWaitFor(page, "/recipes/underbelly");
    await expect(page.getByRole("heading", { name: "Recipes by Underbelly" })).toBeVisible();

    await setViewportHeightForAllAppContentScreenshot(page);
    await expect.soft(page.getByTestId("author-page")).toHaveScreenshot("recipe-author-page.png");
  });
});

test.describe("Visual Regression: Share Dialog", () => {
  test("share dialog - popup", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.Main);
    await page.getByTestId("share-recipe-button").click();

    const dialog = page.getByTestId("share-dialog");
    await expect(dialog).toBeVisible();
    // Wait for the async encode to populate the link before capturing.
    await expect(page.getByTestId("share-link")).toHaveValue(/\/share#.+/);

    // The link and embed fields carry the origin + payload, which vary by run; mask them so the
    // snapshot pins the dialog's chrome and layout rather than its (dynamic) URL contents.
    await expect
      .soft(dialog)
      .toHaveScreenshot("share-dialog.png", {
        mask: [page.getByTestId("share-link"), page.getByTestId("share-embed")],
      });
  });

  test("share dialog - with custom ingredients", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");
    // TEST_USER_B owns a "Fructose (User-Defined)" spec; the recipe uses it, so the dialog shows
    // the opt-in consent list for inlining that spec into the link.
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await fillRecipeAndWaitForUpdate(page, RecipeID.MainWithUserDefined);
    await page.getByTestId("share-recipe-button").click();

    const dialog = page.getByTestId("share-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("share-spec-consent")).toBeVisible();
    await expect(page.getByTestId("share-link")).toHaveValue(/\/share#.+/);

    await expect
      .soft(dialog)
      .toHaveScreenshot("share-dialog-custom-ingredients.png", {
        mask: [page.getByTestId("share-link"), page.getByTestId("share-embed")],
      });
  });

  test("share dialog - built-in recipe, by name", async ({ page }) => {
    await goToPageAndWaitFor(page, "/recipes");
    await selectRecipeByName(page, "Standard Base");
    await page.getByTestId("share-recipe-button").click();

    const dialog = page.getByTestId("share-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "By name" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("share-link")).toHaveValue(
      /\/recipes\/underbelly\/standard-base$/,
    );

    await expect
      .soft(dialog)
      .toHaveScreenshot("share-dialog-built-in.png", {
        mask: [page.getByTestId("share-link"), page.getByTestId("share-embed")],
      });
  });
});
