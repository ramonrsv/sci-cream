import { test, expect } from "@playwright/test";

import {
  loginAsTestUserWithCredentials,
  goToPageAndWaitFor,
  getSignInButton,
  getAccountMenuButton,
  getAccountMenuPanel,
  openAccountMenu,
} from "@/__tests__/e2e/util";
import { TEST_USER_B } from "@/__tests__/seed-assets";

test("should be able to login with valid email/password credentials", async ({ page }) => {
  await goToPageAndWaitFor(page, "/");

  await loginAsTestUserWithCredentials(page, TEST_USER_B);
  await openAccountMenu(page);
  await expect(page.locator("#user-name")).toHaveText(TEST_USER_B.name);
});

test("the header's Sign in button opens the sign-in page", async ({ page }) => {
  await goToPageAndWaitFor(page, "/");

  await expect(getAccountMenuButton(page)).toHaveCount(0);
  await getSignInButton(page).click();
  await page.waitForURL((url) => url.pathname === "/signin");
});

test("signing out from the account menu brings back the Sign in button", async ({ page }) => {
  await goToPageAndWaitFor(page, "/");
  await loginAsTestUserWithCredentials(page, TEST_USER_B);
  await expect(getSignInButton(page)).toHaveCount(0);

  await openAccountMenu(page);
  const menu = getAccountMenuPanel(page);
  await expect(menu.getByRole("menuitem", { name: "Moderation queue" })).toHaveCount(0);
  await menu.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(getSignInButton(page)).toBeVisible();
  await expect(getAccountMenuButton(page)).toHaveCount(0);
});
