/**
 * Why a user was notified about a comment. No server deps, so the `"use server"` data layer and
 * the client can both import it.
 *
 * Stored as the `comment_notification_kind` enum column. `Reply` and `Thread` go to people in a
 * thread: the root's author, then everyone else who has posted in it. `Comment` and `Report` go to
 * admins, for every new comment and every new report.
 */
export enum CommentNotificationKind {
  Reply = "Reply",
  Thread = "Thread",
  Comment = "Comment",
  Report = "Report",
}
