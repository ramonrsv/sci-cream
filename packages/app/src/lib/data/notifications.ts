"use server";

import { makeAction } from "@/lib/data/support/action";
import { requireAdmin } from "@/lib/data/support/session";
import { db } from "@/lib/database/client";
import { announcementsTable, type AnnouncementSelect } from "@/lib/database/schema";
import { log } from "@/lib/log";
import {
  validateAnnouncement,
  type AnnouncementInput,
  type AnnouncementJson,
  type NotificationResult,
} from "@/lib/notifications/notifications";
import { DataError, ok } from "@/lib/result";

/**
 * Server actions for notifications and announcements.
 *
 * Comment notifications are written by the comment actions themselves, through
 * `./support/notifications`; nothing here creates one. Identity comes from the session, as in
 * `./comments`.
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
