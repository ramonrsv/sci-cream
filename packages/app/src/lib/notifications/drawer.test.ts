import { describe, it, expect } from "vitest";

import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { NotificationType, type NotificationJson } from "@/lib/notifications/notifications";
import {
  NotificationFilter,
  NotificationGroup,
  filterNotifications,
  groupNotifications,
  notificationHref,
  notificationKey,
  notificationText,
  unreadBadgeText,
} from "./drawer";

/** A comment notification, read or not, at `createdAt`. */
function comment(
  id: number,
  createdAt: string,
  read = false,
  kind = CommentNotificationKind.Reply,
): NotificationJson {
  return {
    type: NotificationType.Comment,
    id,
    kind,
    actorDisplayName: "Ana",
    excerpt: "Nice curve",
    href: `/blog/post#comment-${id}`,
    read,
    createdAt,
  };
}

/** An announcement, read or not, at `createdAt`. */
function announcement(id: number, createdAt: string, read = false): NotificationJson {
  return {
    type: NotificationType.Announcement,
    id,
    audience: AnnouncementAudience.Everyone,
    title: "Version 2 is out",
    read,
    createdAt,
  };
}

describe("unreadBadgeText", () => {
  it("shows nothing for no unread notifications", () => {
    expect(unreadBadgeText(0)).toBeNull();
    expect(unreadBadgeText(-1)).toBeNull();
  });

  it("spells out counts up to nine, and caps the rest", () => {
    expect(unreadBadgeText(1)).toBe("1");
    expect(unreadBadgeText(9)).toBe("9");
    expect(unreadBadgeText(10)).toBe("9+");
    expect(unreadBadgeText(250)).toBe("9+");
  });
});

describe("notificationKey", () => {
  it("tells a comment notification and an announcement with one id apart", () => {
    const at = "2026-12-01T10:00:00.000Z";
    expect(notificationKey(comment(3, at))).toBe(`${NotificationType.Comment}:3`);
    expect(notificationKey(announcement(3, at))).toBe(`${NotificationType.Announcement}:3`);
  });
});

describe("filterNotifications", () => {
  const list = [
    comment(1, "2026-12-01T10:00:00.000Z", false),
    announcement(2, "2026-12-01T09:00:00.000Z", true),
    comment(3, "2026-12-01T08:00:00.000Z", true),
  ];

  it("keeps every entry for All", () => {
    expect(filterNotifications(list, NotificationFilter.All)).toEqual(list);
  });

  it("keeps the unread entries for Unread, in order", () => {
    expect(filterNotifications(list, NotificationFilter.Unread)).toEqual([list[0]]);
  });
});

describe("groupNotifications", () => {
  // Built from local parts, so the test holds in any time zone.
  const now = new Date(2026, 11, 15, 14, 0);
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();

  it("puts today's entries first and the rest under Earlier", () => {
    const list = [comment(1, at(15, 13)), comment(2, at(15, 0)), announcement(3, at(14, 23))];
    expect(groupNotifications(list, now)).toEqual([
      { group: NotificationGroup.Today, entries: [list[0], list[1]] },
      { group: NotificationGroup.Earlier, entries: [list[2]] },
    ]);
  });

  it("leaves out a section with nothing in it", () => {
    const old = [comment(1, at(1, 9))];
    expect(groupNotifications(old, now)).toEqual([
      { group: NotificationGroup.Earlier, entries: old },
    ]);
    expect(groupNotifications([], now)).toEqual([]);
  });
});

describe("notificationText", () => {
  it("says who did what for each kind of comment notification", () => {
    const at = "2026-12-01T10:00:00.000Z";
    const actions = Object.values(CommentNotificationKind).map(
      (kind) => notificationText(comment(1, at, false, kind)).action,
    );
    expect(actions).toEqual([
      "replied to your comment",
      "commented in a thread you're in",
      "left a new comment",
      "reported a comment",
    ]);
    expect(notificationText(comment(1, at))).toMatchObject({ actor: "Ana", detail: "Nice curve" });
  });

  it("gives an announcement's title and body, with no actor", () => {
    const entry = { ...announcement(1, "2026-12-01T10:00:00.000Z"), body: "Faster sorbets" };
    expect(notificationText(entry)).toEqual({
      actor: null,
      action: "Version 2 is out",
      detail: "Faster sorbets",
    });
  });

  it("has no detail for an announcement without a body", () => {
    expect(notificationText(announcement(1, "2026-12-01T10:00:00.000Z")).detail).toBeNull();
  });
});

describe("notificationHref", () => {
  it("is the comment's link, or the announcement's if it has one", () => {
    const at = "2026-12-01T10:00:00.000Z";
    expect(notificationHref(comment(4, at))).toBe("/blog/post#comment-4");
    expect(notificationHref(announcement(1, at))).toBeNull();
    expect(notificationHref({ ...announcement(1, at), href: "/blog/x" })).toBe("/blog/x");
  });
});
