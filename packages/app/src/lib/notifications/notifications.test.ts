import { describe, expect, test } from "vitest";

import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { DataError } from "@/lib/result";
import {
  MAX_ANNOUNCEMENT_BODY_CHARS,
  MAX_ANNOUNCEMENT_TITLE_CHARS,
  NotificationError,
  isInAppPath,
  validateAnnouncement,
} from "@/lib/notifications/notifications";

describe("isInAppPath", () => {
  test.each(["/", "/blog/a-post", "/docs/reference/dairy#milk", "/calculator?x=1"])(
    "accepts %s",
    (href) => expect(isInAppPath(href)).toBe(true),
  );

  test.each([
    ["another site's address", "https://example.com"],
    ["a protocol-relative address", "//example.com"],
    ["a backslash that browsers read as a slash", "/\\example.com"],
    ["a relative path", "blog/a-post"],
    ["a script", "javascript:alert(1)"],
    ["whitespace", "/blog/a post"],
    ["nothing", ""],
  ])("refuses %s", (_, href) => expect(isInAppPath(href)).toBe(false));
});

describe("validateAnnouncement", () => {
  test("trims every field and makes empty optional ones null", () => {
    expect(
      validateAnnouncement({
        title: "  v1.2  ",
        body: "   ",
        href: " ",
        audience: AnnouncementAudience.Everyone,
      }),
    ).toEqual({
      ok: true,
      value: { title: "v1.2", body: null, href: null, audience: AnnouncementAudience.Everyone },
    });
  });

  test("keeps a body and an in-app link", () => {
    const result = validateAnnouncement({
      title: "v1.2",
      body: "Faster charts.",
      href: "/blog/v1-2",
      audience: AnnouncementAudience.Admins,
    });
    expect(result).toEqual({
      ok: true,
      value: {
        title: "v1.2",
        body: "Faster charts.",
        href: "/blog/v1-2",
        audience: AnnouncementAudience.Admins,
      },
    });
  });

  test.each([
    ["an empty title", { title: "  " }, NotificationError.EmptyTitle],
    [
      "a long title",
      { title: "x".repeat(MAX_ANNOUNCEMENT_TITLE_CHARS + 1) },
      NotificationError.TitleTooLong,
    ],
    [
      "a long body",
      { body: "x".repeat(MAX_ANNOUNCEMENT_BODY_CHARS + 1) },
      NotificationError.BodyTooLong,
    ],
    ["an off-site link", { href: "https://example.com" }, NotificationError.BadLink],
    ["an unknown audience", { audience: "nobody" as AnnouncementAudience }, DataError.Invalid],
  ])("refuses %s", (_, change, error) => {
    expect(
      validateAnnouncement({ title: "v1.2", audience: AnnouncementAudience.Everyone, ...change }),
    ).toEqual({ ok: false, error });
  });
});
