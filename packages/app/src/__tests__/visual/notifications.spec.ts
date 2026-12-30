import { test as base, expect, type Page } from "@playwright/test";

import { goToPageAndWaitFor, loginAsTestUserWithCredentials, setTheme } from "@/__tests__/e2e/util";
import {
  SEEDED,
  createReader,
  notificationReader,
  notifyReader,
  removeReader,
  type NotificationReader,
} from "@/__tests__/notification-readers";
import { db } from "@/lib/database/client";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { VIEWPORT_MOBILE_SMALL_PORTRAIT } from "./assets";

/**
 * Visual coverage for the notifications bell and drawer, for a reader of the spec's own.
 *
 * The browser's clock is fixed, in UTC, so every entry reads the same time ago and falls under
 * the same heading on every run; the drawer reads the time when it opens. The reader is made
 * afresh for each test, so tests run one at a time.
 */

/** Closes this spec's database pool once its worker is done; see `comments.spec.ts` (e2e). */
const test = base.extend<object, { databasePool: void }>({
  databasePool: [
    async ({}, use) => {
      await use();
      await db.$client.end();
    },
    { scope: "worker", auto: true },
  ],
});

test.describe.configure({ mode: "serial" });
test.use({ timezoneId: "UTC" });

/** The browser's fixed time: mid-afternoon, so the morning's entries are still today's. */
const NOW = new Date("2030-03-14T15:00:00Z");

/** `minutes` before {@link NOW}. */
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000);

let reader: NotificationReader;

test.beforeEach(async ({}, testInfo) => {
  reader = notificationReader("visual", testInfo.project.name);
  const readerId = await createReader(reader);
  await notifyReader(readerId, [
    { kind: CommentNotificationKind.Reply, comment: SEEDED.reply, at: ago(12) },
    { kind: CommentNotificationKind.Thread, comment: SEEDED.secondRoot, at: ago(2 * 60) },
    {
      kind: CommentNotificationKind.Report,
      comment: SEEDED.reportedRoot,
      at: ago(5 * 60),
      read: true,
    },
    {
      kind: CommentNotificationKind.Comment,
      comment: SEEDED.docs,
      at: ago(2 * 24 * 60),
      read: true,
    },
  ]);
});

test.afterAll(async () => {
  if (reader) await removeReader(reader);
});

/** Sign in as the reader, on the calculator, in `theme`, with the badge showing. */
async function signIn(page: Page, theme: "Light" | "Dark") {
  await loginAsTestUserWithCredentials(page, reader);
  await goToPageAndWaitFor(page, "/calculator");
  // Fixed only once the page is up: a fake clock from the start hides the hydration mark
  await page.clock.setFixedTime(NOW);
  await setTheme(page, theme);
  // Closing Display settings leaves its button focused, and its ring would be in every shot
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect(page.getByTestId("notifications-badge")).toHaveText("2");
}

/** Open the drawer, once its list has loaded. */
async function openDrawer(page: Page) {
  await page.locator("#notifications-button").click();
  const drawer = page.getByTestId("notifications-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Loading notifications…")).toHaveCount(0);
  return drawer;
}

test.describe("Visual Regression: Notifications", () => {
  for (const theme of ["Light", "Dark"] as const) {
    const suffix = theme === "Dark" ? "-dark" : "";

    test(`bell with unread count, ${theme.toLowerCase()}`, async ({ page }) => {
      await signIn(page, theme);
      await expect.soft(page.locator("#header")).toHaveScreenshot(`header-bell${suffix}.png`);
    });

    test(`drawer, ${theme.toLowerCase()}`, async ({ page }) => {
      await signIn(page, theme);
      const drawer = await openDrawer(page);
      await expect.soft(page).toHaveScreenshot(`notifications-drawer${suffix}.png`);

      await drawer.getByRole("radio", { name: "Unread" }).click();
      await expect.soft(drawer).toHaveScreenshot(`notifications-drawer-unread${suffix}.png`);
    });
  }

  /** On a phone the drawer covers the whole screen. */
  test.describe("mobile", () => {
    test.use({ hasTouch: VIEWPORT_MOBILE_SMALL_PORTRAIT.hasTouch });

    test("drawer on a phone", async ({ page }) => {
      await page.setViewportSize(VIEWPORT_MOBILE_SMALL_PORTRAIT.viewport);
      await signIn(page, "Light");
      await expect.soft(page.locator("#header")).toHaveScreenshot("header-bell-phone.png");

      await openDrawer(page);
      await expect.soft(page).toHaveScreenshot("notifications-drawer-phone.png");
    });
  });

  test("drawer with nothing unread", async ({ page }) => {
    await signIn(page, "Light");
    const drawer = await openDrawer(page);
    await drawer.getByRole("button", { name: "Mark all read" }).click();
    await drawer.getByRole("radio", { name: "Unread" }).click();
    await expect(drawer.getByText("You're all caught up.")).toBeVisible();
    await expect.soft(drawer).toHaveScreenshot("notifications-drawer-caught-up.png");
  });
});
