import { expect, test, describe, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import { eq, gt, inArray, like, sql } from "drizzle-orm";

import { CommentSubjectType } from "@/lib/comments/subject";
import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { NotificationType } from "@/lib/notifications/notifications";

/**
 * Integration tests for the notification actions, against a real Postgres.
 *
 * As in `comments.test.ts`, `@/lib/auth` is mocked rather than the actions, so every test drives
 * the real query path and only swaps who is signed in.
 *
 * Rows made here are cleaned up by id watermark in `afterEach`. `comments.test.ts` runs alongside
 * and writes comments too, so the comments here are by two users of this file's own, on a page that
 * file never uses, and each file removes only its own users' comments. Notifications go in
 * directly, for these users alone, so neither file sees the other's.
 */

/** Who `auth()` reports as signed in; `undefined` is an anonymous request. */
const session = vi.hoisted(() => ({ email: undefined as string | undefined }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(() => Promise.resolve(session.email ? { user: { email: session.email } } : null)),
}));

const {
  createAnnouncement,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationsRead,
  markAllNotificationsRead,
} = await import("@/lib/data/notifications");
const { announceBlogPosts, blogSourceKey, syncBlogAnnouncements } =
  await import("@/lib/data/support/announcements");
const { MAX_ANNOUNCEMENT_TITLE_CHARS, NotificationError } =
  await import("@/lib/notifications/notifications");
const { DataError } = await import("@/lib/result");
const {
  announcementReadsTable,
  announcementsTable,
  commentsTable,
  commentNotificationsTable,
  usersTable,
} = await import("@/lib/database/schema");
const { db } = await import("@/lib/database/client");
const { TEST_USER_A, TEST_USER_B } = await import("@/__tests__/seed-assets");

type MarkdownPage = import("@/lib/markdown").MarkdownPage;

/** A user who receives notifications here; made and removed by this file. */
const READER = { name: "SciCream Notification Reader", email: "notification.reader@sci-cream.ca" };

/** A user whose comments the reader is notified about; made and removed by this file. */
const WRITER = { name: "SciCream Notification Writer", email: "notification.writer@sci-cream.ca" };

/** A docs page `comments.test.ts` never uses, so neither file sees the other's threads. */
const SUBJECT = { type: CommentSubjectType.Docs, key: "background" };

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

/** Remove the reader and the writer, and everything that still names them. */
async function removeOwnUsers() {
  const ids = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(inArray(usersTable.email, [READER.email, WRITER.email]));
  if (ids.length === 0) return;
  const own = ids.map(({ id }) => id);

  // Deleting a comment takes its notifications with it.
  await db.delete(commentsTable).where(inArray(commentsTable.author, own));
  await db.delete(announcementReadsTable).where(inArray(announcementReadsTable.userId, own));
  await db.delete(usersTable).where(inArray(usersTable.id, own));
}

/** Insert a comment by the writer directly, bypassing the action. */
async function insertComment(body: string, deleted = false): Promise<number> {
  const writer = await userId(WRITER.email);
  const [row] = await db
    .insert(commentsTable)
    .values({
      subjectType: SUBJECT.type,
      subjectKey: SUBJECT.key,
      author: writer,
      body: deleted ? "" : body,
      ...(deleted && { deletedAt: sql`now()`, deletedBy: writer }),
    })
    .returning();
  return row.id;
}

/** Notify the reader about a comment directly, as the comment actions would. */
async function notifyReader(
  commentId: number,
  kind = CommentNotificationKind.Reply,
): Promise<number> {
  const [row] = await db
    .insert(commentNotificationsTable)
    .values({
      recipient: await userId(READER.email),
      kind,
      commentId,
      actor: await userId(WRITER.email),
    })
    .returning();
  return row.id;
}

/** Store an announcement directly, as `createAnnouncement` would. */
async function announce(title: string, audience = AnnouncementAudience.Everyone) {
  const [row] = await db.insert(announcementsTable).values({ title, audience }).returning();
  return row.id;
}

beforeAll(async () => {
  // Set here rather than relying on the seed, as `comments.test.ts` does and for the same reason:
  // the `db_migration` CI job runs this file against a fixture dumped one migration back.
  await db
    .update(usersTable)
    .set({ isAdmin: false })
    .where(eq(usersTable.email, TEST_USER_B.email));
  await db.update(usersTable).set({ isAdmin: true }).where(eq(usersTable.email, TEST_USER_A.email));

  // Announce the real blog posts first, as the first fetch would, so they predate the reader's
  // account and stay out of what the reader is shown.
  await syncBlogAnnouncements();

  // Made fresh each run, since what a user is shown depends on when their account was made.
  await removeOwnUsers();
  await db.insert(usersTable).values([READER, WRITER]);
});

afterAll(removeOwnUsers);

beforeEach(async () => {
  watermark = await maxAnnouncementId();
  signInAs(undefined);
});

afterEach(async () => {
  await db.delete(commentsTable).where(eq(commentsTable.author, await userId(WRITER.email)));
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

// ---------------------------------------------------------------------------
// Reading and marking notifications
// ---------------------------------------------------------------------------

describe("fetchNotifications", () => {
  test("refuses an anonymous reader", async () => {
    expect(await fetchNotifications()).toEqual({ ok: false, error: DataError.Unauthenticated });
  });

  test("returns comment notifications and announcements together, newest first", async () => {
    const comment = await insertComment("Have you tried less sugar?");
    const replyId = await notifyReader(comment);
    const announcementId = await announce("Sci-Cream 1.2");

    signInAs(READER.email);
    const entries = expectOk(await fetchNotifications());

    expect(entries).toEqual([
      expect.objectContaining({
        type: NotificationType.Announcement,
        id: announcementId,
        read: false,
      }),
      {
        type: NotificationType.Comment,
        id: replyId,
        kind: CommentNotificationKind.Reply,
        actorDisplayName: WRITER.name,
        excerpt: "Have you tried less sugar?",
        href: `/docs/background#comment-${comment}`,
        read: false,
        createdAt: expect.any(String) as string,
      },
    ]);
  });

  test("sends a report notification to the moderation queue", async () => {
    await notifyReader(await insertComment("questionable"), CommentNotificationKind.Report);

    signInAs(READER.email);
    expect(expectOk(await fetchNotifications())[0]).toMatchObject({ href: "/admin/reports" });
  });

  test("quotes only the start of a long comment", async () => {
    await notifyReader(await insertComment("x".repeat(500)));

    signInAs(READER.email);
    const [entry] = expectOk(await fetchNotifications());
    expect(entry.type === NotificationType.Comment && entry.excerpt).toHaveLength(140);
  });

  test("quotes the comment as plain text, without its markdown", async () => {
    await notifyReader(await insertComment("A **worked** example for [sorbet](/docs/sorbet)"));

    signInAs(READER.email);
    const [entry] = expectOk(await fetchNotifications());
    expect(entry).toMatchObject({ excerpt: "A worked example for sorbet" });
  });

  test("leaves out a notification about a deleted comment", async () => {
    await notifyReader(await insertComment("gone", true));

    signInAs(READER.email);
    expect(expectOk(await fetchNotifications())).toEqual([]);
  });

  test("never shows one user's notifications to another", async () => {
    await notifyReader(await insertComment("for the reader only"));

    signInAs(WRITER.email);
    expect(expectOk(await fetchNotifications())).toEqual([]);
  });

  test("shows admins-only announcements to admins alone", async () => {
    const id = await announce("Moderation is moving", AnnouncementAudience.Admins);

    signInAs(READER.email);
    expect(expectOk(await fetchNotifications()).some((e) => e.id === id)).toBe(false);

    signInAs(TEST_USER_A.email);
    const forAdmin = expectOk(await fetchNotifications());
    expect(forAdmin.some((e) => e.type === NotificationType.Announcement && e.id === id)).toBe(
      true,
    );
  });

  test("shows nothing announced before the user signed up", async () => {
    const id = await announce("Old news");
    await db
      .update(announcementsTable)
      .set({ createdAt: sql`now() - interval '1 day'` })
      .where(eq(announcementsTable.id, id));

    signInAs(READER.email);
    expect(expectOk(await fetchNotifications())).toEqual([]);
  });

  test("returns at most the limit asked for, and refuses a bad one", async () => {
    await announce("one");
    await announce("two");
    await announce("three");

    signInAs(READER.email);
    expect(
      expectOk(await fetchNotifications(2)).map(
        (e) => e.type === NotificationType.Announcement && e.title,
      ),
    ).toEqual(["three", "two"]);
    expect(await fetchNotifications(0)).toEqual({ ok: false, error: DataError.Invalid });
  });
});

describe("fetchUnreadNotificationCount", () => {
  test("is zero, not a refusal, when signed out", async () => {
    expect(await fetchUnreadNotificationCount()).toEqual({ ok: true, value: 0 });
  });

  test("counts unread comment notifications and announcements", async () => {
    await notifyReader(await insertComment("one"));
    const read = await notifyReader(await insertComment("two"));
    await db
      .update(commentNotificationsTable)
      .set({ readAt: sql`now()` })
      .where(eq(commentNotificationsTable.id, read));
    await notifyReader(await insertComment("gone", true));
    await announce("news");
    await announce("for admins", AnnouncementAudience.Admins);

    signInAs(READER.email);
    expect(await fetchUnreadNotificationCount()).toEqual({ ok: true, value: 2 });
  });
});

describe("markNotificationsRead", () => {
  test("marks the entries named, and only those", async () => {
    const first = await notifyReader(await insertComment("one"));
    const second = await notifyReader(await insertComment("two"));
    const news = await announce("news");
    await announce("more news");

    signInAs(READER.email);
    expect(
      await markNotificationsRead([
        { type: NotificationType.Comment, id: first },
        { type: NotificationType.Announcement, id: news },
      ]),
    ).toEqual({ ok: true, value: null });

    const read = Object.fromEntries(
      expectOk(await fetchNotifications()).map((e) => [`${e.type}:${e.id}`, e.read]),
    );
    expect(read).toMatchObject({
      [`${NotificationType.Comment}:${first}`]: true,
      [`${NotificationType.Comment}:${second}`]: false,
      [`${NotificationType.Announcement}:${news}`]: true,
    });
    expect(await fetchUnreadNotificationCount()).toEqual({ ok: true, value: 2 });
  });

  test("skips entries that are not the user's, without refusing", async () => {
    const theirs = await notifyReader(await insertComment("for the reader"));
    const hidden = await announce("for admins", AnnouncementAudience.Admins);

    signInAs(WRITER.email);
    expect(
      await markNotificationsRead([
        { type: NotificationType.Comment, id: theirs },
        { type: NotificationType.Announcement, id: hidden },
      ]),
    ).toEqual({ ok: true, value: null });

    signInAs(READER.email);
    expect(await fetchUnreadNotificationCount()).toEqual({ ok: true, value: 1 });
    const reads = await db
      .select()
      .from(announcementReadsTable)
      .where(eq(announcementReadsTable.announcementId, hidden));
    expect(reads).toEqual([]);
  });

  test("marking an entry twice is harmless", async () => {
    const news = await announce("news");
    signInAs(READER.email);
    await markNotificationsRead([{ type: NotificationType.Announcement, id: news }]);

    expect(
      await markNotificationsRead([{ type: NotificationType.Announcement, id: news }]),
    ).toEqual({ ok: true, value: null });
  });

  test("refuses a malformed request", async () => {
    signInAs(READER.email);
    const bad = [
      [{ type: NotificationType.Comment, id: 1.5 }],
      [{ type: "recipe", id: 1 }],
      Array.from({ length: 101 }, (_, id) => ({ type: NotificationType.Comment, id })),
    ] as unknown as Parameters<typeof markNotificationsRead>[0][];

    for (const refs of bad) {
      expect(await markNotificationsRead(refs)).toEqual({ ok: false, error: DataError.Invalid });
    }
  });

  test("refuses an anonymous request", async () => {
    expect(await markNotificationsRead([])).toEqual({
      ok: false,
      error: DataError.Unauthenticated,
    });
  });
});

describe("markAllNotificationsRead", () => {
  test("marks everything the user is shown, and nothing else", async () => {
    await notifyReader(await insertComment("one"));
    await announce("news");
    const hidden = await announce("for admins", AnnouncementAudience.Admins);

    signInAs(READER.email);
    expect(await markAllNotificationsRead()).toEqual({ ok: true, value: null });
    expect(await fetchUnreadNotificationCount()).toEqual({ ok: true, value: 0 });

    signInAs(TEST_USER_A.email);
    const forAdmin = expectOk(await fetchNotifications());
    expect(
      forAdmin.find((e) => e.type === NotificationType.Announcement && e.id === hidden)?.read,
    ).toBe(false);
  });

  test("refuses an anonymous request", async () => {
    expect(await markAllNotificationsRead()).toEqual({
      ok: false,
      error: DataError.Unauthenticated,
    });
  });
});
