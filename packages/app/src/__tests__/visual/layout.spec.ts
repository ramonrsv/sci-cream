import { test, expect, Locator, Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  pasteRecipeAndWaitForUpdate,
  selectIngredientByName,
  selectRecipeByName,
} from "@/__tests__/e2e/util";

import { RecipeID } from "@/__tests__/assets";
import { VIEWPORTS, type ViewportAsset } from "@/__tests__/visual/assets";
import {
  appContent,
  captureFullContent,
  commentMetaMask,
  getOverflow,
  releaseListMask,
  setViewportHeightForAllAppContentScreenshot,
  waitForCommentThread,
} from "@/__tests__/visual/util";

/** Waits a short period to let the grid layout settle (width measurement, breakpoint changes). */
function waitForLayoutStability() {
  return new Promise((resolve) => setTimeout(resolve, 300));
}

/** How a page's layout screenshots are taken. */
interface LayoutOptions {
  /** How the full-content screenshot is captured; see `takeViewportAndFullContentScreenshots`. */
  fullContent?: "resize" | "stitch";
  /** Regions to mask besides comment metadata, such as content that changes with each release. */
  mask?: (page: Page) => Locator[];
}

/**
 * Takes screenshots of the viewport and the full content of a page.
 *
 * The `fullContent` strategy controls how the full-content screenshot is captured:
 * - `"resize"` (default): grow the viewport to fit all content, then screenshot. Cheaper, but
 *   distorts layouts that adapt to viewport height.
 * - `"stitch"`: scroll the page's scroller in viewport-sized steps and stitch the frames together.
 *   Faithful to what a user sees while scrolling at the natural viewport size; required for pages
 *   with viewport-adaptive components. The scroller is `#app-content`, or on a phone the open
 *   entry's panel, which scrolls inside the page there (`ListDetailShell`). An entry's tabs, which
 *   stay at the panel's top, show once.
 */
async function takeViewportAndFullContentScreenshots(
  page: Page,
  viewport: { width: number; height: number },
  screenshot: string,
  pageSetup: (page: Page) => Promise<void>,
  options?: LayoutOptions,
) {
  const { fullContent = "resize", mask: extraMask } = options ?? {};

  await page.setViewportSize(viewport);

  await pageSetup(page);
  await waitForLayoutStability();

  // Unconditional: it resolves to nothing without a thread, and covers any page that grows one.
  const mask = [...commentMetaMask(page), ...(extraMask?.(page) ?? [])];
  await expect.soft(page).toHaveScreenshot(`${screenshot}.png`, { mask });

  const phonePanel = page.locator(':has(> [data-testid="phone-entry-bar"]) + .search-detail-panel');
  const scroller = (await phonePanel.count()) > 0 ? phonePanel : appContent(page);

  // Skip the all-content snapshot if the scroll container has no overflow — e.g. layouts that
  // fix the page to the viewport and rely on internal scrollers (`EntitySearch` at `md+`). The
  // viewport screenshot above already represents everything visible to the user.
  if ((await getOverflow(scroller)) === 0) return;

  if (fullContent === "stitch") {
    const tabBar = scroller.getByTestId("tab-bar");
    const stickyHeader = (await tabBar.isVisible()) ? tabBar : undefined;
    expect(await captureFullContent(page, scroller, { stickyHeader })).toMatchSnapshot(
      `${screenshot}-all-content-stitched.png`,
    );
  } else {
    await setViewportHeightForAllAppContentScreenshot(page);
    await waitForLayoutStability();

    await expect.soft(page).toHaveScreenshot(`${screenshot}-all-content.png`, { mask });
  }
}

/**
 * Register one viewport's layout test, emulating the input modality that device reports so the
 * navbar shows its real affordance: a tap-peek hamburger on touch, a hover-peek logo on mouse.
 */
function testViewportLayout(
  asset: ViewportAsset,
  screenshotPrefix: string,
  pageSetup: (page: Page, browserName: string) => Promise<void>,
  options?: LayoutOptions,
) {
  const { name, viewport, hasTouch, screenshot } = asset;

  test.describe(name, () => {
    test.use({ hasTouch });

    test("layout", async ({ page, browserName }) => {
      await takeViewportAndFullContentScreenshots(
        page,
        viewport,
        `${screenshotPrefix}-${screenshot}`,
        (page) => pageSetup(page, browserName),
        options,
      );
    });
  });
}

test.describe("Visual Regression: Responsive Layout, home page", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(
      asset,
      "home",
      async (page) => {
        await goToPageAndWaitFor(page, "/");
      },
      { mask: releaseListMask },
    );
  }
});

test.describe("Visual Regression: Responsive Layout, calculator page", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(asset, "calculator", async (page, browserName) => {
      await goToPageAndWaitFor(page, "/calculator");

      // In addition to providing a better visual representation of the layout, particularly
      // size variable components like Balancing, it also makes chart snapshots deterministic.
      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.RefA);
      // Main last so that 'Recipe' is left selected in RecipeEditor
      await pasteRecipeAndWaitForUpdate(page, browserName, RecipeID.Main);
    });
  }
});

test.describe("Visual Regression: Responsive Layout, recipes page", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(
      asset,
      "recipes",
      async (page) => {
        await goToPageAndWaitFor(page, "/recipes");
        await selectRecipeByName(page, "Standard Base");
      },
      { fullContent: "stitch" },
    );
  }
});

test.describe("Visual Regression: Responsive Layout, ingredients page", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(
      asset,
      "ingredients",
      async (page) => {
        await goToPageAndWaitFor(page, "/ingredients");
        await selectIngredientByName(page, "Sealtest 3.25% Milk");
      },
      { fullContent: "stitch" },
    );
  }
});

test.describe("Visual Regression: Responsive Layout, blog post", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(
      asset,
      "blog-post",
      // The all-content shot is sized to content height, and the thread mounts empty then grows.
      async (page) => {
        await goToPageAndWaitFor(page, "/blog/2026-04-27-welcome");
        await waitForCommentThread(page);
      },
    );
  }
});

test.describe("Visual Regression: Responsive Layout, docs page", () => {
  for (const asset of VIEWPORTS) {
    testViewportLayout(
      asset,
      "docs-page",
      // The one docs page with both nested children and headings of its own, so the contents shows
      // every kind of entry. Waiting for the thread as the blog case does, and for the same reason.
      async (page) => {
        await goToPageAndWaitFor(page, "/docs/other-resources");
        await waitForCommentThread(page);
      },
    );
  }
});
