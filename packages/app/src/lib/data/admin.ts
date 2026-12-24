"use server";

import { count, countDistinct, isNull, min, sql, type Column } from "drizzle-orm";

import { NEW_WINDOW_DAYS } from "@/lib/admin";
import { makeAction } from "@/lib/data/support/action";
import { requireAdmin } from "@/lib/data/support/session";
import { db } from "@/lib/database/client";
import {
  batchesTable,
  commentReportsTable,
  commentsTable,
  ingredientsTable,
  recipesTable,
  recipeVersionsTable,
  usersTable,
} from "@/lib/database/schema";
import { log } from "@/lib/log";
import { DataError, ok, type Result } from "@/lib/result";

/** Server actions for the admin console's overview and rail. Admin only, and read only. */

const action = makeAction(log.child({ mod: "data/admin" }));

/** How many rows of one kind there are, and how many came in the last `NEW_WINDOW_DAYS`. */
export type AdminTotal = { total: number; recent: number };

/** Site-wide counts, across every user. */
export type AdminTotalsJson = {
  users: AdminTotal;
  recipes: AdminTotal;
  versions: AdminTotal;
  batches: AdminTotal;
  /** `users` have saved one or more. No recent count, as ingredients do not record when saved. */
  ingredients: { total: number; users: number };
  /** Deleted comments are left out, whether or not a tombstone still holds their place. */
  comments: AdminTotal;
  /** `oldestAt` is ISO 8601, and absent when no report is open. */
  openReports: { total: number; oldestAt?: string };
};

/**
 * The columns of an `AdminTotal`, over a table that records when each row was created.
 *
 * The SQL aliases carry `name`, as Drizzle leaves off the subquery's name when it selects them.
 */
function totalColumns(name: string, createdAt: Column) {
  return {
    total: count().as(`${name}_total`),
    recent: sql`COUNT(*) FILTER (
      WHERE ${createdAt} > now() - make_interval(days => ${NEW_WINDOW_DAYS})
    )`
      .mapWith(Number)
      .as(`${name}_recent`),
  };
}

/**
 * The totals on the admin console's overview.
 *
 * Only what users saved is counted: the built-in recipes and ingredients are not in the database.
 * Each count is a subquery of one row, joined into a single query, so all come from one snapshot.
 */
export async function fetchAdminTotals(): Promise<Result<AdminTotalsJson>> {
  const act = action("fetchAdminTotals");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const users = db.select(totalColumns("users", usersTable.createdAt)).from(usersTable).as("users");
  const recipes = db
    .select(totalColumns("recipes", recipesTable.createdAt))
    .from(recipesTable)
    .as("recipes");
  const versions = db
    .select(totalColumns("versions", recipeVersionsTable.createdAt))
    .from(recipeVersionsTable)
    .as("versions");
  const batches = db
    .select(totalColumns("batches", batchesTable.createdAt))
    .from(batchesTable)
    .as("batches");
  const ingredients = db
    .select({
      total: count().as("ingredients_total"),
      users: countDistinct(ingredientsTable.user).as("ingredients_users"),
    })
    .from(ingredientsTable)
    .as("ingredients");
  const comments = db
    .select(totalColumns("comments", commentsTable.createdAt))
    .from(commentsTable)
    .where(isNull(commentsTable.deletedAt))
    .as("comments");
  const openReports = db
    .select({
      total: count().as("open_reports_total"),
      oldestAt: min(commentReportsTable.createdAt).as("open_reports_oldest_at"),
    })
    .from(commentReportsTable)
    .where(isNull(commentReportsTable.resolvedAt))
    .as("openReports");

  const [row] = await db
    .select()
    .from(users)
    .crossJoin(recipes)
    .crossJoin(versions)
    .crossJoin(batches)
    .crossJoin(ingredients)
    .crossJoin(comments)
    .crossJoin(openReports);

  const { openReports: open, ...totals } = row;
  return ok({
    ...totals,
    openReports: {
      total: open.total,
      ...(open.oldestAt != null && { oldestAt: open.oldestAt.toISOString() }),
    },
  });
}

/** How many reports are open, for the admin console's rail, which every page of it shows. */
export async function fetchOpenReportCount(): Promise<Result<number>> {
  const act = action("fetchOpenReportCount");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const [row] = await db
    .select({ total: count() })
    .from(commentReportsTable)
    .where(isNull(commentReportsTable.resolvedAt));

  return ok(row.total);
}
