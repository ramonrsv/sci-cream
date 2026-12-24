import { test, expect } from "@playwright/test";

import {
  getSigninEmailInput,
  getSigninPasswordInput,
  getSigninWithEmailButton,
  getSignupNameInput,
  getSignupEmailInput,
  getSignupPasswordInput,
  getSignupConfirmPasswordInput,
  getSignupButton,
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  getSignInButton,
  getAccountMenuButton,
  getAccountMenuPanel,
  openAccountMenu,
  setTheme,
} from "@/__tests__/e2e/util";
import { TEST_USER_A, TEST_USER_B } from "@/__tests__/seed-assets";

test.describe("Visual Regression: Authentication Pages", () => {
  test("signin page", async ({ page }) => {
    await goToPageAndWaitFor(page, "/signin");

    const signin = page.locator("#signin");
    await expect(signin).toBeVisible();

    await expect.soft(signin).toHaveScreenshot("signin.png");
  });

  test("signup page", async ({ page }) => {
    await goToPageAndWaitFor(page, "/signup");

    const signup = page.locator("#signup");
    await expect(signup).toBeVisible();

    await expect.soft(signup).toHaveScreenshot("signup.png");
  });

  test("credentials signin error", async ({ page }) => {
    // Suppress the server-side credentials signin error log to keep test output clean.
    await page.route("**/api/auth/callback/credentials**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ url: "/signin?error=CredentialsSignin&code=credentials" }),
      }),
    );

    await goToPageAndWaitFor(page, "/signin");

    const signin = page.locator("#signin");
    await expect(signin).toBeVisible();

    const emailInput = getSigninEmailInput(page);
    const passwordInput = getSigninPasswordInput(page);
    const submitButton = getSigninWithEmailButton(page);

    await emailInput.fill("invalid@example.com");
    await passwordInput.fill("invalidpassword");
    await submitButton.click();

    await expect.soft(signin).toHaveScreenshot("signin-credentials-error.png");
  });

  test("signup error, password mismatch", async ({ page }) => {
    await goToPageAndWaitFor(page, "/signup");

    const signup = page.locator("#signup");
    await expect(signup).toBeVisible();

    const nameInput = getSignupNameInput(page);
    const emailInput = getSignupEmailInput(page);
    const passwordInput = getSignupPasswordInput(page);
    const confirmPasswordInput = getSignupConfirmPasswordInput(page);
    const submitButton = getSignupButton(page);

    await nameInput.fill("Name");
    await emailInput.fill("name@example.com");
    await passwordInput.fill("password123");
    await confirmPasswordInput.fill("mismatchedpassword");
    await submitButton.click();

    await expect.soft(signup).toHaveScreenshot("signup-error-password-mismatch.png");
  });

  test("signup error, existing email", async ({ page }) => {
    await goToPageAndWaitFor(page, "/signup");

    const signup = page.locator("#signup");
    await expect(signup).toBeVisible();

    const nameInput = getSignupNameInput(page);
    const emailInput = getSignupEmailInput(page);
    const passwordInput = getSignupPasswordInput(page);
    const confirmPasswordInput = getSignupConfirmPasswordInput(page);
    const submitButton = getSignupButton(page);

    await nameInput.fill("Tester");
    await emailInput.fill("a.tester@sci-cream.ca");
    await passwordInput.fill("password123");
    await confirmPasswordInput.fill("password123");
    await submitButton.click();

    await expect.soft(signup).toHaveScreenshot("signup-error-existing-email.png");
  });
});

test.describe("Visual Regression: Header account controls", () => {
  test("Sign in button, light and dark", async ({ page }) => {
    await goToPageAndWaitFor(page, "/");

    const button = getSignInButton(page);
    for (const theme of ["Light", "Dark"] as const) {
      await setTheme(page, theme);
      await expect.soft(button).toHaveScreenshot(`header-sign-in-${theme.toLowerCase()}.png`);
    }
  });

  test("Account menu open, light and dark", async ({ page }) => {
    await goToPageAndWaitFor(page, "/");
    await loginAsTestUserWithCredentials(page, TEST_USER_B);

    for (const theme of ["Light", "Dark"] as const) {
      await setTheme(page, theme);
      await expect
        .soft(getAccountMenuButton(page))
        .toHaveScreenshot(`account-menu-button-${theme.toLowerCase()}.png`);
      await openAccountMenu(page);
      await expect
        .soft(getAccountMenuPanel(page))
        .toHaveScreenshot(`account-menu-${theme.toLowerCase()}.png`);
      await page.keyboard.press("Escape");
      await expect(getAccountMenuPanel(page)).toBeHidden();
    }
  });

  test("Admin's account menu, with the Admin console link, light and dark", async ({ page }) => {
    // The seed makes `TEST_USER_A` the one admin, so only its menu holds the Admin console link
    await goToPageAndWaitFor(page, "/");
    await loginAsTestUserWithCredentials(page, TEST_USER_A);

    for (const theme of ["Light", "Dark"] as const) {
      await setTheme(page, theme);
      await openAccountMenu(page);
      const panel = getAccountMenuPanel(page);
      await expect(panel.getByRole("menuitem", { name: "Admin console" })).toHaveAttribute(
        "href",
        "/admin/reports",
      );
      await expect.soft(panel).toHaveScreenshot(`account-menu-admin-${theme.toLowerCase()}.png`);
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
    }
  });
});
