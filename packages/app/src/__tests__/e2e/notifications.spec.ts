import { test as base, expect, type Page } from "@playwright/test";

import {
  goToPageAndWaitFor,
  loginAsTestUserWithCredentials,
  navigateViaSidebar,
  showSidebarItems,
} from "@/__tests__/e2e/util";
import {
  SEEDED,
  createReader,
  notificationReader,
  notifyReader,
  readState,
  removeReader,
  seededCommentId,
  type NotificationReader,
} from "@/__tests__/notification-readers";
import { db } from "@/lib/database/client";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { NOTIFICATION_POLL_GAP_MS } from "@/lib/notifications/drawer";

/**
 * End-to-end coverage for the header's notifications bell and its drawer.
 *
 * Each browser project signs in as a reader of its own, made afresh before each test, so the
 * badge counts only what the test gave them. The tests in a project share that reader, so they run
 * one at a time.
 */

/**
 * The spec's `test`, which closes the database pool, opened by this spec alone, once its worker is
 * done; see `comments.spec.ts` for why not in `afterAll`.
 */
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

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

let reader: NotificationReader;
let readerId: number;

test.beforeEach(async ({}, testInfo) => {
  reader = notificationReader("e2e", testInfo.project.name);
  readerId = await createReader(reader);
});

test.afterAll(async () => {
  if (reader) await removeReader(reader);
});

const bell = (page: Page) => page.locator("#notifications-button");
const badge = (page: Page) => page.getByTestId("notifications-badge");
const drawer = (page: Page) => page.getByTestId("notifications-drawer");

/** Sign in as the reader and land on `url`, with the bell's first check done. */
async function signIn(page: Page, url = "/calculator") {
  await loginAsTestUserWithCredentials(page, reader);
  await goToPageAndWaitFor(page, url);
  await expect(bell(page)).toBeVisible();
}

/** Open the drawer from the bell, once its list has loaded. */
async function openDrawer(page: Page) {
  await bell(page).click();
  await expect(drawer(page)).toBeVisible();
  await expect(page.getByText("Loading notifications…")).toHaveCount(0);
}

test("shows no bell to a visitor", async ({ page }) => {
  await goToPageAndWaitFor(page, "/calculator");
  await expect(page.locator("#sign-in-button")).toBeVisible();
  await expect(bell(page)).toHaveCount(0);
});

test("counts the unread and lists them under Today and Earlier", async ({ page }) => {
  const now = Date.now();
  await notifyReader(readerId, [
    { kind: CommentNotificationKind.Reply, comment: SEEDED.reply, at: new Date(now - MINUTE) },
    { kind: CommentNotificationKind.Thread, comment: SEEDED.secondRoot, at: new Date(now - DAY) },
    {
      kind: CommentNotificationKind.Comment,
      comment: SEEDED.docs,
      at: new Date(now - 3 * DAY),
      read: true,
    },
  ]);

  await signIn(page);
  await expect(badge(page)).toHaveText("2");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 2 unread");

  await openDrawer(page);
  const today = drawer(page).getByRole("region", { name: "Today" });
  const earlier = drawer(page).getByRole("region", { name: "Earlier" });
  await expect(today.getByText("replied to your comment")).toBeVisible();
  await expect(earlier.getByText("commented in a thread you're in")).toBeVisible();
  await expect(earlier.getByText("left a new comment")).toBeVisible();

  await drawer(page).getByRole("radio", { name: "Unread" }).click();
  await expect(drawer(page).getByText("left a new comment")).toHaveCount(0);
  await expect(drawer(page).getByText("replied to your comment")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
});

test("opening an entry marks it read and goes to the comment", async ({ page }) => {
  const [replyId, threadId] = await notifyReader(readerId, [
    { kind: CommentNotificationKind.Reply, comment: SEEDED.reply, at: new Date() },
    { kind: CommentNotificationKind.Thread, comment: SEEDED.secondRoot, at: new Date() },
  ]);
  const commentId = await seededCommentId(SEEDED.reply);

  await signIn(page);
  await expect(badge(page)).toHaveText("2");
  await openDrawer(page);
  await drawer(page)
    .getByRole("button", { name: /replied to your comment/ })
    .click();

  await page.waitForURL(`**/blog/2026-04-27-welcome#comment-${commentId}`);
  await expect(drawer(page)).toBeHidden();
  await expect(page.getByTestId(`comment-${commentId}`)).toBeInViewport();
  await expect(badge(page)).toHaveText("1");
  await expect
    .poll(() => readState(readerId))
    .toEqual(
      new Map([
        [replyId, true],
        [threadId, false],
      ]),
    );
});

test("a report goes to the report queue", async ({ page }) => {
  await notifyReader(readerId, [
    { kind: CommentNotificationKind.Report, comment: SEEDED.reportedRoot, at: new Date() },
  ]);

  await signIn(page);
  await openDrawer(page);
  await drawer(page)
    .getByRole("button", { name: /reported a comment/ })
    .click();
  // The reader is no admin, so the queue itself is not found: only the link is under test here.
  await page.waitForURL("**/admin/reports");
  await expect(badge(page)).toHaveCount(0);
});

test("Mark all read clears the badge and the Unread list", async ({ page }) => {
  await notifyReader(readerId, [
    { kind: CommentNotificationKind.Reply, comment: SEEDED.reply, at: new Date() },
    { kind: CommentNotificationKind.Thread, comment: SEEDED.secondRoot, at: new Date() },
  ]);

  await signIn(page);
  await expect(badge(page)).toHaveText("2");
  await openDrawer(page);
  await drawer(page).getByRole("button", { name: "Mark all read" }).click();

  await expect(badge(page)).toHaveCount(0);
  await expect(drawer(page).getByRole("button", { name: "Mark all read" })).toBeDisabled();
  await drawer(page).getByRole("radio", { name: "Unread" }).click();
  await expect(drawer(page).getByText("You're all caught up.")).toBeVisible();
  await expect.poll(async () => [...(await readState(readerId)).values()]).toEqual([true, true]);

  // Read on the server too: a fresh page still shows nothing unread.
  await goToPageAndWaitFor(page, "/calculator");
  await expect(bell(page)).toHaveAccessibleName("Notifications");
});

test("checks again on navigation, and shows what arrived meanwhile", async ({ page }) => {
  await signIn(page);
  await expect(badge(page)).toHaveCount(0);
  await openDrawer(page);
  await expect(drawer(page).getByText("No notifications yet.")).toBeVisible();
  await page.keyboard.press("Escape");

  await notifyReader(readerId, [
    { kind: CommentNotificationKind.Reply, comment: SEEDED.reply, at: new Date() },
  ]);
  // A navigation within the gap after the last check is not checked again, by design.
  await page.waitForTimeout(NOTIFICATION_POLL_GAP_MS);
  await showSidebarItems(page);
  await navigateViaSidebar(page, "/recipes");
  await expect(badge(page)).toHaveText("1");
});
