"use server";

import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  isNotNull,
  isNull,
  lt,
  sql,
  type Column,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { COMMENTS_PAGE_SIZE, LATEST_COMMENTS } from "@/lib/admin";
import {
  COMMENT_RATE_LIMIT,
  COMMENT_RATE_WINDOW_MINUTES,
  CommentDeletion,
  CommentError,
  validateCommentBody,
  type CommentJson,
  type CommentResult,
} from "@/lib/comments/comments";
import { CommentFlag, isCommentFilter, NO_COMMENT_FILTER } from "@/lib/comments/filter";
import type { CommentFilter } from "@/lib/comments/filter";
import { CommentSubjectType, isCommentSubject, type CommentSubject } from "@/lib/comments/subject";
import { makeAction } from "@/lib/data/support/action";
import {
  notifyNewComment,
  notifyNewReport,
  settleReportNotifications,
} from "@/lib/data/support/notifications";
import { requireAdmin, requireUser } from "@/lib/data/support/session";
import { db } from "@/lib/database/client";
import { getReferenceDocsSlugs } from "@/lib/docs-reference";
import {
  commentReportsTable,
  commentsTable,
  usersTable,
  type CommentSelect,
} from "@/lib/database/schema";
import { getMarkdownSlugs } from "@/lib/markdown";
import { DataError, ok, type Result } from "@/lib/result";
import { log } from "@/lib/log";

/**
 * Server actions for public comment threads.
 *
 * Identity comes from `requireUser()`. Subjects are validated against the content tree on every
 * call, since the `comment_subject_type` enum constrains a subject's type but never its key.
 */

const action = makeAction(log.child({ mod: "data/comments" }));

/** A comment read outside its thread, with the subject it was left on. */
type CommentWithSubjectJson = CommentJson & { subjectType: CommentSubjectType; subjectKey: string };

/** One comment of the admin console's list, which spans every subject. */
export type ListedCommentJson = CommentWithSubjectJson & {
  /** The byline of the comment this one replies to; absent for a root comment. */
  replyTo?: string;
  /** Whether a report on it is open. A withdrawn comment's reports stay open until resolved. */
  reported: boolean;
};

/** How many comments there are, and how many of them pass the filter that they are listed by. */
export type CommentCountsJson = {
  /** Every comment, whatever the filter. */
  total: number;
  matching: number;
  /** How many of those matching are in each section. */
  subjects: Record<CommentSubjectType, number>;
  /** How many of those matching have each mark: what the list would hold with it asked for too. */
  flags: Record<CommentFlag, number>;
};

/** One page of the admin console's list of comments. */
export type CommentListJson = {
  comments: ListedCommentJson[];
  counts: CommentCountsJson;
  /** How many more match, past this page. */
  left: number;
  /** What to pass as `before` for the page after this one; absent on the last page. */
  next?: number;
};

/** One open report joined to the comment it is about, for the moderation queue. */
export type OpenReportJson = {
  commentId: number;
  reporterId: number;
  reporterDisplayName: string;
  reason?: string;
  /** ISO 8601, stringified server-side so the payload stays serializable. */
  createdAt: string;
  /** The reported comment, or `undefined` if it has since been hard-deleted. */
  comment?: CommentWithSubjectJson;
};

/** Convert a `comments` row to its wire shape. The author's email is never part of it. */
function toCommentJson(row: CommentSelect, authorDisplayName: string): CommentJson {
  return {
    id: row.id,
    parentId: row.parentId,
    authorId: row.author,
    authorDisplayName,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    ...(row.updatedAt != null && { updatedAt: row.updatedAt.toISOString() }),
    // Anyone but the author is an admin, deletion being open to no one else.
    ...(row.deletedAt != null && {
      deletion: row.deletedBy === row.author ? CommentDeletion.Author : CommentDeletion.Moderator,
    }),
  };
}

/**
 * True when `subject` names a page that actually exists.
 *
 * The enum constrains the type but not the key, so without this a client could open a thread on
 * any key. A forged type fails twice: `isCommentSubject` rejects it, `getMarkdownSlugs` throws.
 *
 * Alone in reading `content/` at runtime; every other caller runs at build. Output tracing ships
 * the directory with the routes reaching here — were it to miss, every subject would read unknown.
 */
function isKnownSubject(subject: unknown): subject is CommentSubject {
  if (!isCommentSubject(subject)) return false;
  try {
    return subjectKeys(subject.type).includes(subject.key);
  } catch {
    return false;
  }
}

/** Keys of the pages with a thread of `type`: its markdown pages, plus the Reference's for docs. */
function subjectKeys(type: CommentSubjectType): string[] {
  const slugs = getMarkdownSlugs(type);
  return type === CommentSubjectType.Docs ? [...slugs, ...getReferenceDocsSlugs()] : slugs;
}

/**
 * The root comment a reply may attach to, or `undefined` if `parentId` is not one.
 *
 * Three conditions in one place: the parent exists, it is itself a root (which is what caps
 * threading at one level), and it belongs to the same subject — without the last, a reply could be
 * smuggled onto a thread on another page by passing that page's parent id.
 */
async function findRootComment(
  parentId: number,
  subject: CommentSubject,
): Promise<CommentSelect | undefined> {
  const [row] = await db
    .select()
    .from(commentsTable)
    .where(
      and(
        eq(commentsTable.id, parentId),
        isNull(commentsTable.parentId),
        eq(commentsTable.subjectType, subject.type),
        eq(commentsTable.subjectKey, subject.key),
      ),
    );
  return row;
}

/** How many replies hang off a root, tombstoned ones included. */
async function countReplies(rootId: number): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(commentsTable)
    .where(eq(commentsTable.parentId, rootId));
  return Number(count);
}

/** True when the author has already used up their allowance inside the rate-limit window. */
async function isRateLimited(userId: number): Promise<boolean> {
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(commentsTable)
    .where(
      and(
        eq(commentsTable.author, userId),
        sql`${commentsTable.createdAt} > now() - make_interval(mins => ${COMMENT_RATE_WINDOW_MINUTES})`,
      ),
    );
  return Number(count) >= COMMENT_RATE_LIMIT;
}

/**
 * Every comment on a subject, oldest first, roots and replies together.
 *
 * Public: no session required, and none consulted. An empty thread is a success; only an unknown
 * subject is a refusal. Tombstones come back with an empty body and a `deletion` — their text was
 * blanked at deletion, so there is nothing to withhold.
 */
export async function fetchComments(
  subject: CommentSubject,
): Promise<CommentResult<CommentJson[]>> {
  const act = action("fetchComments");

  if (!isKnownSubject(subject)) return act.refuse(CommentError.BadSubject);

  const rows = await db
    .select({ comment: commentsTable, authorDisplayName: usersTable.name })
    .from(commentsTable)
    .innerJoin(usersTable, eq(usersTable.id, commentsTable.author))
    .where(
      and(eq(commentsTable.subjectType, subject.type), eq(commentsTable.subjectKey, subject.key)),
    )
    .orderBy(asc(commentsTable.createdAt), asc(commentsTable.id));

  return ok(
    rows.map(({ comment, authorDisplayName }) => toCommentJson(comment, authorDisplayName)),
  );
}

/**
 * Post a comment, or a reply when `parentId` is given.
 *
 * The author is the signed-in user; there is no parameter for it. Subject, body, rate limit, then
 * parent — so a malformed request is named as such rather than masked by the throttle.
 *
 * The notifications it causes are written in the same transaction, so none can name a comment that
 * failed to land, and a failure to notify fails the post rather than leaving someone uninformed.
 */
export async function postComment(
  subject: CommentSubject,
  body: string,
  parentId?: number,
): Promise<CommentResult<CommentJson>> {
  const act = action("postComment");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  if (!isKnownSubject(subject)) return act.refuse(CommentError.BadSubject);

  const validated = validateCommentBody(body);
  if (!validated.ok) return validated;

  if (await isRateLimited(user.id)) return act.refuse(CommentError.RateLimited);

  if (parentId !== undefined && !(await findRootComment(parentId, subject))) {
    return act.refuse(DataError.NotFound);
  }

  const row = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(commentsTable)
      .values({
        subjectType: subject.type,
        subjectKey: subject.key,
        author: user.id,
        parentId: parentId ?? null,
        body: validated.value,
      })
      .returning();
    await notifyNewComment(tx, inserted);
    return inserted;
  });

  return ok(toCommentJson(row, user.name));
}

/** Edit one's own comment. Admins have no special power here — moderation deletes, never edits. */
export async function editComment(id: number, body: string): Promise<CommentResult<CommentJson>> {
  const act = action("editComment");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  const validated = validateCommentBody(body);
  if (!validated.ok) return validated;

  const [existing] = await db.select().from(commentsTable).where(eq(commentsTable.id, id));
  if (!existing) return act.refuse(DataError.NotFound);
  if (existing.deletedAt != null) return act.refuse(CommentError.Deleted);
  if (existing.author !== user.id) return act.refuse(DataError.Forbidden);

  const [row] = await db
    .update(commentsTable)
    .set({ body: validated.value, updatedAt: sql`now()` })
    .where(eq(commentsTable.id, id))
    .returning();

  return ok(toCommentJson(row, user.name));
}

/**
 * Delete a comment, as its author or as an admin.
 *
 * Only a root with no replies is removed outright. Anything holding a place in a thread — a root
 * with replies, or any reply — is tombstoned: the body is blanked in the same statement, so the
 * text leaves the database while the position that keeps the surrounding sequence readable stays.
 *
 * Final either way: a tombstone refuses a second delete as it refuses an edit, so `deletedAt`
 * records when the text went rather than when someone last pressed the button. `deletedBy` records
 * who took it, which is what lets an admin's removal read differently from a withdrawal.
 *
 * A moderator's removal closes the open reports on the comment in the same transaction: acting on
 * one is what those reports asked for, and the queue would otherwise keep listing a blanked row.
 * A hard delete needs no such step — the cascade takes the reports with the row. Closing them also
 * marks the admins' report notifications read, as resolving them one by one would.
 */
export async function deleteComment(id: number): Promise<CommentResult<{ tombstoned: boolean }>> {
  const act = action("deleteComment");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  const [existing] = await db.select().from(commentsTable).where(eq(commentsTable.id, id));
  if (!existing) return act.refuse(DataError.NotFound);
  if (existing.deletedAt != null) return act.refuse(CommentError.Deleted);
  if (existing.author !== user.id && !user.isAdmin) return act.refuse(DataError.Forbidden);

  if (existing.parentId !== null || (await countReplies(id)) > 0) {
    await db.transaction(async (tx) => {
      await tx
        .update(commentsTable)
        .set({ body: "", deletedAt: sql`now()`, deletedBy: user.id })
        .where(eq(commentsTable.id, id));

      if (existing.author === user.id) return;
      await tx
        .update(commentReportsTable)
        .set({ resolvedAt: sql`now()` })
        .where(and(eq(commentReportsTable.commentId, id), isNull(commentReportsTable.resolvedAt)));
      await settleReportNotifications(tx, id);
    });
    return ok({ tombstoned: true });
  }

  await db.delete(commentsTable).where(eq(commentsTable.id, id));
  return ok({ tombstoned: false });
}

/**
 * Remove a comment outright, its replies included. Admin only.
 *
 * The counterpart to `deleteComment`, whose tombstones are deliberately permanent: once anyone has
 * replied, no participant can clear the thread. Deleting the row lets the self-referencing cascade
 * take the replies, and the reports filed against any of them, along with it.
 */
export async function purgeComment(id: number): Promise<CommentResult<{ purged: number }>> {
  const act = action("purgeComment");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const [existing] = await db.select().from(commentsTable).where(eq(commentsTable.id, id));
  if (!existing) return act.refuse(DataError.NotFound);

  // Counted first: `RETURNING` reports the row named, never the ones the cascade takes.
  // Only a root can have replies, threading being capped at one level, so a reply skips the query.
  const replies = existing.parentId === null ? await countReplies(id) : 0;
  await db.delete(commentsTable).where(eq(commentsTable.id, id));

  return ok({ purged: 1 + replies });
}

/**
 * Report a comment for review. Reporting the same comment twice is a no-op rather than an error —
 * the composite primary key makes one-report-per-user-per-comment a property of the key. A
 * tombstone is refused: its text is already gone, so there is nothing left to moderate.
 *
 * Only a report that was actually filed notifies the admins, so reporting twice cannot bring an
 * admin's notification back once they have read it.
 */
export async function reportComment(
  commentId: number,
  reason?: string,
): Promise<CommentResult<null>> {
  const act = action("reportComment");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  const [existing] = await db.select().from(commentsTable).where(eq(commentsTable.id, commentId));
  if (!existing) return act.refuse(DataError.NotFound);
  if (existing.deletedAt != null) return act.refuse(CommentError.Deleted);

  const trimmed = reason?.trim();
  await db.transaction(async (tx) => {
    const filed = await tx
      .insert(commentReportsTable)
      .values({ commentId, reporter: user.id, reason: trimmed || null })
      .onConflictDoNothing()
      .returning({ commentId: commentReportsTable.commentId });
    if (filed.length > 0) await notifyNewReport(tx, commentId, user.id);
  });

  return ok(null);
}

/**
 * Every unresolved report, oldest first, joined to its reporter and the comment it is about.
 *
 * Admin only; anyone else is refused, and cannot tell an empty queue from a forbidden one.
 */
export async function fetchOpenReports(): Promise<Result<OpenReportJson[]>> {
  const act = action("fetchOpenReports");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  // The query joins `users` twice — once for the reporter, once for the comment's author.
  const authors = alias(usersTable, "authors");

  const rows = await db
    .select({
      report: commentReportsTable,
      reporterDisplayName: usersTable.name,
      comment: commentsTable,
      authorDisplayName: authors.name,
    })
    .from(commentReportsTable)
    .innerJoin(usersTable, eq(usersTable.id, commentReportsTable.reporter))
    .leftJoin(commentsTable, eq(commentsTable.id, commentReportsTable.commentId))
    .leftJoin(authors, eq(authors.id, commentsTable.author))
    .where(isNull(commentReportsTable.resolvedAt))
    .orderBy(asc(commentReportsTable.createdAt));

  return ok(
    rows.map(({ report, reporterDisplayName, comment, authorDisplayName }) => ({
      commentId: report.commentId,
      reporterId: report.reporter,
      reporterDisplayName,
      ...(report.reason != null && { reason: report.reason }),
      createdAt: report.createdAt.toISOString(),
      ...(comment != null && {
        comment: {
          ...toCommentJson(comment, authorDisplayName ?? "unknown"),
          subjectType: comment.subjectType,
          subjectKey: comment.subjectKey,
        },
      }),
    })),
  );
}

/** What makes a comment count as having `flag`. */
function flagCondition(flag: CommentFlag): SQL {
  switch (flag) {
    case CommentFlag.Reported:
      return exists(
        db
          .select({ reporter: commentReportsTable.reporter })
          .from(commentReportsTable)
          .where(
            and(
              eq(commentReportsTable.commentId, commentsTable.id),
              isNull(commentReportsTable.resolvedAt),
            ),
          ),
      );
    case CommentFlag.Edited:
      return isNotNull(commentsTable.updatedAt);
    case CommentFlag.Reply:
      return isNotNull(commentsTable.parentId);
    case CommentFlag.Deleted:
      return isNotNull(commentsTable.deletedAt);
  }
}

/**
 * What a comment must meet to pass `filter`, one condition for each part of it that is set.
 *
 * The search reads the author's name, so a query using these joins `users` on the author. It is a
 * plain substring, not a `LIKE` pattern, so a `%` or `_` in it stands for itself.
 */
function filterConditions({ search, subjectType, flags }: CommentFilter): SQL[] {
  const found = (column: Column) => sql`strpos(lower(${column}), lower(${search})) > 0`;
  return [
    ...(search === "" ? [] : [sql`(${found(commentsTable.body)} OR ${found(usersTable.name)})`]),
    ...(subjectType === undefined ? [] : [eq(commentsTable.subjectType, subjectType)]),
    ...flags.map(flagCondition),
  ];
}

/** The `limit` newest of the comments on every subject that meet `matches`, newest first. */
async function listComments(matches: SQL | undefined, limit: number): Promise<ListedCommentJson[]> {
  // The query joins each table twice: for the comment, and for the one it replies to.
  const parents = alias(commentsTable, "parents");
  const parentAuthors = alias(usersTable, "parent_authors");

  const rows = await db
    .select({
      comment: commentsTable,
      authorDisplayName: usersTable.name,
      replyTo: parentAuthors.name,
      reported: sql<boolean>`${flagCondition(CommentFlag.Reported)}`,
    })
    .from(commentsTable)
    .innerJoin(usersTable, eq(usersTable.id, commentsTable.author))
    .leftJoin(parents, eq(parents.id, commentsTable.parentId))
    .leftJoin(parentAuthors, eq(parentAuthors.id, parents.author))
    .where(matches)
    .orderBy(desc(commentsTable.id))
    .limit(limit);

  return rows.map(({ comment, authorDisplayName, replyTo, reported }) => ({
    ...toCommentJson(comment, authorDisplayName),
    subjectType: comment.subjectType,
    subjectKey: comment.subjectKey,
    ...(replyTo != null && { replyTo }),
    reported,
  }));
}

/** The counts for the comments that meet `matches`, with how many of those are older than `id`. */
async function countComments(
  matches: SQL,
  id: number,
): Promise<CommentCountsJson & { left: number }> {
  const matching = (condition?: SQL) =>
    sql`COUNT(*) FILTER (WHERE ${and(matches, condition)})`.mapWith(Number);

  const [row] = await db
    .select({
      total: count(),
      matching: matching(),
      left: matching(lt(commentsTable.id, id)),
      subjects: {
        [CommentSubjectType.Blog]: matching(eq(commentsTable.subjectType, CommentSubjectType.Blog)),
        [CommentSubjectType.Docs]: matching(eq(commentsTable.subjectType, CommentSubjectType.Docs)),
      },
      flags: {
        [CommentFlag.Reported]: matching(flagCondition(CommentFlag.Reported)),
        [CommentFlag.Edited]: matching(flagCondition(CommentFlag.Edited)),
        [CommentFlag.Reply]: matching(flagCondition(CommentFlag.Reply)),
        [CommentFlag.Deleted]: matching(flagCondition(CommentFlag.Deleted)),
      },
    })
    .from(commentsTable)
    .innerJoin(usersTable, eq(usersTable.id, commentsTable.author));
  return row;
}

/**
 * One page of the comments on every subject that pass `filter`, newest first, with the counts for
 * all of them. Replies and tombstones are included; a tombstone's blank body leaves it to be found
 * by its author alone.
 *
 * Admin only. `before` is the `next` of the page above, and leaving it out reads the first page.
 * It is a comment's id rather than a count to skip, so a comment posted or purged between two
 * pages neither repeats nor hides another. Ids are handed out in posting order, so they sort by
 * age as `createdAt` does, but without ties, and through the primary key's index.
 */
export async function fetchAllComments(
  filter: CommentFilter = NO_COMMENT_FILTER,
  before?: number,
): Promise<Result<CommentListJson>> {
  const act = action("fetchAllComments");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  if (!isCommentFilter(filter)) return act.refuse(DataError.Invalid);
  const conditions = filterConditions(filter);

  const older = before === undefined ? undefined : lt(commentsTable.id, before);
  const comments = await listComments(and(...conditions, older), COMMENTS_PAGE_SIZE);

  // Ids start at 1, so nothing is left below an empty page.
  const last = comments.at(-1)?.id ?? 0;
  const { left, ...counts } = await countComments(and(...conditions) ?? sql`true`, last);

  return ok({ comments, counts, left, ...(left > 0 && { next: last }) });
}

/**
 * The `LATEST_COMMENTS` newest comments on every subject, newest first, for the admin console's
 * overview. Tombstones are left out here, as they are of its count, so none takes a place.
 */
export async function fetchLatestComments(): Promise<Result<ListedCommentJson[]>> {
  const act = action("fetchLatestComments");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  return ok(await listComments(isNull(commentsTable.deletedAt), LATEST_COMMENTS));
}

/**
 * Close one report, leaving the comment itself alone. Admin only.
 *
 * Once no report on the comment is open, every admin's report notification for it is marked read.
 */
export async function resolveReport(
  commentId: number,
  reporter: number,
): Promise<CommentResult<null>> {
  const act = action("resolveReport");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const row = await db.transaction(async (tx) => {
    const [resolved] = await tx
      .update(commentReportsTable)
      .set({ resolvedAt: sql`now()` })
      .where(
        and(
          eq(commentReportsTable.commentId, commentId),
          eq(commentReportsTable.reporter, reporter),
        ),
      )
      .returning();
    if (resolved) await settleReportNotifications(tx, commentId);
    return resolved;
  });

  return row ? ok(null) : act.refuse(DataError.NotFound);
}
