import { test, expect, type Locator, type Page } from "@playwright/test";

import { goToPageAndWaitFor, loginAsTestUserWithCredentials } from "@/__tests__/e2e/util";
import { TEST_USER_A } from "@/__tests__/seed-assets";

import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";
import { commentMetaMask, setViewportHeightForAllAppContentScreenshot } from "./util";

/**
 * Visual coverage for the admin console, in both themes, and on a phone.
 *
 * `TEST_USER_A` is the one admin the seed makes. The queue holds the seed's one report, as no other
 * browser test files or resolves one, and the unit tests delete theirs. The list of comments holds
 * the seed's, as every test that posts one deletes it. What was filed or posted by hand in a local
 * database shows until the next reseed.
 */

/** One page of the console, shot in both themes and on a phone. */
interface AdminPageCase {
  /** Test name; the variants append `- dark` and `, mobile`. */
  name: string;
  url: string;
  /** Snapshot basename; the variants append `-dark` and `-mobile`. */
  screenshot: string;
  /** What changes between runs, each in a box whose size does not. */
  mask: (page: Page) => Locator[];
}

/**
 * The overview's figures, its count of open reports with the oldest one's age, its chart, its list
 * of sign-ups, and who left its comments and when.
 *
 * A local database holds whatever was saved in it, comment tests may be posting meanwhile, and the
 * "in 30 days" counts, the ages and the charted weeks move with the clock. Each is a block as wide
 * as its tile, line or card allows, so masking it leaves a stable box, with the labels, the links
 * and the chart's toggle in the shot. The comments' text shows, as it does in the list of them all.
 */
function overviewMask(page: Page): Locator[] {
  return [
    page.getByRole("definition"),
    page.locator("p", { has: page.locator("time") }),
    page.getByRole("img", { name: /per week/ }),
    page.getByRole("list", { name: "Recent sign-ups" }),
    ...commentMetaMask(page),
  ];
}

const ADMIN_PAGE_CASES: AdminPageCase[] = [
  { name: "overview", url: "/admin", screenshot: "admin-overview", mask: overviewMask },
  { name: "reports", url: "/admin/reports", screenshot: "admin-reports", mask: commentMetaMask },
  { name: "comments", url: "/admin/comments", screenshot: "admin-comments", mask: commentMetaMask },
];

/**
 * Sign in as the admin, then load a page of the console and screenshot all of it.
 *
 * The report queue and the list of comments fetch on mount, so the shot waits for their
 * placeholders to go. The app shell is `h-screen`, so `fullPage` would capture only the first
 * screen: the viewport is grown instead.
 */
async function shootAdminPage(page: Page, { url, mask }: AdminPageCase, screenshot: string) {
  await loginAsTestUserWithCredentials(page, TEST_USER_A);
  await goToPageAndWaitFor(page, url);
  await page.getByText(/^Loading (reports|comments)…$/).waitFor({ state: "detached" });
  await setViewportHeightForAllAppContentScreenshot(page);
  await expect.soft(page).toHaveScreenshot(screenshot, { mask: mask(page) });
}

test.describe("Visual Regression: Admin Console", () => {
  for (const adminPage of ADMIN_PAGE_CASES) {
    for (const dark of [false, true]) {
      test(`${adminPage.name}${dark ? " - dark" : ""}`, async ({ page }) => {
        if (dark) await page.emulateMedia({ colorScheme: "dark" });
        await shootAdminPage(page, adminPage, `${adminPage.screenshot}${dark ? "-dark" : ""}.png`);
      });
    }
  }

  /** The rail folds into a bar above the page, and the overview's tiles go two to a row. */
  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    for (const adminPage of ADMIN_PAGE_CASES) {
      test(`${adminPage.name}, mobile`, async ({ page }) => {
        await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
        await shootAdminPage(page, adminPage, `${adminPage.screenshot}-mobile.png`);
      });
    }
  });
});
