import { test, expect, type Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  navigateViaSidebar,
  showHeaderActionButtons,
  showSidebarItems,
  waitForHydration,
} from "@/__tests__/e2e/util";
import { getSelectControl, selectOption } from "@/__tests__/e2e/select";

/**
 * The API docs: rustdoc's pages, served from `/rustdoc-files/` and shown in the app's frame at the
 * same path under `/rustdoc/`. Each page's head script, the crate's `docs/site/in-header.html`,
 * moves a page opened outside the frame into it, sends links out of it, and sets its theme.
 */

const INDEX = "/rustdoc/sci_cream/index.html";
const RECIPE = "/rustdoc/sci_cream/recipe/struct.Recipe.html";
const COMPOSITION = "/rustdoc/sci_cream/composition/composition/struct.Composition.html";

/** A pattern matching the page's URL at `route`, a path and maybe a hash, on any origin. */
function at(route: string) {
  return new RegExp(`^[^/]+//[^/]+${route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
}

/** The frame the docs' page shows in. */
function docs(page: Page) {
  return page.frameLocator('iframe[title="API documentation"]');
}

/** The URL of the docs' page, the frame's. */
async function docsUrl(page: Page) {
  return docs(page)
    .locator("html")
    .evaluate(() => window.location.pathname + window.location.hash);
}

/** Load a docs route and wait out hydration, so the frame's page is followed. */
async function goToDocs(page: Page, url: string) {
  await goToPageAndWaitFor(page, url);
  await waitForHydration(page);
}

test.describe("API docs", () => {
  test("shows a page in the app shell, framed from its file", async ({ page }) => {
    await goToDocs(page, RECIPE);

    await expect(page.locator("#sidebar")).toBeAttached();
    await expect(docs(page).locator("h1")).toContainText("Recipe");
    await expect
      .poll(() => docsUrl(page))
      .toBe("/rustdoc-files/sci_cream/recipe/struct.Recipe.html");
    await expect(page).toHaveTitle(/^Recipe in sci_cream::recipe - Rust \| Sci-Cream$/);
  });

  test("lands a link to a section on it, though the server never sees hashes", async ({ page }) => {
    await goToDocs(page, `${RECIPE}#method.new`);

    await expect.poll(() => docsUrl(page)).toMatch(/#method\.new$/);
    await expect(docs(page).locator("#method\\.new")).toBeInViewport();
    await expect(page).toHaveURL(at(`${RECIPE}#method.new`));
  });

  test("has no page for a path rustdoc wrote none at", async ({ page }) => {
    const response = await page.goto("/rustdoc/sci_cream/no-such-page.html");

    expect(response?.status()).toBe(404);
  });

  test("shows the page a frame's link opens in the address bar and title", async ({ page }) => {
    await goToDocs(page, INDEX);

    await docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first().click();

    await expect(docs(page).locator("h1")).toContainText("Recipe");
    await expect(page).toHaveURL(at(RECIPE));
    await expect(page).toHaveTitle(/^Recipe in sci_cream::recipe - Rust \| Sci-Cream$/);
  });

  // The frame navigates itself before the app follows its page, and the app then sends it back
  test.fixme("follows a link clicked before the frame's page has loaded", async ({ page }) => {
    // An image that never arrives holds the page's `load`, as a slow one would
    const held = "/held-load.png";
    await page.route(`**${held}`, () => {});
    await page.route("**/rustdoc-files/sci_cream/index.html", async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace("</body>", `<img src="${held}" alt=""></body>`);
      await route.fulfill({ response, body });
    });
    await page.goto(INDEX, { waitUntil: "commit" });
    await waitForHydration(page);
    const link = docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first();
    await expect(link).toBeVisible();
    const loaded = docs(page)
      .locator("html")
      .evaluate(() => document.readyState === "complete");
    expect(await loaded).toBe(false);

    await link.click();

    await expect(page).toHaveURL(at(RECIPE));
    await expect(docs(page).locator("h1")).toContainText("Recipe");
  });

  test("shows a section the frame moves to in the address bar", async ({ page }) => {
    await goToDocs(page, RECIPE);
    await docs(page)
      .locator("html")
      .evaluate(() => (window.location.hash = "#method.new"));

    await expect(page).toHaveURL(at(`${RECIPE}#method.new`));
  });

  test("steps the frame back on Back, and the address bar with it", async ({ page }) => {
    await goToDocs(page, INDEX);
    await docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first().click();
    await expect(page).toHaveURL(at(RECIPE));

    // The link's history entry is the window's, so Back moves the address bar, and the frame too
    await page.evaluate(() => window.history.back());

    await expect(docs(page).locator("h1")).toContainText("sci_cream");
    await expect(page).toHaveURL(at(INDEX));
  });

  test("returns on Back to the section a link in the frame went to", async ({ page }) => {
    await goToDocs(page, RECIPE);
    await docs(page).locator('#main-content a.fn[href="#method.new"]').click();
    await expect(page).toHaveURL(at(`${RECIPE}#method.new`));
    await docs(page).locator('#main-content a[href="index.html"]').first().click();
    await expect(page).toHaveURL(at("/rustdoc/sci_cream/recipe/index.html"));

    await page.evaluate(() => window.history.back());

    await expect(page).toHaveURL(at(`${RECIPE}#method.new`));
    await expect(docs(page).locator("#method\\.new")).toBeInViewport();
  });

  test("returns on Back to the page the frame had moved to", async ({ page }) => {
    await goToDocs(page, INDEX);
    await docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first().click();
    await expect(page).toHaveURL(at(RECIPE));
    await showSidebarItems(page);
    await navigateViaSidebar(page, "/calculator");

    await page.goBack();

    await expect(page).toHaveURL(at(RECIPE));
    await expect(docs(page).locator("h1")).toContainText("Recipe");
  });

  test("steps the frame back on Back after the app's other routes", async ({ page }) => {
    await goToDocs(page, INDEX);
    await docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first().click();
    await expect(page).toHaveURL(at(RECIPE));
    await showSidebarItems(page);
    await navigateViaSidebar(page, "/calculator");
    await page.goBack();
    await expect(page).toHaveURL(at(RECIPE));

    // The link's entry is the window's, so it outlives the frame the route removed
    await page.evaluate(() => window.history.back());

    await expect(docs(page).locator("h1")).toContainText("sci_cream");
    await expect(page).toHaveURL(at(INDEX));
  });

  test("moves the frame to a page the app goes to, once the frame has moved", async ({ page }) => {
    await goToDocs(page, INDEX);
    await docs(page).locator('#main-content a[href="recipe/struct.Recipe.html"]').first().click();
    await expect(page).toHaveURL(at(RECIPE));
    await showSidebarItems(page);

    await navigateViaSidebar(page, INDEX);

    await expect(docs(page).locator("h1")).toContainText("sci_cream");
    await expect(page).toHaveTitle(/^sci_cream - Rust \| Sci-Cream$/);
  });

  test("moves a page opened outside the frame into it", async ({ page }) => {
    await page.goto("/rustdoc-files/sci_cream/recipe/struct.Recipe.html#method.new");

    await expect(page).toHaveURL(at(`${RECIPE}#method.new`));
    await expect(docs(page).locator("h1")).toContainText("Recipe");
  });

  test("opens a link to another site in a new tab, leaving the frame be", async ({ page }) => {
    // The standard library's docs, which every signature links to; served empty, as only the
    // tab's address matters
    const empty = { body: "" };
    await page.context().route("https://doc.rust-lang.org/**", (route) => route.fulfill(empty));
    await goToDocs(page, RECIPE);

    const popup = page.waitForEvent("popup");
    await docs(page).locator('#main-content a[href^="https://doc.rust-lang.org/"]').first().click();

    await expect(await popup).toHaveURL(/^https:\/\/doc\.rust-lang\.org\//);
    await expect(page).toHaveURL(at(RECIPE));
    await expect(docs(page).locator("h1")).toContainText("Recipe");
  });

  test("opens a link to a section of the docs in the Reference, in the same app", async ({
    page,
  }) => {
    await goToDocs(page, COMPOSITION);
    // A mark on the window, which loading the app anew would clear
    await page.evaluate(() => Object.assign(window, { appStayed: true }));

    // Rustdoc's link to its `docs` page, `crate::docs#pod`, now the Reference chapter's
    const link = docs(page).locator('#main-content a[href="/docs/reference/sweeteners#pod"]');
    await link.first().click();

    await expect(page).toHaveURL(at("/docs/reference/sweeteners#pod"));
    await expect(page.locator("#pod")).toBeInViewport();
    expect(await page.evaluate(() => "appStayed" in window)).toBe(true);

    await page.goBack();

    await expect(page).toHaveURL(at(COMPOSITION));
    await expect(docs(page).locator("h1")).toContainText("Composition");
  });

  test("follows the app's theme", async ({ page }) => {
    await goToDocs(page, RECIPE);
    await showHeaderActionButtons(page);
    const theme = getSelectControl(page, "#theme-select");

    await selectOption(page, theme, "Dark");
    await expect(docs(page).locator("html")).toHaveAttribute("data-theme", "dark");

    await selectOption(page, theme, "Light");
    await expect(docs(page).locator("html")).toHaveAttribute("data-theme", "light");

    // A page loaded afterwards starts in it
    await page.reload();
    await expect(docs(page).locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("opens from the sidebar's API item, in place", async ({ page }) => {
    await goToDocs(page, "/docs");
    await showSidebarItems(page);

    await navigateViaSidebar(page, INDEX);

    await expect(docs(page).locator("h1")).toContainText("sci_cream");
    await expect(page.locator(`#sidebar a[href="${INDEX}"]`)).toHaveClass(/sidebar-item-active/);
  });
});
