/**
 * What a comment thread hangs off. Two parts, because only one is a closed set: the *type* is a
 * vocabulary the app defines, while the *key* is open text the type gives meaning to — a markdown
 * slug today, an ingredient name or an `"Author: Name"` recipe composite later.
 *
 * The source of truth for the type half: `schema.ts` builds the `comment_subject_type` enum from
 * {@link CommentSubjectType}, as `categoryEnum` comes from the crate's `Category`, so the TS enum
 * and the database type cannot drift.
 */

/** A kind of thing a comment thread can hang off. Order is the Postgres enum's own order. */
export enum CommentSubjectType {
  /** A blog post. */
  Blog = "blog",
  /** A docs page, the Reference's chapters included. */
  Docs = "docs",
}

/** Every {@link CommentSubjectType}, in the order the admin console offers them. */
export const COMMENT_SUBJECT_TYPES: readonly CommentSubjectType[] = [
  CommentSubjectType.Blog,
  CommentSubjectType.Docs,
];

/** The thing a thread hangs off: a closed `type` plus the open `key` that type gives meaning to. */
export interface CommentSubject {
  type: CommentSubjectType;
  key: string;
}

/** The titles of the pages with a thread, by type and then by key. */
export type CommentSubjectTitles = Record<CommentSubjectType, Record<string, string>>;

/** What each type's pages are called in front of a title. */
export const SUBJECT_TYPE_LABELS: Record<CommentSubjectType, string> = {
  [CommentSubjectType.Blog]: "Blog",
  [CommentSubjectType.Docs]: "Docs",
};

/** Type guard for a value off the wire; a forged type fails validation, not the insert. */
export function isCommentSubjectType(value: unknown): value is CommentSubjectType {
  return typeof value === "string" && (COMMENT_SUBJECT_TYPES as readonly string[]).includes(value);
}

/** Type guard for a whole subject, shape included; neither half can be assumed to be a string. */
export function isCommentSubject(value: unknown): value is CommentSubject {
  if (typeof value !== "object" || value === null) return false;
  const { type, key } = value as Partial<CommentSubject>;
  return isCommentSubjectType(type) && typeof key === "string" && key.length > 0;
}

/**
 * The page a subject is rendered on, used for the signed-out composer's `callbackUrl`.
 *
 * Both current sections mount their thread at `/{type}/{key}`; a later type whose route does not
 * follow that shape gets a branch here rather than at each call site.
 */
export function commentSubjectPath(subject: CommentSubject): string {
  return `/${subject.type}/${subject.key}`;
}

/** A subject as the admin console names it, `Docs: Getting Started`; by key if its page is gone. */
export function commentSubjectLabel(
  { type, key }: CommentSubject,
  titles: CommentSubjectTitles,
): string {
  return `${SUBJECT_TYPE_LABELS[type]}: ${titles[type][key] ?? key}`;
}

/** The `id` of a comment's card in its thread, which a link to the comment ends in. */
export function commentAnchor(id: number): string {
  return `comment-${id}`;
}

/** The address of one comment: its subject's page, at the comment itself. */
export function commentPath(subject: CommentSubject, id: number): string {
  return `${commentSubjectPath(subject)}#${commentAnchor(id)}`;
}
