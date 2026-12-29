"use server";

import { and, desc, eq, gte, inArray, isNull, notExists, sql, type SQL } from "drizzle-orm";

import { commentPath } from "@/lib/comments/subject";
import { makeAction } from "@/lib/data/support/action";
import { syncBlogAnnouncements } from "@/lib/data/support/announcements";
import { requireAdmin, requireUser } from "@/lib/data/support/session";
import { db } from "@/lib/database/client";
import {
  announcementReadsTable,
  announcementsTable,
  commentsTable,
  commentNotificationsTable,
  usersTable,
  type AnnouncementSelect,
  type UserSelect,
} from "@/lib/database/schema";
import { log } from "@/lib/log";
import { markdownPlainText } from "@/lib/markdown-plain-text";
import { MODERATION_ROUTE } from "@/lib/nav";
import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import {
  isNotificationType,
  NotificationType,
  MAX_NOTIFICATIONS_PER_FETCH,
  MAX_NOTIFICATIONS_PER_MARK,
  NOTIFICATION_EXCERPT_CHARS,
  validateAnnouncement,
  type AnnouncementInput,
  type AnnouncementJson,
  type NotificationJson,
  type NotificationRef,
  type NotificationResult,
} from "@/lib/notifications/notifications";
import { DataError, ok, type Result } from "@/lib/result";

/**
 * Server actions for notifications and announcements.
 *
 * Comment notifications are written by the comment actions themselves, through
 * `./support/notifications`; nothing here creates one. Identity comes from the session, as in
 * `./comments`, and every read and mark is of the signed-in user's own notifications.
 *
 * A user's notifications are two streams merged: their own `comment_notifications` rows, and the
 * announcements shown to them, read or not as `announcement_reads` records. A notification about
 * a comment that has since been deleted is left out, tombstone or not: there is nothing to read.
 */

const action = makeAction(log.child({ mod: "data/notifications" }));

/** Convert an `announcements` row to its wire shape. Who sent it stays on the server. */
function toAnnouncementJson(row: AnnouncementSelect): AnnouncementJson {
  return {
    id: row.id,
    audience: row.audience,
    title: row.title,
    ...(row.body != null && { body: row.body }),
    ...(row.href != null && { href: row.href }),
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Send an announcement, such as a release note, to everyone or to admins only. Admin only.
 *
 * One row reaches every user in its audience who has an account when it is sent. Someone who signs
 * up later never sees it, since a user is shown only announcements made after their account was.
 */
export async function createAnnouncement(
  input: AnnouncementInput,
): Promise<NotificationResult<AnnouncementJson>> {
  const act = action("createAnnouncement");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const validated = validateAnnouncement(input);
  if (!validated.ok) return act.refuse(validated.error);

  const [row] = await db
    .insert(announcementsTable)
    .values({ ...validated.value, createdBy: admin.id })
    .returning();

  return ok(toAnnouncementJson(row));
}

/** The announcements `user` is shown: made since they signed up, and for their audience. */
function announcementsShownTo(user: UserSelect): SQL | undefined {
  return and(
    gte(announcementsTable.createdAt, user.createdAt),
    user.isAdmin ? undefined : eq(announcementsTable.audience, AnnouncementAudience.Everyone),
  );
}

/** True for an announcement `user` has not read; a correlated subquery on the outer row. */
function unreadBy(user: UserSelect): SQL {
  return notExists(
    db
      .select({ one: sql`1` })
      .from(announcementReadsTable)
      .where(
        and(
          eq(announcementReadsTable.announcementId, announcementsTable.id),
          eq(announcementReadsTable.userId, user.id),
        ),
      ),
  );
}

/** The user's own comment notifications whose comment still stands. */
function ownStandingNotifications(user: UserSelect): SQL | undefined {
  return and(eq(commentNotificationsTable.recipient, user.id), isNull(commentsTable.deletedAt));
}

/**
 * Announce any new blog post before reading. A failure is logged and the read goes on: the
 * user's other notifications should not wait on an announcement.
 */
async function syncBlogAnnouncementsQuietly(): Promise<void> {
  try {
    await syncBlogAnnouncements();
  } catch (error) {
    log.child({ mod: "data/notifications" }).warn({ error }, "blog announcement sync failed");
  }
}

/**
 * The signed-in user's notifications, newest first, at most `limit` of them.
 *
 * Comment notifications and announcements come back in one list, each entry saying which it is,
 * read and unread alike so the drawer can show both.
 */
export async function fetchNotifications(
  limit: number = MAX_NOTIFICATIONS_PER_FETCH,
): Promise<Result<NotificationJson[]>> {
  const act = action("fetchNotifications");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_NOTIFICATIONS_PER_FETCH) {
    return act.refuse(DataError.Invalid);
  }

  await syncBlogAnnouncementsQuietly();

  const commentRows = await db
    .select({
      notification: commentNotificationsTable,
      actorDisplayName: usersTable.name,
      subjectType: commentsTable.subjectType,
      subjectKey: commentsTable.subjectKey,
      commentBody: commentsTable.body,
    })
    .from(commentNotificationsTable)
    .innerJoin(commentsTable, eq(commentsTable.id, commentNotificationsTable.commentId))
    .innerJoin(usersTable, eq(usersTable.id, commentNotificationsTable.actor))
    .where(ownStandingNotifications(user))
    .orderBy(desc(commentNotificationsTable.createdAt), desc(commentNotificationsTable.id))
    .limit(limit);

  const announcementRows = await db
    .select({ announcement: announcementsTable, readAt: announcementReadsTable.readAt })
    .from(announcementsTable)
    .leftJoin(
      announcementReadsTable,
      and(
        eq(announcementReadsTable.announcementId, announcementsTable.id),
        eq(announcementReadsTable.userId, user.id),
      ),
    )
    .where(announcementsShownTo(user))
    .orderBy(desc(announcementsTable.createdAt), desc(announcementsTable.id))
    .limit(limit);

  const entries: { at: Date; json: NotificationJson }[] = [
    ...commentRows.map(
      ({ notification: n, actorDisplayName, subjectType, subjectKey, commentBody }) => ({
        at: n.createdAt,
        json: {
          type: NotificationType.Comment as const,
          id: n.id,
          kind: n.kind,
          actorDisplayName,
          excerpt: markdownPlainText(commentBody, NOTIFICATION_EXCERPT_CHARS),
          href:
            n.kind === CommentNotificationKind.Report
              ? MODERATION_ROUTE
              : commentPath({ type: subjectType, key: subjectKey }, n.commentId),
          read: n.readAt !== null,
          createdAt: n.createdAt.toISOString(),
        },
      }),
    ),
    ...announcementRows.map(({ announcement, readAt }) => ({
      at: announcement.createdAt,
      json: {
        ...toAnnouncementJson(announcement),
        type: NotificationType.Announcement as const,
        read: readAt !== null,
      },
    })),
  ];

  entries.sort((a, b) => b.at.getTime() - a.at.getTime());
  return ok(entries.slice(0, limit).map(({ json }) => json));
}

/**
 * How many of the signed-in user's notifications are unread, for the bell's badge.
 *
 * Signed out is zero rather than a refusal: the bell is not shown then, and a request that races
 * a sign-out should not log as a gate failure.
 */
export async function fetchUnreadNotificationCount(): Promise<Result<number>> {
  action("fetchUnreadNotificationCount");

  const user = await requireUser();
  if (!user) return ok(0);

  await syncBlogAnnouncementsQuietly();

  const [comments] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(commentNotificationsTable)
    .innerJoin(commentsTable, eq(commentsTable.id, commentNotificationsTable.commentId))
    .where(and(ownStandingNotifications(user), isNull(commentNotificationsTable.readAt)));

  const [announcements] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(announcementsTable)
    .where(and(announcementsShownTo(user), unreadBy(user)));

  return ok(Number(comments.count) + Number(announcements.count));
}

/**
 * Mark some of the signed-in user's notifications read.
 *
 * An entry that is not theirs, or already read, is skipped rather than refused, so a stale drawer
 * cannot fail the call. Only a malformed request is refused.
 */
export async function markNotificationsRead(refs: NotificationRef[]): Promise<Result<null>> {
  const act = action("markNotificationsRead", { count: refs.length });

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  const wellFormed =
    Array.isArray(refs) &&
    refs.length <= MAX_NOTIFICATIONS_PER_MARK &&
    refs.every((ref) => isNotificationType(ref.type) && Number.isSafeInteger(ref.id));
  if (!wellFormed) return act.refuse(DataError.Invalid);

  const idsOf = (type: NotificationType) =>
    refs.filter((ref) => ref.type === type).map((ref) => ref.id);
  const commentIds = idsOf(NotificationType.Comment);
  const announcementIds = idsOf(NotificationType.Announcement);

  await db.transaction(async (tx) => {
    if (commentIds.length > 0) {
      await tx
        .update(commentNotificationsTable)
        .set({ readAt: sql`now()` })
        .where(
          and(
            eq(commentNotificationsTable.recipient, user.id),
            inArray(commentNotificationsTable.id, commentIds),
            isNull(commentNotificationsTable.readAt),
          ),
        );
    }
    if (announcementIds.length > 0) {
      await tx
        .insert(announcementReadsTable)
        .select(
          tx
            .select({
              announcementId: announcementsTable.id,
              userId: sql<number>`${user.id}::integer`.as("user_id"),
              readAt: sql<Date>`now()`.as("read_at"),
            })
            .from(announcementsTable)
            .where(
              and(inArray(announcementsTable.id, announcementIds), announcementsShownTo(user)),
            ),
        )
        .onConflictDoNothing();
    }
  });

  return ok(null);
}

/** Mark every one of the signed-in user's notifications read. */
export async function markAllNotificationsRead(): Promise<Result<null>> {
  const act = action("markAllNotificationsRead");

  const user = await requireUser();
  if (!user) return act.refuse(DataError.Unauthenticated);

  await db.transaction(async (tx) => {
    await tx
      .update(commentNotificationsTable)
      .set({ readAt: sql`now()` })
      .where(
        and(
          eq(commentNotificationsTable.recipient, user.id),
          isNull(commentNotificationsTable.readAt),
        ),
      );
    await tx
      .insert(announcementReadsTable)
      .select(
        tx
          .select({
            announcementId: announcementsTable.id,
            userId: sql<number>`${user.id}::integer`.as("user_id"),
            readAt: sql<Date>`now()`.as("read_at"),
          })
          .from(announcementsTable)
          .where(and(announcementsShownTo(user), unreadBy(user))),
      )
      .onConflictDoNothing();
  });

  return ok(null);
}
