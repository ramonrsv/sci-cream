import { expect, test, describe, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";

import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";

/**
 * Integration tests for the comment actions, against a real Postgres.
 *
 * Identity is the whole point of this module, so `@/lib/auth` is mocked rather than the actions:
 * every test drives the real query path and only swaps who is signed in. `auth()` is the sole way
 * identity enters the module, so a test that signs nobody in is exercising exactly what an
 * unauthenticated request would hit.
 *
 * Rows created here are cleaned up by id watermark in `afterEach`, which also resets the rate-limit
 * window — the limit counts rows, so deleting them un-throttles the author. Only this file's users'
 * comments are removed, so `notifications.test.ts`, running alongside, keeps its own.
 */

/** Who `auth()` reports as signed in; `undefined` is an anonymous request. */
const session = vi.hoisted(() => ({ email: undefined as string | undefined }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(() => Promise.resolve(session.email ? { user: { email: session.email } } : null)),
}));

const {
  fetchComments,
  postComment,
  editComment,
  deleteComment,
  purgeComment,
  reportComment,
  fetchOpenReports,
  fetchAllComments,
  fetchLatestComments,
  resolveReport,
} = await import("@/lib/data/comments");

const { COMMENT_RATE_LIMIT, MAX_COMMENT_BODY_CHARS, CommentDeletion, CommentError } =
  await import("@/lib/comments/comments");
const { COMMENTS_PAGE_SIZE, LATEST_COMMENTS } = await import("@/lib/admin");
const { CommentFlag, NO_COMMENT_FILTER } = await import("@/lib/comments/filter");
const { CommentSubjectType } = await import("@/lib/comments/subject");
const { DataError } = await import("@/lib/result");
const { commentReportsTable, commentsTable, commentNotificationsTable, usersTable } =
  await import("@/lib/database/schema");
const { db } = await import("@/lib/database/client");
const { TEST_USER_A, TEST_USER_B } = await import("@/__tests__/seed-assets");

type CommentSubject = import("@/lib/comments/subject").CommentSubject;
type CommentFilter = import("@/lib/comments/filter").CommentFilter;

/**
 * A third, non-admin user, so a thread can have a participant besides the root's author. Made and
 * removed by this file, since the seed has only two users.
 */
const THREAD_USER = { name: "SciCream Thread Tester", email: "thread.tester@sci-cream.ca" };

/** Docs pages with no seeded comments, so a thread here holds only what a test put in it. */
const SUBJECT: CommentSubject = { type: CommentSubjectType.Docs, key: "overview" };
const OTHER_SUBJECT: CommentSubject = { type: CommentSubjectType.Docs, key: "science" };

/** The value of a successful result; fails the test naming the refusal otherwise. */
function expectOk<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected success, was refused with: ${String(result.error)}`);
  return result.value;
}

/** Assert an action refused, and for the stated reason rather than merely for some reason. */
function expectRefused(result: { ok: boolean }, error: unknown): void {
  expect(result).toEqual({ ok: false, error });
}

/** Sign in as the given test user for the rest of the test; no argument signs out. */
function signInAs(email?: string) {
  session.email = email;
}

/** The id of the newest comment, or 0 when the table is empty. */
async function maxCommentId(): Promise<number> {
  const [{ max }] = await db
    .select({ max: sql<number | null>`MAX(${commentsTable.id})` })
    .from(commentsTable);
  return Number(max ?? 0);
}

/** Look up a test user's id by email. */
async function userId(email: string): Promise<number> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (!user) throw new Error(`Test user ${email} not found — run \`pnpm seed-db\``);
  return user.id;
}

/**
 * Insert a comment directly, bypassing the action.
 *
 * Fixtures go in this way so they neither consume the author's rate-limit allowance nor depend on
 * the very action under test.
 */
async function insertComment(
  subject: CommentSubject,
  authorEmail: string,
  body: string,
  parentId?: number,
): Promise<number> {
  const [row] = await db
    .insert(commentsTable)
    .values({
      subjectType: subject.type,
      subjectKey: subject.key,
      author: await userId(authorEmail),
      parentId: parentId ?? null,
      body,
    })
    .returning();
  return row.id;
}

/** Read one comment row straight from the database, bypassing the actions. */
async function readComment(id: number) {
  const [row] = await db.select().from(commentsTable).where(eq(commentsTable.id, id));
  return row;
}

/** The still-open reports filed against a comment. */
async function openReportsFor(commentId: number) {
  return db
    .select()
    .from(commentReportsTable)
    .where(
      and(eq(commentReportsTable.commentId, commentId), isNull(commentReportsTable.resolvedAt)),
    );
}

let watermark = 0;

/** The ids of the users whose comments this file writes, and so cleans up. */
let ownAuthors: number[] = [];

beforeAll(async () => {
  // Every test user must exist; the actions resolve the session email against `users`.
  await userId(TEST_USER_A.email);
  await userId(TEST_USER_B.email);

  // Set the admin flags here rather than relying on the seed. The `db_migration` CI job runs this
  // file against a fixture dumped one migration back, which predates `is_admin` and the seeded
  // comments — so nothing in this file may assume either exists. This matches what the seed sets.
  await db
    .update(usersTable)
    .set({ isAdmin: false })
    .where(eq(usersTable.email, TEST_USER_B.email));
  await db.update(usersTable).set({ isAdmin: true }).where(eq(usersTable.email, TEST_USER_A.email));

  await db
    .insert(usersTable)
    .values({ name: THREAD_USER.name, email: THREAD_USER.email })
    .onConflictDoNothing();

  ownAuthors = await Promise.all(
    [TEST_USER_A, TEST_USER_B, THREAD_USER].map(({ email }) => userId(email)),
  );
});

afterAll(async () => {
  // `afterEach` has already removed this user's comments, and their notifications with them.
  await db.delete(usersTable).where(eq(usersTable.email, THREAD_USER.email));
});

beforeEach(async () => {
  watermark = await maxCommentId();
  signInAs(undefined);
});

afterEach(async () => {
  // Ids are identity-generated and monotonic, so this file's users' rows above it are this test's.
  // Deleting a root cascades to its replies and to any reports filed against it.
  await db
    .delete(commentsTable)
    .where(and(gt(commentsTable.id, watermark), inArray(commentsTable.author, ownAuthors)));
  signInAs(undefined);
});

// ---------------------------------------------------------------------------
// fetchComments
// ---------------------------------------------------------------------------

describe("fetchComments", () => {
  test("returns a thread to an anonymous reader", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "public root");
    await insertComment(SUBJECT, TEST_USER_B.email, "public reply", root);

    const comments = expectOk(await fetchComments(SUBJECT));

    expect(comments.map((c) => c.body)).toEqual(["public root", "public reply"]);
    expect(comments.some((c) => c.parentId !== null)).toBe(true);
  });

  test("never includes the author's email", async () => {
    await insertComment(SUBJECT, TEST_USER_A.email, "hello");

    const comments = expectOk(await fetchComments(SUBJECT));
    expect(JSON.stringify(comments)).not.toContain(TEST_USER_A.email);
    expect(comments[0].authorDisplayName).toBe(TEST_USER_A.name);
  });

  test("returns comments oldest first, roots and replies together", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "first");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "second", root);

    const comments = expectOk(await fetchComments(SUBJECT));
    expect(comments.map((c) => c.id)).toEqual([root, reply]);
    expect(comments[1].parentId).toBe(root);
  });

  test("returns only the requested subject's comments", async () => {
    await insertComment(SUBJECT, TEST_USER_A.email, "on overview");
    await insertComment(OTHER_SUBJECT, TEST_USER_A.email, "on science");

    const comments = expectOk(await fetchComments(SUBJECT));
    expect(comments.map((c) => c.body)).toEqual(["on overview"]);
  });

  test("returns a tombstoned root with an empty body and its deletion named", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "to be deleted");
    await insertComment(SUBJECT, TEST_USER_B.email, "keeps it alive", root);

    signInAs(TEST_USER_A.email);
    await deleteComment(root);

    const comments = expectOk(await fetchComments(SUBJECT));
    const tombstone = comments.find((c) => c.id === root);
    expect(tombstone).toMatchObject({ body: "", deletion: CommentDeletion.Author });
  });

  test.each([
    ["an unknown key", { type: CommentSubjectType.Docs, key: "no-such-page" }],
    ["a forged type", { type: "recipe", key: "overview" }],
    ["a path traversal attempt", { type: CommentSubjectType.Docs, key: "../../etc/passwd" }],
    ["an empty key", { type: CommentSubjectType.Docs, key: "" }],
    [
      "an unknown Reference chapter",
      { type: CommentSubjectType.Docs, key: "reference/no-such-chapter" },
    ],
    [
      "the Reference's index, which mounts no thread",
      { type: CommentSubjectType.Docs, key: "reference" },
    ],
    [
      "a Reference chapter under another type",
      { type: CommentSubjectType.Blog, key: "reference/dairy" },
    ],
  ])("refuses %s", async (_label, subject) => {
    expectRefused(await fetchComments(subject as CommentSubject), CommentError.BadSubject);
  });
});

// ---------------------------------------------------------------------------
// postComment
// ---------------------------------------------------------------------------

describe("postComment", () => {
  test("stores a comment authored by the signed-in user", async () => {
    signInAs(TEST_USER_A.email);

    const result = await postComment(SUBJECT, "A fresh comment");
    expect(result.ok).toBe(true);

    const stored = await readComment(result.ok ? result.value.id : 0);
    expect(stored.author).toBe(await userId(TEST_USER_A.email));
    expect(stored.body).toBe("A fresh comment");
    expect(stored.parentId).toBeNull();
    expect(stored.updatedAt).toBeNull();
  });

  test("trims the body before storing it", async () => {
    signInAs(TEST_USER_A.email);

    const result = await postComment(SUBJECT, "   padded   ");
    expect(result.ok && result.value.body).toBe("padded");
  });

  // Served from the crate's package rather than `content/docs`, yet a docs page all the same
  test("stores a comment on a Reference chapter", async () => {
    const chapter: CommentSubject = {
      type: CommentSubjectType.Docs,
      key: "reference/sweeteners/sugars",
    };
    signInAs(TEST_USER_A.email);

    expect((await postComment(chapter, "On sugars")).ok).toBe(true);
    expect(expectOk(await fetchComments(chapter)).map((c) => c.body)).toEqual(["On sugars"]);
  });

  test("rejects an anonymous post", async () => {
    expect(await postComment(SUBJECT, "sneaky")).toEqual({
      ok: false,
      error: DataError.Unauthenticated,
    });
  });

  test("rejects an empty body", async () => {
    signInAs(TEST_USER_A.email);
    expect(await postComment(SUBJECT, "   ")).toEqual({ ok: false, error: CommentError.Empty });
  });

  test("rejects a body over the character cap", async () => {
    signInAs(TEST_USER_A.email);
    const result = await postComment(SUBJECT, "x".repeat(MAX_COMMENT_BODY_CHARS + 1));
    expect(result).toEqual({ ok: false, error: CommentError.TooLong });
  });

  test.each([
    ["an unknown key", { type: CommentSubjectType.Docs, key: "no-such-page" }],
    ["a forged type", { type: "recipe", key: "overview" }],
  ])("rejects %s", async (_label, subject) => {
    signInAs(TEST_USER_A.email);
    expect(await postComment(subject as CommentSubject, "hi")).toEqual({
      ok: false,
      error: CommentError.BadSubject,
    });
  });

  test("stores a reply against its root", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    signInAs(TEST_USER_B.email);

    const result = await postComment(SUBJECT, "a reply", root);
    expect(result.ok).toBe(true);
    expect(result.ok && result.value.parentId).toBe(root);
  });

  test("rejects a reply to a reply, capping threading at one level", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    signInAs(TEST_USER_A.email);
    expect(await postComment(SUBJECT, "reply to a reply", reply)).toEqual({
      ok: false,
      error: DataError.NotFound,
    });
  });

  test("rejects a reply whose parent belongs to another subject", async () => {
    const elsewhere = await insertComment(OTHER_SUBJECT, TEST_USER_A.email, "on science");

    signInAs(TEST_USER_B.email);
    expect(await postComment(SUBJECT, "smuggled", elsewhere)).toEqual({
      ok: false,
      error: DataError.NotFound,
    });
  });

  test("rejects a reply to a comment that does not exist", async () => {
    signInAs(TEST_USER_A.email);
    expect(await postComment(SUBJECT, "orphan", 2_000_000_000)).toEqual({
      ok: false,
      error: DataError.NotFound,
    });
  });

  test("refuses the post that would exceed the rate limit", async () => {
    signInAs(TEST_USER_B.email);

    for (let i = 0; i < COMMENT_RATE_LIMIT; i++) {
      expect((await postComment(SUBJECT, `comment ${i}`)).ok).toBe(true);
    }
    expect(await postComment(SUBJECT, "one too many")).toEqual({
      ok: false,
      error: CommentError.RateLimited,
    });
  });

  test("rate-limits per author, not globally", async () => {
    signInAs(TEST_USER_B.email);
    for (let i = 0; i < COMMENT_RATE_LIMIT; i++) await postComment(SUBJECT, `comment ${i}`);

    signInAs(TEST_USER_A.email);
    expect((await postComment(SUBJECT, "unaffected")).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// editComment
// ---------------------------------------------------------------------------

describe("editComment", () => {
  test("rewrites the body and stamps updated_at", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "before");
    signInAs(TEST_USER_A.email);

    const result = await editComment(id, "after");
    expect(result.ok && result.value.body).toBe("after");
    expect(result.ok && result.value.updatedAt).toBeDefined();

    const stored = await readComment(id);
    expect(stored.body).toBe("after");
    expect(stored.updatedAt).not.toBeNull();
  });

  test("rejects an anonymous edit", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "before");
    expect(await editComment(id, "after")).toEqual({ ok: false, error: DataError.Unauthenticated });
    expect((await readComment(id)).body).toBe("before");
  });

  test("refuses to let one user edit another's comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "A's words");
    signInAs(TEST_USER_B.email);

    expect(await editComment(id, "B's words")).toEqual({ ok: false, error: DataError.Forbidden });
    expect((await readComment(id)).body).toBe("A's words");
  });

  test("refuses an admin editing someone else's comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "B's words");
    signInAs(TEST_USER_A.email);

    expect(await editComment(id, "rewritten")).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test("rejects an edit that empties the body", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "before");
    signInAs(TEST_USER_A.email);

    expect(await editComment(id, "  ")).toEqual({ ok: false, error: CommentError.Empty });
    expect((await readComment(id)).body).toBe("before");
  });

  test("rejects an edit over the character cap", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "before");
    signInAs(TEST_USER_A.email);

    expect(await editComment(id, "x".repeat(MAX_COMMENT_BODY_CHARS + 1))).toEqual({
      ok: false,
      error: CommentError.TooLong,
    });
  });

  test("rejects an edit to a tombstoned comment", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    signInAs(TEST_USER_A.email);
    await deleteComment(root);

    expect(await editComment(root, "back from the dead")).toEqual({
      ok: false,
      error: CommentError.Deleted,
    });
  });

  test("rejects an edit to a comment that does not exist", async () => {
    signInAs(TEST_USER_A.email);
    expect(await editComment(2_000_000_000, "hello")).toEqual({
      ok: false,
      error: DataError.NotFound,
    });
  });
});

// ---------------------------------------------------------------------------
// deleteComment
// ---------------------------------------------------------------------------

describe("deleteComment", () => {
  test("hard-deletes a root with no replies", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "alone");
    signInAs(TEST_USER_A.email);

    expect(await deleteComment(id)).toEqual({ ok: true, value: { tombstoned: false } });
    expect(await readComment(id)).toBeUndefined();
  });

  test("tombstones a root with replies and blanks its body", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "the original text");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "a reply", root);
    signInAs(TEST_USER_A.email);

    expect(await deleteComment(root)).toEqual({ ok: true, value: { tombstoned: true } });

    const stored = await readComment(root);
    expect(stored.body).toBe("");
    expect(stored.deletedAt).not.toBeNull();
    expect(await readComment(reply)).toBeDefined();
  });

  test("tombstones a reply and blanks its body, leaving its root alone", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "the original text", root);
    signInAs(TEST_USER_B.email);

    expect(await deleteComment(reply)).toEqual({ ok: true, value: { tombstoned: true } });

    const stored = await readComment(reply);
    expect(stored.body).toBe("");
    expect(stored.deletedAt).not.toBeNull();
    expect((await readComment(root)).body).toBe("root");
  });

  test("tombstones a reply even when it is the only one, keeping the sequence intact", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const first = await insertComment(SUBJECT, TEST_USER_B.email, "first", root);
    await insertComment(SUBJECT, TEST_USER_A.email, "second", root);
    signInAs(TEST_USER_B.email);

    await deleteComment(first);

    // The middle of a thread reads correctly only if the removed reply still occupies its slot.
    const comments = expectOk(await fetchComments(SUBJECT));
    expect(comments.map((c) => c.body)).toEqual(["root", "", "second"]);
    expect(comments.map((c) => c.deletion)).toEqual([undefined, CommentDeletion.Author, undefined]);
  });

  test("keeps a root tombstoned while a tombstoned reply still hangs off it", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_B.email);
    await deleteComment(reply);

    // The reply survives as a tombstone, so the root is still holding a thread together.
    signInAs(TEST_USER_A.email);
    expect(await deleteComment(root)).toEqual({ ok: true, value: { tombstoned: true } });
    expect(await readComment(root)).toBeDefined();
    expect(await readComment(reply)).toBeDefined();
  });

  test("rejects an anonymous delete", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "safe");
    expect(await deleteComment(id)).toEqual({ ok: false, error: DataError.Unauthenticated });
    expect(await readComment(id)).toBeDefined();
  });

  test("refuses to let one user delete another's comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "A's words");
    signInAs(TEST_USER_B.email);

    expect(await deleteComment(id)).toEqual({ ok: false, error: DataError.Forbidden });
    expect(await readComment(id)).toBeDefined();
  });

  test("lets an admin delete anyone's comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "B's words");
    signInAs(TEST_USER_A.email);

    expect(await deleteComment(id)).toEqual({ ok: true, value: { tombstoned: false } });
    expect(await readComment(id)).toBeUndefined();
  });

  test("marks an admin's delete of another's comment as a moderator removal", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);

    await deleteComment(root);

    const comments = expectOk(await fetchComments(SUBJECT));
    expect(comments.find((c) => c.id === root)).toMatchObject({
      deletion: CommentDeletion.Moderator,
    });
  });

  // Admin-ness is not what makes a removal moderation; acting on someone else's comment is.
  test("marks an admin's delete of their own comment as a withdrawal", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);

    await deleteComment(root);

    const comments = expectOk(await fetchComments(SUBJECT));
    expect(comments.find((c) => c.id === root)).toMatchObject({ deletion: CommentDeletion.Author });
  });

  test("closes the open reports on a comment a moderator removes", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);
    await reportComment(root, "spam");

    await deleteComment(root);

    const [report] = await openReportsFor(root);
    expect(report).toBeUndefined();
  });

  // A withdrawal is not moderation, so the report stays open for an admin to judge — the replies
  // it was holding up are still there, and purging them is a decision only they can take.
  test("leaves the reports open when the author withdraws the comment", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, TEST_USER_A.email, "reply", root);
    signInAs(TEST_USER_A.email);
    await reportComment(root, "spam");

    signInAs(TEST_USER_B.email);
    await deleteComment(root);

    expect(await openReportsFor(root)).toHaveLength(1);
  });

  test("rejects a delete of a comment that does not exist", async () => {
    signInAs(TEST_USER_A.email);
    expect(await deleteComment(2_000_000_000)).toEqual({ ok: false, error: DataError.NotFound });
  });

  test("refuses a second delete and leaves the original timestamp alone", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);
    await deleteComment(root);
    const firstStamp = (await readComment(root)).deletedAt;

    expect(await deleteComment(root)).toEqual({ ok: false, error: CommentError.Deleted });
    expect((await readComment(root)).deletedAt).toEqual(firstStamp);
  });

  test("refuses an admin a second delete too, deletion being final for everyone", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_B.email);
    await deleteComment(root);

    signInAs(TEST_USER_A.email);
    expect(await deleteComment(root)).toEqual({ ok: false, error: CommentError.Deleted });
  });

  // No action reaches this: a root with replies always tombstones. Pinned at the schema level
  // because it is what a hard purge would rely on, and what `afterEach` cleans up through.
  test("removing a root row takes its replies with it, through the self-referencing cascade", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    await db.delete(commentsTable).where(eq(commentsTable.id, root));
    expect(await readComment(reply)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// purgeComment
// ---------------------------------------------------------------------------

describe("purgeComment", () => {
  test("rejects an anonymous purge", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "safe");
    expect(await purgeComment(id)).toEqual({ ok: false, error: DataError.Forbidden });
    expect(await readComment(id)).toBeDefined();
  });

  test("rejects a purge by a signed-in non-admin, even of their own comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "B's words");
    signInAs(TEST_USER_B.email);

    expect(await purgeComment(id)).toEqual({ ok: false, error: DataError.Forbidden });
    expect(await readComment(id)).toBeDefined();
  });

  test("removes a root and its replies, reporting the total", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const first = await insertComment(SUBJECT, TEST_USER_B.email, "first", root);
    const second = await insertComment(SUBJECT, TEST_USER_B.email, "second", root);
    signInAs(TEST_USER_A.email);

    expect(await purgeComment(root)).toEqual({ ok: true, value: { purged: 3 } });
    expect(await readComment(root)).toBeUndefined();
    expect(await readComment(first)).toBeUndefined();
    expect(await readComment(second)).toBeUndefined();
  });

  test("clears a thread that tombstones alone could never remove", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    // Both participants delete their own; the thread survives as two tombstones and is now beyond
    // their reach, `deleteComment` being final. This is the case purging exists for.
    signInAs(TEST_USER_B.email);
    await deleteComment(reply);
    signInAs(TEST_USER_A.email);
    await deleteComment(root);
    expect(await deleteComment(root)).toEqual({ ok: false, error: CommentError.Deleted });

    expect(await purgeComment(root)).toEqual({ ok: true, value: { purged: 2 } });
    expect(expectOk(await fetchComments(SUBJECT))).toEqual([]);
  });

  test("removes a reply on its own, leaving the rest of the thread standing", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);

    expect(await purgeComment(reply)).toEqual({ ok: true, value: { purged: 1 } });
    expect(await readComment(reply)).toBeUndefined();
    expect((await readComment(root)).body).toBe("root");
  });

  test("takes the reports filed against a purged comment with it", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_A.email);
    await reportComment(id, "needs a look");
    expect(expectOk(await fetchOpenReports()).some((r) => r.commentId === id)).toBe(true);

    await purgeComment(id);
    expect(expectOk(await fetchOpenReports()).some((r) => r.commentId === id)).toBe(false);
  });

  test("rejects a purge of a comment that does not exist", async () => {
    signInAs(TEST_USER_A.email);
    expect(await purgeComment(2_000_000_000)).toEqual({ ok: false, error: DataError.NotFound });
  });
});

// ---------------------------------------------------------------------------
// reportComment
// ---------------------------------------------------------------------------

describe("reportComment", () => {
  /** Reports filed against one comment, newest state included. */
  async function reportsFor(commentId: number) {
    return db
      .select()
      .from(commentReportsTable)
      .where(eq(commentReportsTable.commentId, commentId));
  }

  test("records a report with its reason", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    signInAs(TEST_USER_B.email);

    expect(await reportComment(id, "spam")).toEqual({ ok: true, value: null });

    const [report] = await reportsFor(id);
    expect(report.reporter).toBe(await userId(TEST_USER_B.email));
    expect(report.reason).toBe("spam");
    expect(report.resolvedAt).toBeNull();
  });

  test("stores a null reason when none is given", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    signInAs(TEST_USER_B.email);
    await reportComment(id);

    expect((await reportsFor(id))[0].reason).toBeNull();
  });

  test("stores a null reason for a whitespace-only one", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    signInAs(TEST_USER_B.email);
    await reportComment(id, "   ");

    expect((await reportsFor(id))[0].reason).toBeNull();
  });

  test("dedupes a repeat report from the same user", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    signInAs(TEST_USER_B.email);

    await reportComment(id, "first");
    expect(await reportComment(id, "second")).toEqual({ ok: true, value: null });

    const reports = await reportsFor(id);
    expect(reports).toHaveLength(1);
    expect(reports[0].reason).toBe("first");
  });

  test("keeps reports from different users separate", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");

    signInAs(TEST_USER_B.email);
    await reportComment(id, "from B");
    signInAs(TEST_USER_A.email);
    await reportComment(id, "from A");

    expect(await reportsFor(id)).toHaveLength(2);
  });

  test("rejects an anonymous report", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    expect(await reportComment(id)).toEqual({ ok: false, error: DataError.Unauthenticated });
    expect(await reportsFor(id)).toHaveLength(0);
  });

  test("rejects a report against a comment that does not exist", async () => {
    signInAs(TEST_USER_B.email);
    expect(await reportComment(2_000_000_000)).toEqual({ ok: false, error: DataError.NotFound });
  });

  test("rejects a report against a tombstone, whose text is already gone", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
    signInAs(TEST_USER_A.email);
    await deleteComment(root);

    signInAs(TEST_USER_B.email);
    expect(await reportComment(root, "spam")).toEqual({ ok: false, error: CommentError.Deleted });
    expect(await reportsFor(root)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// fetchOpenReports / fetchAllComments / fetchLatestComments / resolveReport
// ---------------------------------------------------------------------------

describe("fetchOpenReports", () => {
  test("refuses an anonymous reader", async () => {
    expectRefused(await fetchOpenReports(), DataError.Forbidden);
  });

  test("refuses a signed-in non-admin", async () => {
    signInAs(TEST_USER_B.email);
    expectRefused(await fetchOpenReports(), DataError.Forbidden);
  });

  test("returns the open report with its reporter and reported comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_A.email);
    await reportComment(id, "needs a look");

    const reports = expectOk(await fetchOpenReports());
    const found = reports.find((r) => r.commentId === id);

    expect(found).toBeDefined();
    expect(found!.reporterDisplayName).toBe(TEST_USER_A.name);
    expect(found!.reason).toBe("needs a look");
    expect(found!.comment).toMatchObject({
      body: "reported text",
      authorDisplayName: TEST_USER_B.name,
      subjectType: SUBJECT.type,
      subjectKey: SUBJECT.key,
    });
  });

  test("never includes an email", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_A.email);
    await reportComment(id);

    const reports = expectOk(await fetchOpenReports());
    expect(JSON.stringify(reports)).not.toContain(TEST_USER_B.email);
  });

  test("omits a resolved report", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_A.email);
    await reportComment(id);
    await resolveReport(id, await userId(TEST_USER_A.email));

    const reports = expectOk(await fetchOpenReports());
    expect(reports.some((r) => r.commentId === id)).toBe(false);
  });
});

describe("fetchAllComments", () => {
  /** Insert `count` comments, returning their ids newest first, as the list has them. */
  async function insertMany(count: number): Promise<number[]> {
    const author = await userId(TEST_USER_B.email);
    const rows = await db
      .insert(commentsTable)
      .values(
        Array.from({ length: count }, (_, i) => ({
          subjectType: SUBJECT.type,
          subjectKey: SUBJECT.key,
          author,
          body: `comment ${i}`,
        })),
      )
      .returning();
    return rows.map((row) => row.id).sort((a, b) => b - a);
  }

  /** One page of the list, as its ids and what the next page is asked for with. */
  async function fetchIds(before?: number) {
    const { comments, next } = expectOk(await fetchAllComments(NO_COMMENT_FILTER, before));
    return { ids: comments.map((c) => c.id), next };
  }

  test("refuses an anonymous reader", async () => {
    expectRefused(await fetchAllComments(), DataError.Forbidden);
  });

  test("refuses a signed-in non-admin", async () => {
    signInAs(TEST_USER_B.email);
    expectRefused(await fetchAllComments(), DataError.Forbidden);
  });

  test("lists every subject's comments newest first, naming what each is on", async () => {
    await insertComment(SUBJECT, TEST_USER_A.email, "on overview");
    await insertComment(
      { type: CommentSubjectType.Blog, key: "welcome" },
      TEST_USER_B.email,
      "on the blog",
    );

    signInAs(TEST_USER_A.email);
    const { comments } = expectOk(await fetchAllComments());

    expect(comments.slice(0, 2)).toMatchObject([
      {
        body: "on the blog",
        authorDisplayName: TEST_USER_B.name,
        subjectType: CommentSubjectType.Blog,
        subjectKey: "welcome",
      },
      {
        body: "on overview",
        authorDisplayName: TEST_USER_A.name,
        subjectType: SUBJECT.type,
        subjectKey: SUBJECT.key,
      },
    ]);
  });

  test("names who a reply answers, and no one for a root", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    signInAs(TEST_USER_A.email);
    const [reply, answered] = expectOk(await fetchAllComments()).comments;

    expect(reply).toMatchObject({ parentId: root, replyTo: TEST_USER_A.name });
    expect(answered.id).toBe(root);
    expect(answered).not.toHaveProperty("replyTo");
  });

  test("keeps a tombstone in the list, with its deletion named", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    const reply = await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    signInAs(TEST_USER_A.email);
    await deleteComment(reply);

    const [newest] = expectOk(await fetchAllComments()).comments;
    expect(newest).toMatchObject({ id: reply, body: "", deletion: CommentDeletion.Moderator });
  });

  test("marks a comment as reported while a report on it is open", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported twice");
    const reporters = [await userId(TEST_USER_A.email), await userId(TEST_USER_B.email)];
    await db
      .insert(commentReportsTable)
      .values(reporters.map((reporter) => ({ commentId: id, reporter })));
    await insertComment(SUBJECT, TEST_USER_B.email, "never reported");

    signInAs(TEST_USER_A.email);
    const newestTwo = async () =>
      expectOk(await fetchAllComments())
        .comments.slice(0, 2)
        .map(({ body, reported }) => ({ body, reported }));

    const unreported = { body: "never reported", reported: false };
    expect(await newestTwo()).toEqual([unreported, { body: "reported twice", reported: true }]);

    await resolveReport(id, reporters[0]);
    expect(await newestTwo()).toEqual([unreported, { body: "reported twice", reported: true }]);

    await resolveReport(id, reporters[1]);
    expect(await newestTwo()).toEqual([unreported, { body: "reported twice", reported: false }]);
  });

  test("never includes an email", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);

    signInAs(TEST_USER_A.email);
    const list = JSON.stringify(expectOk(await fetchAllComments()));
    expect(list).not.toContain(TEST_USER_A.email);
    expect(list).not.toContain(TEST_USER_B.email);
  });

  test("reaches every comment once, page by page", async () => {
    await insertMany(2 * COMMENTS_PAGE_SIZE);
    const all = await db
      .select({ id: commentsTable.id })
      .from(commentsTable)
      .orderBy(desc(commentsTable.id));

    signInAs(TEST_USER_A.email);
    const pages = [await fetchIds()];
    for (let next = pages[0].next; next !== undefined; next = pages[pages.length - 1].next) {
      pages.push(await fetchIds(next));
    }

    expect(pages.flatMap((page) => page.ids)).toEqual(all.map((row) => row.id));
    expect(pages.slice(0, -1).every((page) => page.ids.length === COMMENTS_PAGE_SIZE)).toBe(true);
  });

  test("offers no next page when the last one is exactly full", async () => {
    // Asked for from just above the oldest page's worth of comments, whatever else is stored.
    await insertMany(COMMENTS_PAGE_SIZE + 1);
    const oldest = await db
      .select({ id: commentsTable.id })
      .from(commentsTable)
      .orderBy(commentsTable.id)
      .limit(COMMENTS_PAGE_SIZE + 1);

    signInAs(TEST_USER_A.email);
    const page = await fetchIds(oldest[COMMENTS_PAGE_SIZE].id);
    expect(page.ids).toHaveLength(COMMENTS_PAGE_SIZE);
    expect(page.next).toBeUndefined();
  });

  test("carries on from the same place as comments come and go", async () => {
    const ids = await insertMany(COMMENTS_PAGE_SIZE + 2);
    signInAs(TEST_USER_A.email);

    const first = await fetchIds();
    expect(first).toEqual({
      ids: ids.slice(0, COMMENTS_PAGE_SIZE),
      next: ids[COMMENTS_PAGE_SIZE - 1],
    });

    await insertComment(SUBJECT, TEST_USER_B.email, "posted meanwhile");
    await purgeComment(first.next!);

    const second = await fetchIds(first.next);
    expect(second.ids.slice(0, 2)).toEqual(ids.slice(COMMENTS_PAGE_SIZE));
  });

  describe("filtered", () => {
    /** The first page of the comments that pass `filter`, signed in as the admin. */
    async function fetchFiltered(filter: Partial<CommentFilter>) {
      signInAs(TEST_USER_A.email);
      const page = expectOk(await fetchAllComments({ ...NO_COMMENT_FILTER, ...filter }));
      return { ...page, ids: page.comments.map((c) => c.id) };
    }

    /** Open a report on a comment, by the admin. */
    async function insertReport(commentId: number) {
      const reporter = await userId(TEST_USER_A.email);
      await db.insert(commentReportsTable).values({ commentId, reporter });
    }

    test("refuses a filter that is not one", async () => {
      signInAs(TEST_USER_A.email);
      const forged = { search: "", flags: ["pinned"] } as unknown as CommentFilter;
      expectRefused(await fetchAllComments(forged), DataError.Invalid);
    });

    test("searches the text in any case, taking a pattern's wildcards as they are", async () => {
      const match = await insertComment(SUBJECT, TEST_USER_B.email, "Churned at 100%_FAT\\, no?");
      await insertComment(SUBJECT, TEST_USER_B.email, "churned at 1000 xfat, no?");

      expect((await fetchFiltered({ search: "100%_fat\\" })).ids).toEqual([match]);
    });

    test("searches the author's name, which finds a tombstone too", async () => {
      await insertComment(SUBJECT, TEST_USER_A.email, "not theirs");
      const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
      const reply = await insertComment(SUBJECT, TEST_USER_A.email, "holds the root", root);
      signInAs(TEST_USER_A.email);
      await deleteComment(root);

      const { comments } = await fetchFiltered({ search: TEST_USER_B.name.toUpperCase() });
      expect(comments[0]).toMatchObject({ id: root, body: "" });
      expect(comments.map((c) => c.id)).not.toContain(reply);
      expect(comments.every((c) => c.authorDisplayName === TEST_USER_B.name)).toBe(true);
    });

    test("lists one section, or the comments with every mark asked for", async () => {
      const tag = "filter fixture";
      const root = await insertComment(SUBJECT, TEST_USER_B.email, tag);
      const reply = await insertComment(SUBJECT, TEST_USER_B.email, tag, root);
      const blog = await insertComment(
        { type: CommentSubjectType.Blog, key: "welcome" },
        TEST_USER_B.email,
        tag,
      );
      await insertReport(root);
      await insertReport(reply);
      await db
        .update(commentsTable)
        .set({ updatedAt: new Date() })
        .where(eq(commentsTable.id, root));

      const ids = async (filter: Partial<CommentFilter>) =>
        (await fetchFiltered({ search: tag, ...filter })).ids;
      expect(await ids({})).toEqual([blog, reply, root]);
      expect(await ids({ subjectType: CommentSubjectType.Blog })).toEqual([blog]);
      expect(await ids({ subjectType: CommentSubjectType.Docs })).toEqual([reply, root]);
      expect(await ids({ flags: [CommentFlag.Reported] })).toEqual([reply, root]);
      expect(await ids({ flags: [CommentFlag.Edited] })).toEqual([root]);
      expect(await ids({ flags: [CommentFlag.Reply, CommentFlag.Reported] })).toEqual([reply]);
      expect(await ids({ flags: [CommentFlag.Reply, CommentFlag.Edited] })).toEqual([]);

      await resolveReport(reply, await userId(TEST_USER_A.email));
      expect(await ids({ flags: [CommentFlag.Reported] })).toEqual([root]);
    });

    test("counts the matches by section and mark, beside the total", async () => {
      const tag = "count fixture";
      const root = await insertComment(SUBJECT, TEST_USER_B.email, tag);
      await insertComment(SUBJECT, TEST_USER_B.email, tag, root);
      await insertComment(
        { type: CommentSubjectType.Blog, key: "welcome" },
        TEST_USER_B.email,
        tag,
      );
      await insertReport(root);
      await insertComment(SUBJECT, TEST_USER_B.email, "not a match");

      const { total, ...counts } = (await fetchFiltered({ search: tag })).counts;
      expect(total).toBeGreaterThan(3);
      expect(counts).toEqual({
        matching: 3,
        subjects: { [CommentSubjectType.Blog]: 1, [CommentSubjectType.Docs]: 2 },
        flags: {
          [CommentFlag.Reported]: 1,
          [CommentFlag.Edited]: 0,
          [CommentFlag.Reply]: 1,
          [CommentFlag.Deleted]: 0,
        },
      });
      expect(
        (await fetchFiltered({ search: tag, flags: [CommentFlag.Reported] })).counts,
      ).toMatchObject({
        matching: 1,
        flags: { [CommentFlag.Reported]: 1, [CommentFlag.Reply]: 0 },
      });
    });

    test("counts a tombstone among the matches, and in the total", async () => {
      const author = { search: TEST_USER_B.name };
      const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
      await insertComment(SUBJECT, TEST_USER_B.email, "reply", root);
      const { counts: before } = await fetchFiltered(author);

      await deleteComment(root);
      expect((await fetchFiltered(author)).counts).toMatchObject({
        matching: before.matching,
        flags: { [CommentFlag.Deleted]: before.flags[CommentFlag.Deleted] + 1 },
      });

      const { counts } = await fetchFiltered({});
      expect(counts.matching).toBe(counts.total);
    });

    test("pages through the matches alone, saying how many are left", async () => {
      const ids = await insertMany(COMMENTS_PAGE_SIZE + 2);
      await insertComment(SUBJECT, TEST_USER_B.email, "in the way");

      const filter = { ...NO_COMMENT_FILTER, search: "comment " };
      const first = await fetchFiltered(filter);
      expect(first.ids).toEqual(ids.slice(0, COMMENTS_PAGE_SIZE));
      expect(first.left).toBe(first.counts.matching - COMMENTS_PAGE_SIZE);

      const second = expectOk(await fetchAllComments(filter, first.next));
      expect(second.comments.slice(0, 2).map((c) => c.id)).toEqual(ids.slice(COMMENTS_PAGE_SIZE));
      expect(second.counts).toEqual(first.counts);
    });

    test("finds nothing without failing", async () => {
      const page = await fetchFiltered({ search: "no comment says this" });
      expect(page).toMatchObject({ comments: [], counts: { matching: 0 }, left: 0 });
      expect(page).not.toHaveProperty("next");
    });
  });
});

describe("fetchLatestComments", () => {
  test("refuses anyone but an admin", async () => {
    expectRefused(await fetchLatestComments(), DataError.Forbidden);

    signInAs(TEST_USER_B.email);
    expectRefused(await fetchLatestComments(), DataError.Forbidden);
  });

  test("lists the newest few alone, newest first", async () => {
    const ids: number[] = [];
    for (let i = 0; i <= LATEST_COMMENTS; i++) {
      ids.unshift(await insertComment(SUBJECT, TEST_USER_B.email, `comment ${i}`));
    }

    signInAs(TEST_USER_A.email);
    const latest = expectOk(await fetchLatestComments());
    expect(latest.map((c) => c.id)).toEqual(ids.slice(0, LATEST_COMMENTS));
  });

  test("reaches past deleted comments, however many are newer", async () => {
    const author = await userId(TEST_USER_B.email);
    const ids: number[] = [];
    for (let i = 0; i < LATEST_COMMENTS; i++) {
      ids.unshift(await insertComment(SUBJECT, TEST_USER_B.email, `comment ${i}`));
    }
    // More of them than the full list reads at a time.
    await db
      .insert(commentsTable)
      .values(
        Array.from({ length: COMMENTS_PAGE_SIZE + 1 }, () => ({
          subjectType: SUBJECT.type,
          subjectKey: SUBJECT.key,
          author,
          body: "",
          deletedAt: new Date(),
          deletedBy: author,
        })),
      );

    signInAs(TEST_USER_A.email);
    const latest = expectOk(await fetchLatestComments());
    expect(latest.map((c) => c.id)).toEqual(ids);
  });
});

describe("resolveReport", () => {
  test("stamps resolved_at without touching the comment", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_B.email);
    await reportComment(id);

    const reporter = await userId(TEST_USER_B.email);
    signInAs(TEST_USER_A.email);
    expect(await resolveReport(id, reporter)).toEqual({ ok: true, value: null });

    const [report] = await db
      .select()
      .from(commentReportsTable)
      .where(
        and(eq(commentReportsTable.commentId, id), eq(commentReportsTable.reporter, reporter)),
      );
    expect(report.resolvedAt).not.toBeNull();
    expect((await readComment(id)).body).toBe("reported text");
  });

  test("rejects an anonymous resolve", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "reported text");
    signInAs(TEST_USER_B.email);
    await reportComment(id);
    const reporter = await userId(TEST_USER_B.email);

    signInAs(undefined);
    expect(await resolveReport(id, reporter)).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test("rejects a resolve by a non-admin", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "reported text");
    signInAs(TEST_USER_B.email);
    await reportComment(id);

    expect(await resolveReport(id, await userId(TEST_USER_B.email))).toEqual({
      ok: false,
      error: DataError.Forbidden,
    });
  });

  test("reports not-found for a report that does not exist", async () => {
    signInAs(TEST_USER_A.email);
    expect(await resolveReport(2_000_000_000, 1)).toEqual({ ok: false, error: DataError.NotFound });
  });
});

// ---------------------------------------------------------------------------
// Notifications the comment actions write
// ---------------------------------------------------------------------------

describe("notifications", () => {
  /** Every notification about a comment, as `[recipient email, kind]`, sorted for comparison. */
  async function notificationsFor(commentId: number) {
    const rows = await db
      .select({ email: usersTable.email, kind: commentNotificationsTable.kind })
      .from(commentNotificationsTable)
      .innerJoin(usersTable, eq(usersTable.id, commentNotificationsTable.recipient))
      .where(eq(commentNotificationsTable.commentId, commentId));
    return rows.map(({ email, kind }) => [email, kind]).sort();
  }

  /** The one notification a user has about a comment, of the given kind. */
  async function notificationOf(email: string, kind: CommentNotificationKind, commentId: number) {
    const [row] = await db
      .select()
      .from(commentNotificationsTable)
      .where(
        and(
          eq(commentNotificationsTable.recipient, await userId(email)),
          eq(commentNotificationsTable.kind, kind),
          eq(commentNotificationsTable.commentId, commentId),
        ),
      );
    return row;
  }

  test("a new root comment notifies only the admins", async () => {
    signInAs(TEST_USER_B.email);
    const { id } = expectOk(await postComment(SUBJECT, "first!"));

    expect(await notificationsFor(id)).toEqual([
      [TEST_USER_A.email, CommentNotificationKind.Comment],
    ]);
  });

  test("no one is notified of their own comment, admins included", async () => {
    signInAs(TEST_USER_A.email);
    const { id } = expectOk(await postComment(SUBJECT, "an admin's comment"));

    expect(await notificationsFor(id)).toEqual([]);
  });

  test("a reply notifies the root's author, once, as a reply", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_A.email, "root");
    signInAs(TEST_USER_B.email);
    const { id } = expectOk(await postComment(SUBJECT, "a reply", root));

    // A is both the root's author and an admin; the reply outranks the admin's notice.
    expect(await notificationsFor(id)).toEqual([
      [TEST_USER_A.email, CommentNotificationKind.Reply],
    ]);
  });

  test("a reply notifies the thread's other participants", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, THREAD_USER.email, "joining in", root);

    signInAs(TEST_USER_A.email);
    const { id } = expectOk(await postComment(SUBJECT, "me too", root));

    expect(await notificationsFor(id)).toEqual([
      [TEST_USER_B.email, CommentNotificationKind.Reply],
      [THREAD_USER.email, CommentNotificationKind.Thread],
    ]);
  });

  test("a participant replying again is not told about their own reply", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    await insertComment(SUBJECT, THREAD_USER.email, "joining in", root);

    signInAs(THREAD_USER.email);
    const { id } = expectOk(await postComment(SUBJECT, "and another thing", root));

    expect(await notificationsFor(id)).toEqual([
      [TEST_USER_A.email, CommentNotificationKind.Comment],
      [TEST_USER_B.email, CommentNotificationKind.Reply],
    ]);
  });

  test("someone whose reply was deleted is no longer a participant", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    const left = await insertComment(SUBJECT, THREAD_USER.email, "joining in", root);
    signInAs(THREAD_USER.email);
    await deleteComment(left);

    signInAs(TEST_USER_A.email);
    const { id } = expectOk(await postComment(SUBJECT, "anyone?", root));

    expect(await notificationsFor(id)).toEqual([
      [TEST_USER_B.email, CommentNotificationKind.Reply],
    ]);
  });

  test("a refused post notifies no one", async () => {
    signInAs(TEST_USER_B.email);
    const byB = eq(commentNotificationsTable.actor, await userId(TEST_USER_B.email));
    const before = await db.select().from(commentNotificationsTable).where(byB);
    expectRefused(await postComment(SUBJECT, "   "), CommentError.Empty);

    expect(await db.select().from(commentNotificationsTable).where(byB)).toHaveLength(
      before.length,
    );
  });

  test("deleting a comment outright takes its notifications with it", async () => {
    signInAs(TEST_USER_B.email);
    const { id } = expectOk(await postComment(SUBJECT, "regrets"));
    await deleteComment(id);

    expect(await notificationsFor(id)).toEqual([]);
  });

  test("a report notifies every admin but the reporter", async () => {
    const id = await insertComment(SUBJECT, THREAD_USER.email, "questionable");
    signInAs(TEST_USER_B.email);
    await reportComment(id, "spam");

    const row = await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, id);
    expect(row).toMatchObject({ actor: await userId(TEST_USER_B.email), readAt: null });

    const reported = await insertComment(SUBJECT, THREAD_USER.email, "questionable too");
    signInAs(TEST_USER_A.email);
    await reportComment(reported);
    expect(
      await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, reported),
    ).toBeUndefined();
  });

  test("a repeated report leaves a read notification read", async () => {
    const id = await insertComment(SUBJECT, THREAD_USER.email, "questionable");
    signInAs(TEST_USER_B.email);
    await reportComment(id);
    await db
      .update(commentNotificationsTable)
      .set({ readAt: sql`now()` })
      .where(eq(commentNotificationsTable.commentId, id));

    await reportComment(id);

    expect(
      (await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, id)).readAt,
    ).not.toBeNull();
  });

  test("a second reporter brings a read notification back, naming them", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_B.email, "questionable");
    signInAs(THREAD_USER.email);
    await reportComment(id);
    await db
      .update(commentNotificationsTable)
      .set({ readAt: sql`now()` })
      .where(eq(commentNotificationsTable.commentId, id));

    signInAs(TEST_USER_B.email);
    await reportComment(id);

    const reportRows = await db
      .select()
      .from(commentNotificationsTable)
      .where(
        and(
          eq(commentNotificationsTable.commentId, id),
          eq(commentNotificationsTable.kind, CommentNotificationKind.Report),
        ),
      );
    expect(reportRows).toHaveLength(1);
    expect(reportRows[0]).toMatchObject({ actor: await userId(TEST_USER_B.email), readAt: null });
  });

  test("resolving the last open report marks the admins' notification read", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "questionable");
    signInAs(TEST_USER_B.email);
    await reportComment(id);
    signInAs(THREAD_USER.email);
    await reportComment(id);
    // The author is the only admin, and reports from others still reach them.
    expect(
      (await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, id)).readAt,
    ).toBeNull();

    signInAs(TEST_USER_A.email);
    await resolveReport(id, await userId(TEST_USER_B.email));
    expect(
      (await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, id)).readAt,
    ).toBeNull();

    await resolveReport(id, await userId(THREAD_USER.email));
    expect(
      (await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, id)).readAt,
    ).not.toBeNull();
  });

  test("a moderator's removal marks the admins' report notification read", async () => {
    const root = await insertComment(SUBJECT, TEST_USER_B.email, "root");
    const reply = await insertComment(SUBJECT, THREAD_USER.email, "questionable", root);
    signInAs(TEST_USER_B.email);
    await reportComment(reply);

    signInAs(TEST_USER_A.email);
    await deleteComment(reply);

    expect(
      (await notificationOf(TEST_USER_A.email, CommentNotificationKind.Report, reply)).readAt,
    ).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Cross-cutting: no mutating action trusts the client for identity
// ---------------------------------------------------------------------------

describe("unauthenticated requests", () => {
  test("every mutating action refuses without a session", async () => {
    const id = await insertComment(SUBJECT, TEST_USER_A.email, "untouched");

    const results = await Promise.all([
      postComment(SUBJECT, "nope"),
      editComment(id, "nope"),
      deleteComment(id),
      purgeComment(id),
      reportComment(id),
      resolveReport(id, 1),
    ]);

    expect(results.every((r) => !r.ok)).toBe(true);
    expect((await readComment(id)).body).toBe("untouched");
  });

  test("a session for an email with no user row is not a session", async () => {
    signInAs("nobody@sci-cream.ca");
    expect(await postComment(SUBJECT, "ghost")).toEqual({
      ok: false,
      error: DataError.Unauthenticated,
    });
  });
});
