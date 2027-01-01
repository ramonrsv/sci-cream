import { expect, test, type Page } from "@playwright/test";

import {
  clearFocusAndHover,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  selectRecipeByName,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { guideShot } from "@/__tests__/guide/shot";
import { TEST_USER_B, TEST_USER_B_RECIPES } from "@/__tests__/seed-assets";
import { encodeSharePayload, makeSharePayload } from "@/lib/recipe/share";
import { SITE_URL } from "@/lib/site";

/** Shots for the guide's Sharing page, `content/docs/guide/sharing.md`. */

/** Tall enough for each share dialog, which opens below its button, to fit in the viewport */
const DIALOG_VIEWPORT = { width: 1280, height: 900 };

/** A height that fits the whole shared recipe, its comments included, with little spare */
const VIEWER_VIEWPORT = { width: 1280, height: 1100 };

/** The built-in recipe whose links by name the first shot shows, found by its author's name. */
const BUILT_IN_QUERY = "underbelly";
const BUILT_IN_RECIPE = "Standard Base";

/** TEST_USER_B's seeded recipe, with two rated versions and comments. */
const SAVED_RECIPE = "Chocolate Ice Cream";

/**
 * Serve the app at the production origin, so the links the share dialogs build read as they would
 * for a reader, not with the test server's address. Each request to {@link SITE_URL} is fetched
 * from the test server, and the test server's cookies are copied over to the production origin.
 */
async function serveAsSite(page: Page) {
  const baseURL = test.info().project.use.baseURL!;
  await page.route(`${SITE_URL}/**`, async (route) => {
    const request = route.request();
    const url = request.url().replace(SITE_URL, baseURL);
    // Server actions refuse a request whose origin isn't the server's own
    const headers = { ...request.headers(), origin: baseURL };
    await route.fulfill({ response: await route.fetch({ url, headers }) });
  });
  const cookies = await page.context().cookies(baseURL);
  await page
    .context()
    .addCookies(cookies.map(({ name, value }) => ({ name, value, url: SITE_URL })));
}

/** Open the share dialog of the recipe shown in the recipes page's detail; returns it. */
async function openShareDialog(page: Page) {
  const detail = page.getByTestId("search-detail-panel");
  await detail.getByTestId("share-recipe-button").click();
  const dialog = page.getByTestId("share-dialog");
  await expect(dialog.getByTestId("share-link")).toHaveValue(new RegExp(`^${SITE_URL}/`));
  await clearFocusAndHover(page);
  return dialog;
}

guideShot("built-in", async ({ page }) => {
  await page.setViewportSize(DIALOG_VIEWPORT);
  await serveAsSite(page);
  await goToPageAndWaitFor(page, `${SITE_URL}/recipes`);
  await waitForHydration(page);
  await page.getByRole("searchbox").fill(BUILT_IN_QUERY);
  await selectRecipeByName(page, BUILT_IN_RECIPE);
  const dialog = await openShareDialog(page);

  return {
    name: ["sharing", "built-in"],
    frame: dialog,
    callouts: [
      { label: "A", target: dialog.getByRole("group", { name: "Link source" }) },
      { label: "B", target: dialog.getByTestId("share-link").locator("..") },
      { label: "C", target: dialog.getByTestId("share-embed").locator("..") },
    ],
  };
});

guideShot("saved", async ({ page }) => {
  await page.setViewportSize(DIALOG_VIEWPORT);
  await goToPageAndWaitFor(page, "/calculator");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);
  await serveAsSite(page);

  await goToPageAndWaitFor(page, `${SITE_URL}/recipes`);
  await waitForHydration(page);
  // The built-ins have their own "Chocolate Ice Cream"; the Saved filter picks the seeded one
  await page.getByRole("radio", { name: "Saved", exact: true }).click();
  await selectRecipeByName(page, SAVED_RECIPE);
  const dialog = await openShareDialog(page);

  return {
    name: ["sharing", "saved"],
    frame: dialog,
    callouts: [
      {
        label: "A",
        target: dialog.getByTestId("share-include-comments").locator(".."),
        placement: "left",
      },
      {
        label: "B",
        target: dialog.getByTestId("share-include-version").locator(".."),
        placement: "left",
      },
      { label: "C", target: dialog.getByTestId("share-link").locator("..") },
      { label: "D", target: dialog.getByTestId("share-embed").locator("..") },
    ],
  };
});

guideShot("viewer", async ({ page }) => {
  await page.setViewportSize(VIEWER_VIEWPORT);
  // The saved recipe's latest version, shared with its comments and version label
  const recipe = TEST_USER_B_RECIPES.find(({ name }) => name === SAVED_RECIPE)!;
  const version = recipe.versions.at(-1)!;
  const payload = makeSharePayload(
    recipe.name,
    version.recipe,
    version.evaporation,
    version.comments,
    undefined,
    String(recipe.versions.length),
  );
  await goToPageAndWaitFor(page, `/share#${await encodeSharePayload(payload)}`);
  const viewer = page.getByTestId("share-viewer");
  await expect(viewer.getByText("bumped sucrose by 5g")).toBeVisible();
  await clearFocusAndHover(page);

  return {
    name: ["sharing", "viewer"],
    frame: viewer,
    callouts: [
      // The recipe's tags: that it came from a link, and its version
      {
        label: "A",
        target: viewer.getByText("shared recipe", { exact: true }).locator(".."),
        placement: "left",
      },
      { label: "B", target: viewer.getByTestId("load-action"), placement: "top-right" },
      { label: "C", target: viewer.getByRole("table"), placement: "bottom-left" },
      { label: "D", target: viewer.getByTestId("recipe-properties-frame"), placement: "top-right" },
      { label: "E", target: viewer.getByText("bumped sucrose by 5g"), placement: "bottom-left" },
    ],
  };
});
