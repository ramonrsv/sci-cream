import { isCommentSubjectType, type CommentSubjectType } from "@/lib/comments/subject";

/** What narrows the admin console's list of comments, shared by the page and its server action. */

/** A mark that a comment can be listed for. */
export enum CommentFlag {
  /** A report on it is open. */
  Reported = "reported",
  /** Its author changed its text after posting it. */
  Edited = "edited",
  /** It answers another comment. */
  Reply = "reply",
  /** It was taken down, and only its tombstone is left. */
  Deleted = "deleted",
}

/** Every {@link CommentFlag}, in the order their chips show. */
export const COMMENT_FLAGS: readonly CommentFlag[] = [
  CommentFlag.Reported,
  CommentFlag.Edited,
  CommentFlag.Reply,
  CommentFlag.Deleted,
];

/** Which comments to list: those that pass every part of it. */
export interface CommentFilter {
  /** Text to find in a comment's body or its author's name, in any case; empty finds them all. */
  search: string;
  /** The section whose comments to list; absent for both. */
  subjectType?: CommentSubjectType;
  /** The marks a comment must have, all of them. */
  flags: CommentFlag[];
}

/** The filter that every comment passes. */
export const NO_COMMENT_FILTER: CommentFilter = { search: "", flags: [] };

/** Type guard for a filter off the wire, so that a forged one never reaches the query. */
export function isCommentFilter(value: unknown): value is CommentFilter {
  if (typeof value !== "object" || value === null) return false;
  const { search, subjectType, flags } = value as Partial<CommentFilter>;
  return (
    typeof search === "string" &&
    (subjectType === undefined || isCommentSubjectType(subjectType)) &&
    Array.isArray(flags) &&
    flags.every((flag) => COMMENT_FLAGS.includes(flag))
  );
}
