"use server";

import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  isNull,
  min,
  sql,
  type Column,
  type SQL,
} from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

import { CHART_WEEKS, NEW_WINDOW_DAYS, RECENT_SIGN_UPS } from "@/lib/admin";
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

/** What was created in one calendar week, across every user. */
export type AdminWeekJson = {
  /** The Monday it starts on, as `YYYY-MM-DD`. */
  start: string;
  users: number;
  recipes: number;
  versions: number;
  /** Those deleted since are left out, as they are of the totals. */
  comments: number;
};

/** When this week started: midnight on Monday, in the database's time zone as `created_at` is. */
const THIS_WEEK = sql`date_trunc('week', now()::timestamp)`;
/** When the first of the charted weeks started. */
const FIRST_WEEK = sql`${THIS_WEEK} - make_interval(weeks => ${CHART_WEEKS - 1})`;

/** How many of a table's rows were created in each charted week, leaving out weeks with none. */
function weeklyCounts(name: string, table: PgTable, createdAt: Column, filter?: SQL) {
  const week = sql`date_trunc('week', ${createdAt})`;
  return db
    .select({ week: week.as(`${name}_week`), total: count().as(`${name}_total`) })
    .from(table)
    .where(and(sql`${createdAt} >= ${FIRST_WEEK}`, filter))
    .groupBy(week)
    .as(name);
}

/**
 * What was created in each of the last `CHART_WEEKS` weeks, oldest first, for the admin console's
 * chart. The last is this week so far, and a week in which nothing was created counts zero.
 */
export async function fetchNewPerWeek(): Promise<Result<AdminWeekJson[]>> {
  const act = action("fetchNewPerWeek");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const users = weeklyCounts("users", usersTable, usersTable.createdAt);
  const recipes = weeklyCounts("recipes", recipesTable, recipesTable.createdAt);
  const versions = weeklyCounts("versions", recipeVersionsTable, recipeVersionsTable.createdAt);
  const comments = weeklyCounts(
    "comments",
    commentsTable,
    commentsTable.createdAt,
    isNull(commentsTable.deletedAt),
  );

  const start = sql`weeks.start`;
  const orZero = (total: SQL.Aliased<number>) => sql`COALESCE(${total}, 0)`.mapWith(Number);

  return ok(
    await db
      .select({
        start: sql<string>`to_char(${start}, 'YYYY-MM-DD')`,
        users: orZero(users.total),
        recipes: orZero(recipes.total),
        versions: orZero(versions.total),
        comments: orZero(comments.total),
      })
      .from(sql`generate_series(${FIRST_WEEK}, ${THIS_WEEK}, interval '1 week') AS weeks(start)`)
      .leftJoin(users, eq(users.week, start))
      .leftJoin(recipes, eq(recipes.week, start))
      .leftJoin(versions, eq(versions.week, start))
      .leftJoin(comments, eq(comments.week, start))
      .orderBy(start),
  );
}

/** One user as the admin console lists them. Their email is never part of it. */
export type AdminSignUpJson = {
  id: number;
  name: string;
  /** How many recipes they have saved, whenever they saved them. */
  recipes: number;
  /** ISO 8601, stringified server-side so the payload stays serializable. */
  createdAt: string;
};

/** The `RECENT_SIGN_UPS` newest users, newest first, for the admin console's overview. */
export async function fetchRecentSignUps(): Promise<Result<AdminSignUpJson[]>> {
  const act = action("fetchRecentSignUps");

  const admin = await requireAdmin();
  if (!admin) return act.refuse(DataError.Forbidden);

  const rows = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      recipes: count(recipesTable.id),
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .leftJoin(recipesTable, eq(recipesTable.user, usersTable.id))
    .groupBy(usersTable.id)
    .orderBy(desc(usersTable.createdAt), desc(usersTable.id))
    .limit(RECENT_SIGN_UPS);

  return ok(rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })));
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
