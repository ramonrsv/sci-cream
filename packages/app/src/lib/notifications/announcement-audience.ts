/**
 * Who an announcement is shown to. No server deps, so the `"use server"` data layer and the client
 * can both import it.
 *
 * Stored as the `announcement_audience` enum column.
 */
export enum AnnouncementAudience {
  Everyone = "Everyone",
  Admins = "Admins",
}

/** Every audience, widest first. */
export const ANNOUNCEMENT_AUDIENCES: readonly AnnouncementAudience[] = [
  AnnouncementAudience.Everyone,
  AnnouncementAudience.Admins,
];

/** True for a value that is exactly one of the audiences; guards the server-action boundary. */
export function isAnnouncementAudience(value: unknown): value is AnnouncementAudience {
  return (ANNOUNCEMENT_AUDIENCES as readonly unknown[]).includes(value);
}
