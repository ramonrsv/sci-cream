import { test, expect, Page, Request } from "@playwright/test";

import { RecipeID, getLightRecipe } from "@/__tests__/assets";

import {
  getExpectedRecipeUpdateValues,
  getRecipeUpdateCheckElements,
  pasteRecipeIntoEditor,
  expectRecipePasteCompleted,
  loginAsTestUserWithCredentials,
  goToPageAndWaitFor,
  navigateViaSidebar,
  showSidebarItems,
  LoadState,
  fillRecipeAndWaitForUpdate,
  doRoundTrip,
  waitForRecipeEditorHydrationReady,
  markWindow,
  appStayed,
  getAddIngredientButton,
  getIngredientPickerInput,
  getServerActionName,
  isServerAction,
} from "@/__tests__/e2e/util";

import { SEARCH_PICKER_OPTION_HEIGHT_PX } from "@/lib/styles/sizes";
import { sleep_ms } from "@/lib/util";

import { TEST_USER_B } from "@/__tests__/seed-assets";

test.describe("Session Resources", () => {
  // These tests are wall-clock-time sensitive, so we run them serially to avoid flaky failures from
  // parallel test contention; mostly a concern when running locally, as CI runs serially already.
  test.describe.configure({ mode: "serial", timeout: 30000 });

  test("Add ingredient lists the valid ingredients", async ({ page }) => {
    await goToPageAndWaitFor(page, "/calculator");

    await getAddIngredientButton(page).click();
    await expect(getIngredientPickerInput(page)).toBeFocused();
    // The list is virtual, rendering only the options in view, so count them by its scroll height.
    const list = page.getByTestId("ingredient-picker-options");
    const listHeight = await list.evaluate((el) => el.scrollHeight);
    const optionCount = Math.round(listHeight / SEARCH_PICKER_OPTION_HEIGHT_PX);
    expect(optionCount).toBeGreaterThanOrEqual(88);
  });

  /**
   * Simulates slow fetch API responses, used to validate that UI updates are resilient to slow
   * loading of user-defined ingredient specs, and unaffected if not using user-defined ingredients.
   */
  const simulateSlowFetchApiResponse = async (page: Page, delayMs: number) => {
    await page.route("**/*", async (route) => {
      if (isServerAction(route.request())) {
        await sleep_ms(delayMs);
      }

      await route.continue();
    });
  };

  test("recipe without user-defined ingredients should be unaffected by slow fetches", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    // Use a long stall (8000ms) so the threshold below has room to absorb UI driving and parallel
    // worker contention without getting close to a real stall: this path makes no server action, so
    // the delay never fires here — it only sets how slow a *regressed* (stalling) run would be.
    await simulateSlowFetchApiResponse(page, 8000);

    // Count server-action POSTs; this path uses no user-defined ingredients, so it must issue none
    let serverActionCount = 0;
    page.on("request", (req) => {
      if (isServerAction(req)) serverActionCount++;
    });

    const gotoStart = Date.now();
    await goToPageAndWaitFor(page, "/calculator", LoadState.DomContentLoaded);

    for (const recipeId of [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]) {
      await pasteRecipeIntoEditor(page, browserName, recipeId);
    }

    for (const recipeId of [RecipeID.Main, RecipeID.RefA, RecipeID.RefB]) {
      await expectRecipePasteCompleted(page, recipeId);
    }
    const updateTime = Date.now() - gotoStart;

    // A healthy no-stall run (UI driving + worker contention) is ~2-4.5s; a single stalled fetch
    // would add 8000ms (~10s+). 6000ms sits comfortably between the two, so it still proves no
    // server-action stall reached the no-user-defined path while tolerating contention swings.
    expect(updateTime).toBeLessThan(6000);

    // No user-data fetch should have fired on this path; let any (regressed) one register first.
    await page.waitForLoadState("networkidle");
    expect(serverActionCount).toBe(0);
  });

  // Simulates slow fetch API calls to ensure that recipe paste remains responsive and that the UI
  // updates correctly once the data is available. Should fail if the `useEffect` in `RecipeEditor`
  // to "Prevent stale ingredient rows if pasted quickly whilst... still loading..." is removed.
  test("recipe with user-defined ingredients should be resilient to slow fetches", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Clipboard API not supported in WebKit/Safari");

    // Use a long stall (8000ms, greater than the threshold in the test with no user-defined
    // ingredients) to ensure tha the test can only succeed once the data from an fetch API request
    // for user-defined ingredients has returned, and not just by a slow but non-stalling run.
    await simulateSlowFetchApiResponse(page, 8000);

    await goToPageAndWaitFor(page, "/calculator");
    await loginAsTestUserWithCredentials(page, TEST_USER_B);

    // Anchor timing to the stalled POST's issuance (stall start), not the reload, to exclude
    // page-load jitter. Arm after login so it matches the reload's POST, not the login's.
    const userDataPostTime = page.waitForRequest(isServerAction).then(() => Date.now());
    await goToPageAndWaitFor(page, "/calculator", LoadState.DomContentLoaded);
    const stallStart = await userDataPostTime;

    for (const recipeId of [
      RecipeID.MainWithUserDefined,
      RecipeID.RefAWithUserDefined,
      RecipeID.RefBWithUserDefined,
    ]) {
      await pasteRecipeIntoEditor(page, browserName, recipeId);

      const expected = getExpectedRecipeUpdateValues(getLightRecipe(recipeId));
      const elements = await getRecipeUpdateCheckElements(page, recipeId);
      await expect(elements.ingName).toHaveText(expected.ingName);
      await expect(elements.ingQtyInput).toHaveValue(expected.ingQty);
      await expect(elements.propServingTemp).toBeAttached();
      await expect(elements.propServingTemp).not.toHaveText(expected.servingTemp);
    }
    const pasteTime = Date.now() - stallStart;

    for (const recipeId of [
      RecipeID.MainWithUserDefined,
      RecipeID.RefAWithUserDefined,
      RecipeID.RefBWithUserDefined,
    ]) {
      await expectRecipePasteCompleted(page, recipeId, undefined, 12000);
    }
    const updateTime = Date.now() - stallStart;

    // The paste action itself should remain responsive, as it doesn't depend on the fetched data
    expect(pasteTime).toBeLessThan(6000);

    // The update must only pass after the fetch API returns, as the correct calculation values
    // depend on the user-defined ingredient data that only becomes available after the response.
    expect(updateTime).toBeGreaterThan(8000);
  });

  test("client-side navigation between routes issues no further user-data fetches", async ({
    page,
  }) => {
    // The server actions' requests, named only where asserted on, so an unknown one fails there
    const actions: Request[] = [];
    const actionNames = () => actions.map(getServerActionName);
    page.on("request", (req) => {
      if (isServerAction(req)) actions.push(req);
    });

    // While setting up, drop those of the page each full page load replaces
    const dropOnPageLoad = (req: Request) => {
      if (req.isNavigationRequest()) actions.length = 0;
    };
    page.on("request", dropOnPageLoad);

    await goToPageAndWaitFor(page, "/calculator");
    await loginAsTestUserWithCredentials(page, TEST_USER_B);
    await goToPageAndWaitFor(page, "/calculator");

    // The provider's fetches, once per session, then the notifications bell's. Await them
    // explicitly; networkidle can settle before hydration fires them under worker contention.
    await expect
      .poll(actionNames)
      .toEqual([
        "fetchAllUserIngredientSpecs",
        "fetchAllUserSavedRecipes",
        "fetchAllUserBatches",
        "fetchUnreadNotificationCount",
      ]);

    // Setup is done: record only what navigation and interaction send from here
    page.off("request", dropOnPageLoad);
    actions.length = 0;

    // Make the sidebar nav items reachable (desktop rail; mobile pins the rail).
    await showSidebarItems(page);

    /** Select the first search entry, opening its detail panel (which reads the shared bridge). */
    const selectFirstEntry = async () => {
      await page.locator(".search-list-item").first().click();
      await expect(page.locator(".search-detail-panel")).toBeVisible();
    };

    // Navigate and interact with calc -> recipes -> ingredients -> calc; none should fetch.
    await navigateViaSidebar(page, "/recipes");
    await selectFirstEntry();

    await navigateViaSidebar(page, "/ingredients");
    await selectFirstEntry();

    await navigateViaSidebar(page, "/calculator");
    await fillRecipeAndWaitForUpdate(page, RecipeID.RefAWithUserDefined);

    // Let any (regressed) navigation- or interaction-triggered fetch fire before asserting.
    // Only the notifications bell may: it checks again on navigation.
    await page.waitForLoadState("networkidle");
    expect(actionNames().filter((name) => name !== "fetchUnreadNotificationCount")).toEqual([]);
  });

  test("a round trip through the routes, docs and API docs included, keeps the providers mounted", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await goToPageAndWaitFor(page, "/calculator");
    await loginAsTestUserWithCredentials(page, TEST_USER_B);

    // One of the fetches the provider makes as it mounts with a session, which a remount would
    // make again; other actions, such as a docs page's comments, are left uncounted.
    const isProviderFetch = (req: Request) =>
      isServerAction(req) && getServerActionName(req) === "fetchAllUserIngredientSpecs";
    const providerFetch = page.waitForRequest(isProviderFetch);
    await goToPageAndWaitFor(page, "/calculator");
    await providerFetch;

    let repeatedFetches = 0;
    page.on("request", (req) => {
      if (isProviderFetch(req)) repeatedFetches++;
    });
    await markWindow(page);

    await showSidebarItems(page);
    await doRoundTrip(page);

    // Back on the calculator, its effects settled: a remount there would have fetched by now
    await waitForRecipeEditorHydrationReady(page);
    expect(repeatedFetches).toBe(0);
    expect(await appStayed(page)).toBe(true);
  });
});
