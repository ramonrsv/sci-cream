import {
  isAnnouncementAudience,
  type AnnouncementAudience,
} from "@/lib/notifications/announcement-audience";
import { type CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { DataError, DATA_ERROR_MESSAGES, type Result } from "@/lib/result";

/**
 * Shapes and pure helpers for notifications and announcements: the limits the database repeats as
 * `check` constraints, announcement validation, and the wire types the server actions return.
 */

/** Longest announcement title accepted; the database repeats the cap as a `check` constraint. */
export const MAX_ANNOUNCEMENT_TITLE_CHARS = 120;

/** Longest announcement body accepted; the database repeats the cap as a `check` constraint. */
export const MAX_ANNOUNCEMENT_BODY_CHARS = 1000;

/** An announcement to send, as an admin fills it in. */
export interface AnnouncementInput {
  title: string;
  body?: string;
  /** An in-app path the announcement links to, such as `/blog/some-post`. */
  href?: string;
  audience: AnnouncementAudience;
}

/** An announcement as validated: trimmed, with empty optional fields made null. */
export interface ValidAnnouncement {
  title: string;
  body: string | null;
  href: string | null;
  audience: AnnouncementAudience;
}

/**
 * Why a notification action refused, beyond the {@link DataError}s every action shares.
 * The string values cross the server-action boundary, so renaming one is a protocol change.
 */
export enum NotificationError {
  EmptyTitle = "empty-title",
  TitleTooLong = "title-too-long",
  BodyTooLong = "body-too-long",
  /** The link is not a path on this site. */
  BadLink = "bad-link",
}

/** Result of a notification action: the shared failures, plus this domain's own. */
export type NotificationResult<T> = Result<T, NotificationError>;

/** Human-readable text for anything a notification action can refuse with. */
export const NOTIFICATION_ERROR_MESSAGES: Record<DataError | NotificationError, string> = {
  ...DATA_ERROR_MESSAGES,
  [NotificationError.EmptyTitle]: "Give the announcement a title.",
  [NotificationError.TitleTooLong]: `Titles are limited to ${MAX_ANNOUNCEMENT_TITLE_CHARS} characters.`,
  [NotificationError.BodyTooLong]: `Announcements are limited to ${MAX_ANNOUNCEMENT_BODY_CHARS} characters.`,
  [NotificationError.BadLink]: "Links must be a path on this site, starting with /.",
};

/**
 * True when `href` is a path on this site.
 *
 * Browsers read `//host` and `/\host` as another site's address, so a leading slash alone is not
 * enough. Whitespace and backslashes are refused anywhere, since no path here needs them.
 */
export function isInAppPath(href: string): boolean {
  return /^\/(?![/\\])[^\s\\]*$/.test(href);
}

/** Trim and check an announcement, as `createAnnouncement` does before writing it. */
export function validateAnnouncement(
  input: AnnouncementInput,
): NotificationResult<ValidAnnouncement> {
  const title = input.title.trim();
  if (title.length === 0) return { ok: false, error: NotificationError.EmptyTitle };
  if (title.length > MAX_ANNOUNCEMENT_TITLE_CHARS) {
    return { ok: false, error: NotificationError.TitleTooLong };
  }

  const body = input.body?.trim() || null;
  if (body !== null && body.length > MAX_ANNOUNCEMENT_BODY_CHARS) {
    return { ok: false, error: NotificationError.BodyTooLong };
  }

  const href = input.href?.trim() || null;
  if (href !== null && !isInAppPath(href)) return { ok: false, error: NotificationError.BadLink };

  if (!isAnnouncementAudience(input.audience)) {
    return { ok: false, error: DataError.Invalid };
  }

  return { ok: true, value: { title, body, href, audience: input.audience } };
}

/** An announcement as sent to the client. */
export interface AnnouncementJson {
  id: number;
  audience: AnnouncementAudience;
  title: string;
  body?: string;
  href?: string;
  /** ISO 8601, stringified server-side so the payload stays serializable. */
  createdAt: string;
}

/** What one entry of a user's notifications is about. The values cross the server-action line. */
export enum NotificationType {
  /** A row of `comment_notifications`, about one comment. */
  Comment = "Comment",
  /** An announcement, shown to many users at once. */
  Announcement = "Announcement",
}

/** Every notification type. */
export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  NotificationType.Comment,
  NotificationType.Announcement,
];

/** True for a value that is exactly one of the notification types. */
export function isNotificationType(value: unknown): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly unknown[]).includes(value);
}

/** Most characters of a comment a notification quotes. */
export const NOTIFICATION_EXCERPT_CHARS = 140;

/** Most notifications one fetch returns. */
export const MAX_NOTIFICATIONS_PER_FETCH = 50;

/** One entry of a user's notifications, a comment notification or an announcement. */
export type NotificationJson =
  | {
      type: NotificationType.Comment;
      id: number;
      kind: CommentNotificationKind;
      /** Who wrote the comment, or for a report, who filed the latest one. */
      actorDisplayName: string;
      /** The comment's start as plain text, at most {@link NOTIFICATION_EXCERPT_CHARS} long. */
      excerpt: string;
      /** Where reading it takes the user: the comment's page, or the queue for a report. */
      href: string;
      read: boolean;
      /** ISO 8601, stringified server-side so the payload stays serializable. */
      createdAt: string;
    }
  | (AnnouncementJson & { type: NotificationType.Announcement; read: boolean });

/** Names one entry of a user's notifications, to mark it read. */
export interface NotificationRef {
  type: NotificationType;
  id: number;
}

/** Most entries one call may mark read. */
export const MAX_NOTIFICATIONS_PER_MARK = 100;
