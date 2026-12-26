import { expect, test, describe, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { eq, gt, like, sql } from "drizzle-orm";

import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";

/**
 * Integration tests for the notification actions, against a real Postgres.
 *
 * As in `comments.test.ts`, `@/lib/auth` is mocked rather than the actions, so every test drives
 * the real query path and only swaps who is signed in.
 *
 * Rows made here are cleaned up by id watermark in `afterEach`. This file writes no comments, so
 * it cannot disturb `comments.test.ts`, which runs alongside it and cleans up comments the same
 * way.
 */

/** Who `auth()` reports as signed in; `undefined` is an anonymous request. */
const session = vi.hoisted(() => ({ email: undefined as string | undefined }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(() => Promise.resolve(session.email ? { user: { email: session.email } } : null)),
}));

const { createAnnouncement } = await import("@/lib/data/notifications");
const { announceBlogPosts, blogSourceKey } = await import("@/lib/data/support/announcements");
const { MAX_ANNOUNCEMENT_TITLE_CHARS, NotificationError } =
  await import("@/lib/notifications/notifications");
const { DataError } = await import("@/lib/result");
const { announcementsTable, usersTable } = await import("@/lib/database/schema");
const { db } = await import("@/lib/database/client");
const { TEST_USER_A, TEST_USER_B } = await import("@/__tests__/seed-assets");

type MarkdownPage = import("@/lib/markdown").MarkdownPage;

/** Slugs of the made-up posts below start with this, so cleanup can find their rows. */
const TEST_SLUG_PREFIX = "notifications-test-";

/** The value of a successful result; fails the test naming the refusal otherwise. */
function expectOk<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected success, was refused with: ${String(result.error)}`);
  return result.value;
}

/** Sign in as the given test user for the rest of the test; no argument signs out. */
function signInAs(email?: string) {
  session.email = email;
}

/** Look up a test user's id by email. */
async function userId(email: string): Promise<number> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (!user) throw new Error(`Test user ${email} not found — run \`pnpm seed-db\``);
  return user.id;
}

/** The id of the newest announcement, or 0 when there is none. */
async function maxAnnouncementId(): Promise<number> {
  const [{ max }] = await db
    .select({ max: sql<number | null>`MAX(${announcementsTable.id})` })
    .from(announcementsTable);
  return Number(max ?? 0);
}

/** A blog post summary as `getMarkdownSummaries` returns one, under a test slug. */
function post(name: string, frontmatter: Partial<MarkdownPage["frontmatter"]>): MarkdownPage {
  return {
    slug: `${TEST_SLUG_PREFIX}${name}`,
    frontmatter: { title: `Post ${name}`, ...frontmatter },
  };
}

/** The announcement stored for a test post, if any. */
async function announcementOf(slug: string) {
  const [row] = await db
    .select()
    .from(announcementsTable)
    .where(eq(announcementsTable.sourceKey, blogSourceKey(slug)));
  return row;
}

let watermark = 0;

beforeAll(async () => {
  // Set here rather than relying on the seed, as `comments.test.ts` does and for the same reason:
  // the `db_migration` CI job runs this file against a fixture dumped one migration back.
  await db
    .update(usersTable)
    .set({ isAdmin: false })
    .where(eq(usersTable.email, TEST_USER_B.email));
  await db.update(usersTable).set({ isAdmin: true }).where(eq(usersTable.email, TEST_USER_A.email));
});

beforeEach(async () => {
  watermark = await maxAnnouncementId();
  signInAs(undefined);
});

afterEach(async () => {
  // Deleting an announcement takes its read markers with it.
  await db.delete(announcementsTable).where(gt(announcementsTable.id, watermark));
  await db
    .delete(announcementsTable)
    .where(like(announcementsTable.sourceKey, `${blogSourceKey(TEST_SLUG_PREFIX)}%`));
  signInAs(undefined);
});

// ---------------------------------------------------------------------------
// createAnnouncement
// ---------------------------------------------------------------------------

describe("createAnnouncement", () => {
  const RELEASE = {
    title: "Sci-Cream 1.2",
    body: "Faster charts.",
    audience: AnnouncementAudience.Everyone,
  };

  test("stores the announcement, recording which admin sent it", async () => {
    signInAs(TEST_USER_A.email);
    const sent = expectOk(await createAnnouncement({ ...RELEASE, href: "/blog/v1-2" }));

    expect(sent).toMatchObject({ ...RELEASE, href: "/blog/v1-2" });
    const [row] = await db
      .select()
      .from(announcementsTable)
      .where(eq(announcementsTable.id, sent.id));
    expect(row.createdBy).toBe(await userId(TEST_USER_A.email));
    expect(row.sourceKey).toBeNull();
  });

  test("leaves out the fields that were left empty", async () => {
    signInAs(TEST_USER_A.email);
    const sent = expectOk(
      await createAnnouncement({ title: "Heads up", audience: AnnouncementAudience.Admins }),
    );

    expect(sent).not.toHaveProperty("body");
    expect(sent).not.toHaveProperty("href");
    expect(sent.audience).toBe(AnnouncementAudience.Admins);
  });

  test("refuses anyone but an admin", async () => {
    expect(await createAnnouncement(RELEASE)).toEqual({ ok: false, error: DataError.Forbidden });
    signInAs(TEST_USER_B.email);
    expect(await createAnnouncement(RELEASE)).toEqual({ ok: false, error: DataError.Forbidden });

    expect(await maxAnnouncementId()).toBe(watermark);
  });

  test("refuses a link off the site", async () => {
    signInAs(TEST_USER_A.email);
    expect(await createAnnouncement({ ...RELEASE, href: "//example.com" })).toEqual({
      ok: false,
      error: NotificationError.BadLink,
    });
  });

  test("the database refuses an off-site link that skips the action", async () => {
    await expect(
      db.insert(announcementsTable).values({ title: "sneaky", href: "/\\example.com" }),
    ).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Blog announcements
// ---------------------------------------------------------------------------

describe("announceBlogPosts", () => {
  test("announces a post, linking to it", async () => {
    const fresh = post("fresh", { date: "2026-12-22", description: "All about it." });
    expect(await announceBlogPosts([fresh])).toEqual([fresh.slug]);

    expect(await announcementOf(fresh.slug)).toMatchObject({
      audience: AnnouncementAudience.Everyone,
      title: "New post: Post fresh",
      body: "All about it.",
      href: `/blog/${fresh.slug}`,
      createdBy: null,
    });
  });

  test("announces a post whatever its date, or with none", async () => {
    const old = post("old", { date: "2026-04-27" });
    const undated = post("undated", {});
    expect(await announceBlogPosts([old, undated])).toEqual([old.slug, undated.slug]);

    expect(await announcementOf(old.slug)).toBeDefined();
    expect(await announcementOf(undated.slug)).toBeDefined();
  });

  test("announces each post once, however often it runs", async () => {
    const fresh = post("twice", {});
    await announceBlogPosts([fresh]);
    const first = await announcementOf(fresh.slug);

    await Promise.all([announceBlogPosts([fresh]), announceBlogPosts([fresh])]);

    const rows = await db
      .select()
      .from(announcementsTable)
      .where(eq(announcementsTable.sourceKey, blogSourceKey(fresh.slug)));
    expect(rows).toEqual([first]);
  });

  test("shortens a title too long to store", async () => {
    const long = post("long", { title: "é".repeat(200) });
    await announceBlogPosts([long]);

    const { title } = await announcementOf(long.slug);
    expect([...title]).toHaveLength(MAX_ANNOUNCEMENT_TITLE_CHARS);
    expect(title.endsWith("…")).toBe(true);
  });
});
