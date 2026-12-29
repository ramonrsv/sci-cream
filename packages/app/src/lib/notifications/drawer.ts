import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { NotificationType, type NotificationJson } from "@/lib/notifications/notifications";

/**
 * What the bell and the notifications drawer show, kept apart from the components so it can be
 * tested on its own: how often to check, the badge, the filters and groups, and each entry's text.
 */

/** How often the bell checks the unread count while the user is active. */
export const NOTIFICATION_POLL_INTERVAL_MS = 60 * 1000;

/** How long without input before the bell stops checking, until the user is back. */
export const NOTIFICATION_IDLE_AFTER_MS = 5 * 60 * 1000;

/** Fewest milliseconds between two checks, so that events arriving together check once. */
export const NOTIFICATION_POLL_GAP_MS = 5 * 1000;

/** Largest count the badge spells out; above it the badge reads `9+`. */
export const MAX_BADGE_COUNT = 9;

/** The badge text for `count` unread notifications, or null for none. */
export function unreadBadgeText(count: number): string | null {
  if (count <= 0) return null;
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(count);
}

/** Which notifications the drawer lists. The values are the toggle's labels. */
export enum NotificationFilter {
  All = "All",
  Unread = "Unread",
}

/** The drawer's sections, by the day each entry arrived. The values are the headings. */
export enum NotificationGroup {
  Today = "Today",
  Earlier = "Earlier",
}

/** One section of the drawer's list. */
export interface NotificationSection {
  group: NotificationGroup;
  entries: NotificationJson[];
}

/** A key naming one notification among both types, as `Comment:12` or `Announcement:3`. */
export function notificationKey(notification: NotificationJson): string {
  return `${notification.type}:${notification.id}`;
}

/** The notifications `filter` keeps, in the order given. */
export function filterNotifications(
  notifications: NotificationJson[],
  filter: NotificationFilter,
): NotificationJson[] {
  return filter === NotificationFilter.Unread
    ? notifications.filter((notification) => !notification.read)
    : notifications;
}

/** True when `iso` falls on the same local calendar day as `now`. */
function isSameLocalDay(iso: string, now: Date): boolean {
  const then = new Date(iso);
  return (
    then.getFullYear() === now.getFullYear() &&
    then.getMonth() === now.getMonth() &&
    then.getDate() === now.getDate()
  );
}

/**
 * Split `notifications`, newest first as fetched, into what arrived today in the user's own time
 * zone and what came earlier. A section with nothing in it is left out.
 */
export function groupNotifications(
  notifications: NotificationJson[],
  now: Date = new Date(),
): NotificationSection[] {
  const today = notifications.filter((n) => isSameLocalDay(n.createdAt, now));
  const earlier = notifications.filter((n) => !isSameLocalDay(n.createdAt, now));
  return [
    { group: NotificationGroup.Today, entries: today },
    { group: NotificationGroup.Earlier, entries: earlier },
  ].filter((section) => section.entries.length > 0);
}

/** What a comment notification says happened, after the name of whoever did it. */
const COMMENT_NOTIFICATION_ACTIONS: Record<CommentNotificationKind, string> = {
  [CommentNotificationKind.Reply]: "replied to your comment",
  [CommentNotificationKind.Thread]: "commented in a thread you're in",
  [CommentNotificationKind.Comment]: "left a new comment",
  [CommentNotificationKind.Report]: "reported a comment",
};

/** An entry's two lines of text: who did what or the announcement's title, then the detail. */
export interface NotificationText {
  /** The name to set in bold before `action`, or null for an announcement. */
  actor: string | null;
  /** What happened, or the announcement's title. */
  action: string;
  /** The comment's excerpt or the announcement's body, if there is one. */
  detail: string | null;
}

/** The text of one entry in the drawer. */
export function notificationText(notification: NotificationJson): NotificationText {
  if (notification.type === NotificationType.Comment) {
    return {
      actor: notification.actorDisplayName,
      action: COMMENT_NOTIFICATION_ACTIONS[notification.kind],
      detail: notification.excerpt || null,
    };
  }
  return { actor: null, action: notification.title, detail: notification.body ?? null };
}

/** Where reading an entry takes the user, or null for an announcement with no link. */
export function notificationHref(notification: NotificationJson): string | null {
  return notification.href ?? null;
}
