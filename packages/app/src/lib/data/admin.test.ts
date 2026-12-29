import { afterEach, describe, expect, test, vi } from "vitest";
import { eq, sql, TransactionRollbackError } from "drizzle-orm";

/**
 * Integration tests for the admin console's actions, against a real Postgres.
 *
 * The totals span every user, and other test files write to the same tables while these run. So
 * each test runs in a transaction that sees none of their writes, and that is rolled back, taking
 * the test's own rows with it. The actions join it through `db.select`, which is all they call.
 */

/** Who `auth()` reports as signed in; `undefined` is an anonymous request. */
const session = vi.hoisted(() => ({ email: undefined as string | undefined }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(() => Promise.resolve(session.email ? { user: { email: session.email } } : null)),
}));

const { fetchAdminTotals, fetchNewPerWeek, fetchOpenReportCount, fetchRecentSignUps } =
  await import("@/lib/data/admin");
const { CHART_WEEKS, NEW_WINDOW_DAYS, RECENT_SIGN_UPS } = await import("@/lib/admin");
const { CommentSubjectType } = await import("@/lib/comments/subject");
const { DataError } = await import("@/lib/result");
const {
  batchesTable,
  commentReportsTable,
  commentsTable,
  ingredientsTable,
  recipesTable,
  recipeVersionsTable,
  usersTable,
} = await import("@/lib/database/schema");
const { db } = await import("@/lib/database/client");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Domain of the users made here, none of whom outlive their test. */
const EMAIL_DOMAIN = "admin-test.sci-cream.ca";

/** A creation time on either side of the window that counts as new. */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const RECENT = daysAgo(NEW_WINDOW_DAYS - 1);
const OLD = daysAgo(NEW_WINDOW_DAYS + 1);

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Run a test in a transaction of its own that the actions read through, then roll it back. */
function inTransaction(run: (tx: Transaction) => Promise<void>) {
  return async () => {
    const rolledBack = db.transaction(
      async (tx) => {
        vi.spyOn(db, "select").mockImplementation(tx.select.bind(tx));
        await run(tx);
        tx.rollback();
      },
      { isolationLevel: "repeatable read" },
    );
    await expect(rolledBack).rejects.toThrow(TransactionRollbackError);
  };
}

/** Insert a user, returning their id. */
async function insertUser(tx: Transaction, name: string, createdAt: Date, isAdmin = false) {
  const [user] = await tx
    .insert(usersTable)
    .values({ name, email: `${name}@${EMAIL_DOMAIN}`, isAdmin, createdAt })
    .returning();
  return user.id;
}

/** Insert a docs comment, returning its id. */
async function insertComment(tx: Transaction, author: number, createdAt: Date) {
  const [comment] = await tx
    .insert(commentsTable)
    .values({
      subjectType: CommentSubjectType.Docs,
      subjectKey: "overview",
      author,
      body: "text",
      createdAt,
    })
    .returning();
  return comment.id;
}

/** Insert an admin and sign in as them, returning their id. */
async function signInAsAdmin(tx: Transaction) {
  const id = await insertUser(tx, "admin", OLD, true);
  session.email = `admin@${EMAIL_DOMAIN}`;
  return id;
}

/** The totals; fails the test naming the refusal if there is one. */
async function fetchTotals() {
  const result = await fetchAdminTotals();
  if (!result.ok) throw new Error(`expected success, was refused with: ${String(result.error)}`);
  return result.value;
}

/** `before` with some rows added, `recent` of them inside the window. */
const plus = (before: { total: number; recent: number }, total: number, recent: number) => ({
  total: before.total + total,
  recent: before.recent + recent,
});

afterEach(() => {
  vi.restoreAllMocks();
  session.email = undefined;
});

describe("fetchAdminTotals", () => {
  test("refuses an anonymous reader", async () => {
    expect(await fetchAdminTotals()).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test(
    "refuses a signed-in non-admin",
    inTransaction(async (tx) => {
      await insertUser(tx, "someone", OLD);
      session.email = `someone@${EMAIL_DOMAIN}`;
      expect(await fetchAdminTotals()).toEqual({ ok: false, error: DataError.Forbidden });
    }),
  );

  test(
    "counts every user's rows, and those that are new",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const before = await fetchTotals();

      const user = await insertUser(tx, "someone", RECENT);
      const [recipe] = await tx
        .insert(recipesTable)
        .values([
          { name: "New", user, createdAt: RECENT },
          { name: "Old", user: admin, createdAt: OLD },
        ])
        .returning();
      await tx.insert(recipeVersionsTable).values([
        { recipeId: recipe.id, version: 1, recipe: [], createdAt: OLD },
        { recipeId: recipe.id, version: 2, recipe: [], createdAt: RECENT },
        { recipeId: recipe.id, version: 3, recipe: [], createdAt: RECENT },
      ]);
      await tx.insert(batchesTable).values([
        { user, date: "2026-01-01", createdAt: OLD },
        { user: admin, date: "2026-01-01", createdAt: RECENT },
      ]);
      await tx.insert(ingredientsTable).values([
        { name: "Same name", user },
        { name: "Same name", user: admin },
        { name: "Another name", user: admin },
      ]);
      await insertComment(tx, user, RECENT);
      await insertComment(tx, admin, OLD);

      expect(await fetchTotals()).toEqual({
        users: plus(before.users, 1, 1),
        recipes: plus(before.recipes, 2, 1),
        versions: plus(before.versions, 3, 2),
        batches: plus(before.batches, 2, 1),
        ingredients: { total: before.ingredients.total + 3, users: before.ingredients.users + 2 },
        comments: plus(before.comments, 2, 1),
        openReports: before.openReports,
      });
    }),
  );

  test(
    "leaves out deleted comments",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const id = await insertComment(tx, admin, RECENT);
      const before = await fetchTotals();

      await tx
        .update(commentsTable)
        .set({ body: "", deletedAt: sql`now()`, deletedBy: admin })
        .where(eq(commentsTable.id, id));

      expect((await fetchTotals()).comments).toEqual(plus(before.comments, -1, -1));
    }),
  );

  test(
    "counts open reports, and dates the oldest",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const user = await insertUser(tx, "someone", OLD);
      const commentId = await insertComment(tx, user, OLD);

      // An empty table in front of the real one, so that the only reports are those made here.
      // Deleting the others would clash with the comment tests, which file reports meanwhile.
      await tx.execute(sql`CREATE TEMP TABLE comment_reports (LIKE comment_reports)`);
      expect((await fetchTotals()).openReports).toEqual({ total: 0 });

      await tx.insert(commentReportsTable).values([
        { commentId, reporter: user, createdAt: RECENT },
        { commentId, reporter: admin, createdAt: OLD },
      ]);
      expect((await fetchTotals()).openReports).toEqual({ total: 2, oldestAt: OLD.toISOString() });

      await tx
        .update(commentReportsTable)
        .set({ resolvedAt: sql`now()` })
        .where(eq(commentReportsTable.reporter, admin));
      expect((await fetchTotals()).openReports).toEqual({
        total: 1,
        oldestAt: RECENT.toISOString(),
      });
    }),
  );
});

describe("fetchNewPerWeek", () => {
  /** The charted weeks; fails the test naming the refusal if there is one. */
  async function fetchWeeks() {
    const result = await fetchNewPerWeek();
    if (!result.ok) throw new Error(`expected success, was refused with: ${String(result.error)}`);
    return result.value;
  }

  test("refuses an anonymous reader", async () => {
    expect(await fetchNewPerWeek()).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test(
    "refuses a signed-in non-admin",
    inTransaction(async (tx) => {
      await insertUser(tx, "someone", OLD);
      session.email = `someone@${EMAIL_DOMAIN}`;
      expect(await fetchNewPerWeek()).toEqual({ ok: false, error: DataError.Forbidden });
    }),
  );

  test(
    "lists the last weeks in order, each from its Monday, up to this one",
    inTransaction(async (tx) => {
      await signInAsAdmin(tx);
      const starts = (await fetchWeeks()).map(({ start }) => new Date(start).getTime());

      expect(starts).toHaveLength(CHART_WEEKS);
      expect(new Date(starts[0]).getUTCDay()).toBe(1);
      starts.slice(1).forEach((start, i) => expect(start - starts[i]).toBe(WEEK_MS));

      const intoLastWeek = Date.now() - starts[CHART_WEEKS - 1];
      expect(intoLastWeek).toBeGreaterThanOrEqual(0);
      expect(intoLastWeek).toBeLessThan(WEEK_MS);
    }),
  );

  test(
    "counts each row in the week it was created, and none from before the first",
    inTransaction(async (tx) => {
      const user = await signInAsAdmin(tx);
      const before = await fetchWeeks();
      const firstWeek = new Date(before[0].start);
      const secondWeek = new Date(before[1].start);
      const justBefore = (date: Date) => new Date(date.getTime() - 1);

      await insertUser(tx, "too-early", justBefore(firstWeek));
      await insertUser(tx, "first-monday", firstWeek);
      await insertUser(tx, "first-sunday", justBefore(secondWeek));
      await insertUser(tx, "second-monday", secondWeek);
      const [recipe] = await tx
        .insert(recipesTable)
        .values({ name: "New", user, createdAt: secondWeek })
        .returning();
      await tx.insert(recipeVersionsTable).values([
        { recipeId: recipe.id, version: 1, recipe: [], createdAt: secondWeek },
        { recipeId: recipe.id, version: 2, recipe: [], createdAt: secondWeek },
      ]);
      await insertComment(tx, user, firstWeek);

      const [first, second, ...rest] = before;
      expect(await fetchWeeks()).toEqual([
        { ...first, users: first.users + 2, comments: first.comments + 1 },
        {
          ...second,
          users: second.users + 1,
          recipes: second.recipes + 1,
          versions: second.versions + 2,
        },
        ...rest,
      ]);
    }),
  );

  test(
    "leaves out deleted comments",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const before = await fetchWeeks();
      const id = await insertComment(tx, admin, new Date(before[0].start));

      await tx
        .update(commentsTable)
        .set({ body: "", deletedAt: sql`now()`, deletedBy: admin })
        .where(eq(commentsTable.id, id));

      expect(await fetchWeeks()).toEqual(before);
    }),
  );
});

describe("fetchRecentSignUps", () => {
  /** Creation times newer than any other user's, `minutes` before the newest of them. */
  const upcoming = (minutes: number) => new Date(Date.now() + (60 - minutes) * 60 * 1000);

  /** The listed users; fails the test naming the refusal if there is one. */
  async function fetchSignUps() {
    const result = await fetchRecentSignUps();
    if (!result.ok) throw new Error(`expected success, was refused with: ${String(result.error)}`);
    return result.value;
  }

  test("refuses an anonymous reader", async () => {
    expect(await fetchRecentSignUps()).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test(
    "refuses a signed-in non-admin",
    inTransaction(async (tx) => {
      await insertUser(tx, "someone", OLD);
      session.email = `someone@${EMAIL_DOMAIN}`;
      expect(await fetchRecentSignUps()).toEqual({ ok: false, error: DataError.Forbidden });
    }),
  );

  test(
    "lists the newest users first, and no more than fit",
    inTransaction(async (tx) => {
      await signInAsAdmin(tx);
      // Made out of order, so that neither their ids nor their names sort them
      const minutes = [3, 0, 5, 1, 4, 2];
      expect(minutes).toHaveLength(RECENT_SIGN_UPS + 1);
      for (const minute of minutes) await insertUser(tx, `user-${minute}`, upcoming(minute));

      expect((await fetchSignUps()).map(({ name }) => name)).toEqual([
        "user-0",
        "user-1",
        "user-2",
        "user-3",
        "user-4",
      ]);
    }),
  );

  test(
    "counts each user's own recipes, and tells their email to no one",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const first = upcoming(1);
      const second = upcoming(0);
      const cook = await insertUser(tx, "cook", first);
      const reader = await insertUser(tx, "reader", second);
      await tx.insert(recipesTable).values([
        { name: "One", user: cook },
        { name: "Two", user: cook },
        { name: "One", user: admin },
      ]);

      expect((await fetchSignUps()).slice(0, 2)).toEqual([
        { id: reader, name: "reader", recipes: 0, createdAt: second.toISOString() },
        { id: cook, name: "cook", recipes: 2, createdAt: first.toISOString() },
      ]);
    }),
  );
});

describe("fetchOpenReportCount", () => {
  test("refuses an anonymous reader", async () => {
    expect(await fetchOpenReportCount()).toEqual({ ok: false, error: DataError.Forbidden });
  });

  test(
    "refuses a signed-in non-admin",
    inTransaction(async (tx) => {
      await insertUser(tx, "someone", OLD);
      session.email = `someone@${EMAIL_DOMAIN}`;
      expect(await fetchOpenReportCount()).toEqual({ ok: false, error: DataError.Forbidden });
    }),
  );

  test(
    "counts the reports still open",
    inTransaction(async (tx) => {
      const admin = await signInAsAdmin(tx);
      const user = await insertUser(tx, "someone", OLD);
      const commentId = await insertComment(tx, user, OLD);
      const before = await fetchOpenReportCount();
      if (!before.ok) throw new Error(before.error);

      await tx.insert(commentReportsTable).values([
        { commentId, reporter: user },
        { commentId, reporter: admin, resolvedAt: RECENT },
      ]);

      expect(await fetchOpenReportCount()).toEqual({ ok: true, value: before.value + 1 });
    }),
  );
});
