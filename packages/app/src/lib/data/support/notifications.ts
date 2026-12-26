import { and, eq, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/lib/database/client";
import {
  commentReportsTable,
  commentsTable,
  commentNotificationsTable,
  usersTable,
  type CommentSelect,
  type CommentNotificationInsert,
} from "@/lib/database/schema";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";

/**
 * Writes the notifications a comment or a report causes, inside the caller's transaction.
 *
 * Not a `"use server"` module: these take a transaction and trust their arguments, so exported as
 * endpoints they would let any browser notify anyone. The actions in `../comments` call them after
 * their own checks, in the transaction that writes the comment or the report, so the two land or
 * fail together.
 */

/** The transaction `db.transaction` hands its callback. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The kind each recipient of a new comment gets, at most one each. */
type CommentRecipients = Map<number, CommentNotificationKind>;

/**
 * Notify everyone a new comment concerns: the root's author for a reply, the thread's other
 * participants, then every admin. Each person gets one notification, the first kind that fits in
 * that order, and nobody is notified about their own comment.
 *
 * A participant is anyone with a reply in the thread that is still standing; someone who deleted
 * theirs has left the conversation. A new root comment concerns no one yet but the admins.
 */
export async function notifyNewComment(tx: Tx, comment: CommentSelect): Promise<void> {
  const recipients: CommentRecipients = new Map();
  const add = (userId: number, kind: CommentNotificationKind) => {
    if (userId !== comment.author && !recipients.has(userId)) recipients.set(userId, kind);
  };

  if (comment.parentId !== null) {
    const [root] = await tx
      .select({ author: commentsTable.author })
      .from(commentsTable)
      .where(eq(commentsTable.id, comment.parentId));
    if (root) add(root.author, CommentNotificationKind.Reply);

    const participants = await tx
      .selectDistinct({ author: commentsTable.author })
      .from(commentsTable)
      .where(
        and(
          eq(commentsTable.parentId, comment.parentId),
          ne(commentsTable.id, comment.id),
          isNull(commentsTable.deletedAt),
        ),
      );
    for (const { author } of participants) add(author, CommentNotificationKind.Thread);
  }

  for (const { id } of await adminIds(tx)) add(id, CommentNotificationKind.Comment);

  if (recipients.size === 0) return;

  const rows: CommentNotificationInsert[] = [...recipients].map(([recipient, kind]) => ({
    recipient,
    kind,
    commentId: comment.id,
    actor: comment.author,
  }));
  await tx.insert(commentNotificationsTable).values(rows).onConflictDoNothing();
}

/**
 * Notify every admin but the reporter of a new report on a comment.
 *
 * An admin has one report notification per comment however many people report it, so a later
 * report brings the existing row back as unread and names the latest reporter, rather than adding
 * a second row. Call it only for a report that was actually filed, not for a repeated one.
 */
export async function notifyNewReport(tx: Tx, commentId: number, reporter: number): Promise<void> {
  const admins = (await adminIds(tx)).filter(({ id }) => id !== reporter);
  if (admins.length === 0) return;

  await tx
    .insert(commentNotificationsTable)
    .values(
      admins.map(({ id }) => ({
        recipient: id,
        kind: CommentNotificationKind.Report,
        commentId,
        actor: reporter,
      })),
    )
    .onConflictDoUpdate({
      target: [
        commentNotificationsTable.recipient,
        commentNotificationsTable.kind,
        commentNotificationsTable.commentId,
      ],
      set: { actor: reporter, createdAt: sql`now()`, readAt: null },
    });
}

/**
 * Mark the admins' report notifications for a comment read, once no report on it is still open.
 *
 * Called after resolving one or more reports, so that an admin's bell stops counting work that is
 * done, whoever did it. While another report on the comment is open, the notifications stay as
 * they are.
 */
export async function settleReportNotifications(tx: Tx, commentId: number): Promise<void> {
  const [open] = await tx
    .select({ commentId: commentReportsTable.commentId })
    .from(commentReportsTable)
    .where(
      and(eq(commentReportsTable.commentId, commentId), isNull(commentReportsTable.resolvedAt)),
    )
    .limit(1);
  if (open) return;

  await tx
    .update(commentNotificationsTable)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(commentNotificationsTable.commentId, commentId),
        eq(commentNotificationsTable.kind, CommentNotificationKind.Report),
        isNull(commentNotificationsTable.readAt),
      ),
    );
}

/** The ids of every admin. */
function adminIds(tx: Tx): Promise<{ id: number }[]> {
  return tx.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.isAdmin, true));
}
