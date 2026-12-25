import { sql } from "drizzle-orm";
import {
  pgTable,
  primaryKey,
  unique,
  uniqueIndex,
  index,
  check,
  foreignKey,
  boolean,
  integer,
  real,
  text,
  pgEnum,
  json,
  timestamp,
} from "drizzle-orm/pg-core";

import { COMMENT_SUBJECT_TYPES } from "@/lib/comments/subject";
import { AnnouncementAudience } from "@/lib/notifications/announcement-audience";
import { CommentNotificationKind } from "@/lib/notifications/comment-notification-kind";
import { Rating } from "@/lib/rating";

import { Category } from "@workspace/sci-cream/enums";

// NOTE: drizzle-kit has a known bug (https://github.com/drizzle-team/drizzle-orm/issues/3274) where
// composite unique constraint columns are introspected in column-position order. If the schema
// definition order differs, every push issues a spurious DROP + ADD CONSTRAINT — and prompts about
// truncation once the table has rows. Workaround: define composite unique constraints with columns
// in table-definition order.

/** Drizzle ORM table definition for registered users. */
export const usersTable = pgTable("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull().unique(),
  passwordHash: text("password_hash"),
  /** Grants the admin console at `/admin`; set by hand, never by the app. */
  isAdmin: boolean("is_admin").notNull().default(false),
  /** Leaves signed-in visits out of Vercel's analytics; set by hand, never by the app. */
  trackingOptOut: boolean("tracking_opt_out").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type UserInsert = typeof usersTable.$inferInsert;
export type UserSelect = typeof usersTable.$inferSelect;

/** PostgreSQL enum type for ingredient categories, derived from the Rust `Category` enum. */
export const categoryEnum = pgEnum("category", Category);

/**
 * PostgreSQL enum type for a recorded verdict, derived from `Rating`. Domain-neutral so other
 * tables can reuse it, and declared worst-first so Postgres's own ordering matches the scale.
 */
export const ratingEnum = pgEnum("rating", Rating);

/** Drizzle ORM table definition for ingredients, keyed by name and user. */
export const ingredientsTable = pgTable(
  "ingredients",
  {
    name: text().notNull(),
    user: integer()
      .notNull()
      .references(() => usersTable.id),
    category: categoryEnum(),
    spec: json(),
  },
  (table) => [primaryKey({ columns: [table.name, table.user] })],
);

export type Ingredient = typeof ingredientsTable.$inferSelect;

/**
 * Drizzle ORM table definition for the identity of a user's saved recipe.
 *
 * One row per `(user, name)` pair; the actual recipe contents and per-snapshot metadata live in
 * {@link recipeVersionsTable} so each recipe can carry multiple versions over time.
 */
export const recipesTable = pgTable(
  "recipes",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    user: integer()
      .notNull()
      .references(() => usersTable.id),
    favourite: boolean().notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [unique("recipes_user_name_uq").on(table.name, table.user)],
);

export type RecipeInsert = typeof recipesTable.$inferInsert;
export type RecipeSelect = typeof recipesTable.$inferSelect;

/**
 * Drizzle ORM table definition for snapshots of a recipe.
 *
 * One row per `(recipe_id, version)` pair; `version` is a monotonically-increasing internal key
 * assigned by the server action that creates the snapshot. When a user opts into named versions,
 * `versionName` (e.g. `3.1`, `4.2-b`) holds the displayed value, unique per recipe. Comments and an
 * optional short `label` are scoped to the individual version, not the recipe identity.
 */
export const recipeVersionsTable = pgTable(
  "recipe_versions",
  {
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipesTable.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    recipe: json().notNull(),
    comments: text(),
    label: text(),
    versionName: text("version_name"),
    /** Grams of water evaporated during preparation; null when no evaporation was recorded */
    evaporation: real(),
    rating: ratingEnum(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.recipeId, table.version] }),
    uniqueIndex("recipe_versions_recipe_version_name_uq")
      .on(table.recipeId, table.versionName)
      .where(sql`${table.versionName} IS NOT NULL`),
  ],
);

export type RecipeVersionInsert = typeof recipeVersionsTable.$inferInsert;
export type RecipeVersionSelect = typeof recipeVersionsTable.$inferSelect;

/**
 * Drizzle ORM table definition for the identity of a user's saved batch: one weighing session over
 * one or more recipes, made on a calendar day. Weighted recipes live in {@link batchRecipesTable}.
 */
export const batchesTable = pgTable("batches", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  user: integer()
    .notNull()
    .references(() => usersTable.id),
  title: text(),
  // Calendar day the batch was made, `YYYY-MM-DD` local — text, so it never shifts timezone.
  date: text().notNull(),
  notes: text(),
  favourite: boolean().notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type BatchInsert = typeof batchesTable.$inferInsert;
export type BatchSelect = typeof batchesTable.$inferSelect;

/**
 * Drizzle ORM table definition for one recipe within a saved batch.
 *
 * `rows` holds the `[name, grams]` amounts exactly as weighed and is authoritative — `recipeId` /
 * `versionNumber` are provenance only and are never consulted for amounts. They form a composite
 * foreign key to {@link recipeVersionsTable} with `onDelete: "set null"`, so deleting a source
 * recipe (which cascades to its versions) nulls *both* provenance columns together rather than
 * corrupting the batch — and the `check` that keeps them set-or-clear together stays satisfied.
 *
 * `versionName` / `hasSiblings` are a snapshot of the version's display hints taken when the batch
 * was saved — deliberately *not* part of that foreign key, so they survive even once the source
 * version is deleted and `recipeId/versionNumber` are nulled out from under them.
 */
export const batchRecipesTable = pgTable(
  "batch_recipes",
  {
    batchId: integer("batch_id")
      .notNull()
      .references(() => batchesTable.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    name: text().notNull(),
    rows: json().notNull(),
    // Container color as its display name (e.g. `"Blue"`); null when the recipe carries no pick.
    color: text(),
    recipeId: integer("recipe_id"),
    versionNumber: integer("version_number"),
    versionName: text("version_name"),
    hasSiblings: boolean("has_siblings"),
  },
  (table) => [
    primaryKey({ columns: [table.batchId, table.position] }),
    foreignKey({
      name: "batch_recipes_version_fk",
      columns: [table.recipeId, table.versionNumber],
      foreignColumns: [recipeVersionsTable.recipeId, recipeVersionsTable.version],
    }).onDelete("set null"),
    check(
      "batch_recipes_ref_both_or_neither",
      sql`(${table.recipeId} IS NULL) = (${table.versionNumber} IS NULL)`,
    ),
  ],
);

export type BatchRecipeInsert = typeof batchRecipesTable.$inferInsert;
export type BatchRecipeSelect = typeof batchRecipesTable.$inferSelect;

/** PostgreSQL enum type for what a comment thread hangs off, from `COMMENT_SUBJECT_TYPES`. */
export const commentSubjectTypeEnum = pgEnum("comment_subject_type", COMMENT_SUBJECT_TYPES);

/**
 * Drizzle ORM table definition for a public comment on a blog post or docs page.
 *
 * Threading is one level deep: `parentId` null marks a root, and a reply's parent must itself be a
 * root. Postgres `CHECK` cannot inspect another row, so that rule is a validated precondition in
 * the action layer rather than a constraint here.
 *
 * `updatedAt` is null until the first edit, so it doubles as the "edited" marker without a second
 * column. `deletedAt` marks a tombstone — a comment whose body was blanked rather than removed;
 * when to tombstone instead of deleting is the action layer's policy, not a schema rule. Removing
 * a row takes its replies with it, through the self-referencing cascade.
 *
 * `deletedBy` records who deleted it, `deletedBy <> author` separating a moderator's removal from
 * a withdrawal. It holds the id rather than a flag so the acting moderator stays recoverable.
 */
export const commentsTable = pgTable(
  "comments",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    subjectType: commentSubjectTypeEnum("subject_type").notNull(),
    subjectKey: text("subject_key").notNull(),
    author: integer()
      .notNull()
      .references(() => usersTable.id),
    parentId: integer("parent_id"),
    body: text().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    /** Null until the comment is first edited; its presence is what renders the edited marker. */
    updatedAt: timestamp("updated_at"),
    /** Set on a root kept only to hold its replies; the body is emptied in the same statement. */
    deletedAt: timestamp("deleted_at"),
    /** Who deleted it: the author for a withdrawal, an admin for a moderator removal. */
    deletedBy: integer("deleted_by").references(() => usersTable.id),
  },
  (table) => [
    foreignKey({
      name: "comments_parent_id_fk",
      columns: [table.parentId],
      foreignColumns: [table.id],
    }).onDelete("cascade"),
    index("comments_subject_idx").on(table.subjectType, table.subjectKey, table.createdAt),
    check("comments_body_len", sql`char_length(${table.body}) <= 2000`),
    check(
      "comments_deleted_both_or_neither",
      sql`(${table.deletedAt} IS NULL) = (${table.deletedBy} IS NULL)`,
    ),
  ],
);

export type CommentInsert = typeof commentsTable.$inferInsert;
export type CommentSelect = typeof commentsTable.$inferSelect;

/**
 * Drizzle ORM table definition for a user's report of a comment.
 *
 * Keyed by `(comment_id, reporter)`, which makes "one report per user per comment" a property of
 * the key rather than something the action has to check. `resolvedAt` closes a report; the partial
 * index carries the open-report queue `/admin/reports` reads.
 */
export const commentReportsTable = pgTable(
  "comment_reports",
  {
    commentId: integer("comment_id")
      .notNull()
      .references(() => commentsTable.id, { onDelete: "cascade" }),
    reporter: integer()
      .notNull()
      .references(() => usersTable.id),
    reason: text(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => [
    primaryKey({ columns: [table.commentId, table.reporter] }),
    index("comment_reports_open_idx")
      .on(table.createdAt)
      .where(sql`${table.resolvedAt} IS NULL`),
  ],
);

export type CommentReportInsert = typeof commentReportsTable.$inferInsert;
export type CommentReportSelect = typeof commentReportsTable.$inferSelect;

/** PostgreSQL enum type for why a user hears of a comment, from `CommentNotificationKind`. */
export const commentNotificationKindEnum = pgEnum(
  "comment_notification_kind",
  CommentNotificationKind,
);

/**
 * Drizzle ORM table definition for one user's notification about a comment.
 *
 * One row per recipient, written in the transaction that posts the comment or files the report, so
 * a notification never names a comment that failed to land. The unique key holds one row per
 * recipient, kind and comment: a second report on the same comment refreshes the admin's row
 * rather than adding one. `actor` is whoever caused it — the comment's author, or the reporter.
 *
 * Deleting the comment takes its notifications with it; a tombstone keeps them, so readers filter
 * on the comment's `deletedAt` rather than relying on the cascade.
 */
export const commentNotificationsTable = pgTable(
  "comment_notifications",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    recipient: integer()
      .notNull()
      .references(() => usersTable.id),
    kind: commentNotificationKindEnum().notNull(),
    commentId: integer("comment_id")
      .notNull()
      .references(() => commentsTable.id, { onDelete: "cascade" }),
    actor: integer()
      .notNull()
      .references(() => usersTable.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    /** Null until the recipient reads it, or until the report it is about is resolved. */
    readAt: timestamp("read_at"),
  },
  (table) => [
    unique("comment_notifications_recipient_kind_comment_key").on(
      table.recipient,
      table.kind,
      table.commentId,
    ),
    index("comment_notifications_recipient_idx").on(table.recipient, table.createdAt),
    index("comment_notifications_unread_idx")
      .on(table.recipient)
      .where(sql`${table.readAt} IS NULL`),
    index("comment_notifications_comment_idx").on(table.commentId),
  ],
);

export type CommentNotificationInsert = typeof commentNotificationsTable.$inferInsert;
export type CommentNotificationSelect = typeof commentNotificationsTable.$inferSelect;

/** PostgreSQL enum type for who an announcement is shown to, from `AnnouncementAudience`. */
export const announcementAudienceEnum = pgEnum("announcement_audience", AnnouncementAudience);

/**
 * Drizzle ORM table definition for an announcement shown to many users at once.
 *
 * One row per announcement rather than one per recipient, so a send costs a single insert however
 * many users there are. A user sees those made after their account was, so a new user does not
 * open to a backlog. `sourceKey` makes an automatic announcement idempotent: a blog post is
 * announced under `blog:<slug>`, and inserting it again does nothing. A manual send has none.
 *
 * `href` is an in-app path; the check keeps an announcement from sending anyone off-site.
 */
export const announcementsTable = pgTable(
  "announcements",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    audience: announcementAudienceEnum().notNull().default(AnnouncementAudience.Everyone),
    title: text().notNull(),
    body: text(),
    href: text(),
    sourceKey: text("source_key").unique(),
    /** The admin who sent it, or null for one the app made itself, such as a blog post's. */
    createdBy: integer("created_by").references(() => usersTable.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("announcements_created_idx").on(table.createdAt),
    check("announcements_title_len", sql`char_length(${table.title}) BETWEEN 1 AND 120`),
    check("announcements_body_len", sql`char_length(${table.body}) <= 1000`),
    // A path starting `//` or `/\` is read by browsers as another site's address.
    check("announcements_href_in_app", sql`${table.href} ~ '^/(?![/\\\\])'`),
  ],
);

export type AnnouncementInsert = typeof announcementsTable.$inferInsert;
export type AnnouncementSelect = typeof announcementsTable.$inferSelect;

/** Drizzle ORM table definition for a user having read an announcement. */
export const announcementReadsTable = pgTable(
  "announcement_reads",
  {
    announcementId: integer("announcement_id")
      .notNull()
      .references(() => announcementsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id),
    readAt: timestamp("read_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.announcementId, table.userId] })],
);

export type AnnouncementReadInsert = typeof announcementReadsTable.$inferInsert;
export type AnnouncementReadSelect = typeof announcementReadsTable.$inferSelect;
