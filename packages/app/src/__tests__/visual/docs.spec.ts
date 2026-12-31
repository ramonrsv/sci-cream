import { test, expect, type Page } from "@playwright/test";

import { goToPageAndWaitFor, parkCursor, waitForHydration } from "../e2e/util";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";
import {
  commentMetaMask,
  setViewportHeightForAllAppContentScreenshot,
  waitForCommentThread,
} from "./util";

/**
 * Visual coverage for the documentation pages, in both themes.
 *
 * A sample of the routes rather than all of them: the index, a top-level page, a nested one,
 * `getting-started`, the only docs route carrying a seeded comment, and the Reference's index, a
 * chapter with a subheading, and one of its figures.
 *
 * The theme comes from `emulateMedia`: `ThemeProvider` runs with `next-themes`' system default, so
 * the colour-scheme preference is what puts the `.dark` class on the root.
 */

/** The landing page, generated from the nav manifest. */
const DOCS_INDEX = "/docs";

/** One route under coverage, shot in both themes. */
interface DocsPageCase {
  /** Test name; the dark variant appends `- dark`. */
  name: string;
  url: string;
  /** Snapshot basename; the dark variant appends `-dark`. */
  screenshot: string;
  /** An index, generated from the nav manifest rather than a page's content: it has no thread. */
  index?: boolean;
  /** The heading the contents mark as being read once the viewport is grown; omit if none is. */
  activeHeading?: string;
}

const DOCS_PAGES: DocsPageCase[] = [
  { name: "docs index", url: DOCS_INDEX, screenshot: "docs-index", index: true },
  { name: "overview", url: "/docs/overview", screenshot: "docs-overview" },
  { name: "getting started", url: "/docs/getting-started", screenshot: "docs-getting-started" },
  {
    name: "other resources",
    url: "/docs/other-resources",
    screenshot: "docs-other-resources",
    activeHeading: "Sources",
  },
  {
    name: "recipes",
    url: "/docs/other-resources/recipes",
    screenshot: "docs-recipes",
    activeHeading: "Underbelly",
  },
  {
    name: "reference index",
    url: "/docs/reference",
    screenshot: "docs-reference-index",
    index: true,
  },
  {
    name: "reference chapter",
    url: "/docs/reference/dairy/milk-proteins",
    screenshot: "docs-reference-chapter",
  },
];

/**
 * Load a docs route and screenshot the whole page.
 *
 * The cursor is parked on load so no link renders a hover state, and the viewport is grown to the
 * content height: the app shell is `h-screen`, so `fullPage` would capture only the first screen.
 *
 * Badge rows are masked whole: shields.io bakes its text into the art, so each image's width moves
 * with it. The `.badges` wrapper is a full-width block, so its box is stable. Comment metadata rows
 * are masked for the same reason — their relative timestamps age between runs.
 *
 * Every route but an index mounts a comment thread, which loads after mount; waiting for it before
 * measuring the content height keeps the viewport from being sized to a page that is about to grow.
 *
 * Growing the viewport can bring a heading into the band the contents track, which marks it only
 * after an observer callback and a render, so a page with an `activeHeading` waits for its mark.
 *
 * It also brings lazy images into view, so each visible one is waited for until it's decoded, and a
 * broken one fails the test. Badges aren't, since they're masked and depend on outside hosts.
 */
async function shootDocsPage(page: Page, doc: DocsPageCase, dark: boolean) {
  if (dark) await page.emulateMedia({ colorScheme: "dark" });
  await goToPageAndWaitFor(page, doc.url);
  if (!doc.index) await waitForCommentThread(page);
  await setViewportHeightForAllAppContentScreenshot(page);
  await page.evaluate(async () => {
    const images = [...document.images].filter(
      (image) => image.checkVisibility() && !image.closest(".badges"),
    );
    await Promise.all(images.map((image) => image.decode()));
  });
  if (doc.activeHeading) {
    await expect(page.locator('[aria-current="location"]')).toHaveText(doc.activeHeading);
  }
  await expect
    .soft(page)
    .toHaveScreenshot(`${doc.screenshot}${dark ? "-dark" : ""}.png`, {
      mask: [page.locator(".badges"), ...commentMetaMask(page)],
    });
}

test.describe("Visual Regression: Documentation", () => {
  for (const doc of DOCS_PAGES) {
    for (const dark of [false, true]) {
      test(`${doc.name}${dark ? " - dark" : ""}`, async ({ page }) => {
        await shootDocsPage(page, doc, dark);
      });
    }
  }

  /**
   * A drawn figure: an SVG inlined to take the page's font and theme, and a caption with citations.
   * Just the figure, so most edits to the chapter leave the snapshot alone.
   */
  for (const dark of [false, true]) {
    test(`reference figure${dark ? " - dark" : ""}`, async ({ page }) => {
      if (dark) await page.emulateMedia({ colorScheme: "dark" });
      await goToPageAndWaitFor(page, "/docs/reference/sweeteners");

      const chart = page.getByRole("img", { name: /^Chart of sugars and polyols/ });
      const figure = page.getByRole("figure").filter({ has: chart });
      await expect.soft(figure).toHaveScreenshot(`docs-reference-figure${dark ? "-dark" : ""}.png`);
    });
  }

  /**
   * The contents bar that replaces the desktop rail below `md`.
   * Viewport shots rather than full-content ones: the subject is the pinned bar, not the article.
   */
  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    /** Nested children and headings of its own, so the open list shows every kind of entry. */
    const MOBILE_DOC = "/docs/other-resources";

    /**
     * Load `url` at the mobile viewport, hydrated and free of hover artifacts.
     * A tap before hydration lands on static markup, so the toggle has to be live first.
     */
    async function goToMobileDoc(page: Page, url: string) {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await goToPageAndWaitFor(page, url);
      await waitForHydration(page);
    }

    test("contents collapsed", async ({ page }) => {
      await goToMobileDoc(page, MOBILE_DOC);

      await expect.soft(page).toHaveScreenshot("docs-contents-collapsed-mobile.png");
    });

    test("contents expanded", async ({ page }) => {
      await goToMobileDoc(page, MOBILE_DOC);
      await page.getByRole("button", { name: "Contents" }).click();
      await parkCursor(page);

      await expect.soft(page).toHaveScreenshot("docs-contents-expanded-mobile.png");
    });

    test("docs index", async ({ page }) => {
      await goToMobileDoc(page, DOCS_INDEX);

      await expect.soft(page).toHaveScreenshot("docs-index-mobile.png");
    });
  });
});
