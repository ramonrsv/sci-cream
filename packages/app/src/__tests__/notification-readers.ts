import { hash } from "bcryptjs";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/lib/database/client";
import {
  announcementReadsTable,
  commentNotificationsTable,
  commentsTable,
  usersTable,
} from "@/lib/database/schema";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { SEED_COMMENTS, TEST_USER_B } from "@/__tests__/seed-assets";

/**
 * A user of the browser suites' own, who reads notifications written for them alone.
 *
 * The seeded users stay as they are, so a spec running beside these sees their usual badge. Each
 * reader signed up in 2030, after every announcement a real run makes, since a user is only shown
 * announcements made after they signed up: the drawer then holds just what a spec puts there.
 */
export interface NotificationReader {
  name: string;
  email: string;
  password: string;
}

/** When every reader signed up. */
export const READER_SIGNED_UP_AT = new Date("2030-01-01T00:00:00Z");

/** A reader for one spec and project, so specs and browsers running at once don't share one. */
export function notificationReader(spec: string, project: string): NotificationReader {
  return {
    name: "Nora Reader",
    email: `notifications-${spec}-${project}@sci-cream.ca`,
    password: "password123",
  };
}

/** Make `reader` afresh, with no notifications, and return their id. */
export async function createReader(reader: NotificationReader): Promise<number> {
  await removeReader(reader);
  // The lowest cost bcrypt takes: the password guards nothing, and the sign-in only checks it.
  const passwordHash = await hash(reader.password, 4);
  const [row] = await db
    .insert(usersTable)
    .values({
      name: reader.name,
      email: reader.email,
      passwordHash,
      createdAt: READER_SIGNED_UP_AT,
    })
    .returning({ id: usersTable.id });
  return row.id;
}

/** Remove `reader` and their notifications, if they exist. */
export async function removeReader(reader: NotificationReader): Promise<void> {
  const rows = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, reader.email));
  const ids = rows.map(({ id }) => id);
  if (ids.length === 0) return;
  await db
    .delete(commentNotificationsTable)
    .where(inArray(commentNotificationsTable.recipient, ids));
  await db.delete(announcementReadsTable).where(inArray(announcementReadsTable.userId, ids));
  await db.delete(usersTable).where(inArray(usersTable.id, ids));
}

/** The seeded comments a reader is notified about, as named in {@link SEED_COMMENTS}. */
export const SEEDED = {
  /** Tester A's comment on the welcome post, the one tester B reported */
  reportedRoot: SEED_COMMENTS[0].body,
  /** Tester B's reply to it */
  reply: SEED_COMMENTS[0].replies![0].body,
  /** Tester B's own comment on the welcome post */
  secondRoot: SEED_COMMENTS[1].body,
  /** Tester A's comment on the Getting started docs page */
  docs: SEED_COMMENTS[2].body,
} as const;

/** A notification to give a reader: about which seeded comment, why, when, and whether read. */
export interface ReaderNotification {
  kind: CommentNotificationKind;
  comment: string;
  at: Date;
  read?: boolean;
}

/** The id and author of the standing seeded comment whose body is `body`. */
async function seededComment(body: string): Promise<{ id: number; author: number }> {
  const [row] = await db
    .select({ id: commentsTable.id, author: commentsTable.author })
    .from(commentsTable)
    .where(and(eq(commentsTable.body, body), isNull(commentsTable.deletedAt)));
  if (!row) throw new Error(`Seeded comment not found: ${body}`);
  return row;
}

/**
 * Give the reader `notifications`, returning their ids in order. The actor is the comment's
 * author, or for a report, tester B, who filed the seeded one.
 */
export async function notifyReader(
  readerId: number,
  notifications: ReaderNotification[],
): Promise<number[]> {
  const [reporter] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, TEST_USER_B.email));

  const ids: number[] = [];
  for (const { kind, comment, at, read } of notifications) {
    const { id: commentId, author } = await seededComment(comment);
    const [row] = await db
      .insert(commentNotificationsTable)
      .values({
        recipient: readerId,
        kind,
        commentId,
        actor: kind === CommentNotificationKind.Report ? reporter.id : author,
        createdAt: at,
        readAt: read ? at : null,
      })
      .returning({ id: commentNotificationsTable.id });
    ids.push(row.id);
  }
  return ids;
}

/** The id of the standing seeded comment whose body is `body`. */
export async function seededCommentId(body: string): Promise<number> {
  return (await seededComment(body)).id;
}

/** Which of the reader's comment notifications are read, by id. */
export async function readState(readerId: number): Promise<Map<number, boolean>> {
  const rows = await db
    .select({ id: commentNotificationsTable.id, readAt: commentNotificationsTable.readAt })
    .from(commentNotificationsTable)
    .where(eq(commentNotificationsTable.recipient, readerId));
  return new Map(rows.map(({ id, readAt }) => [id, readAt !== null]));
}
