"use client";

import { useMemo } from "react";
import { useSession } from "next-auth/react";

import { Category, type IngredientSpecJson } from "@workspace/sci-cream";

import { IngredientSearch } from "@/app/_components/ingredient-search";
import { useSessionResources } from "@/lib/resources/session";

/**
 * Coerce a DB row's `spec` field (JSON column) into an `IngredientSpecJson`.
 *
 * The seed code stores specs via `JSON.stringify(spec)` into a `json()` column, so depending on
 * how Drizzle/PG round-trips it we may get a parsed object or a JSON-encoded string. Accept both,
 * returning `undefined` for malformed data, such as a category that is no `Category` name.
 */
function toSpecJson(value: unknown): IngredientSpecJson | undefined {
  const candidate: unknown = typeof value === "string" ? safeJsonParse(value) : value;
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    "name" in candidate &&
    "category" in candidate &&
    (Object.values(Category) as unknown[]).includes(candidate.category)
  ) {
    return candidate as IngredientSpecJson;
  }
  return undefined;
}

/** Parse a JSON string, returning `undefined` on any parse error rather than throwing */
function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** The ingredients browser: inspect specs from embedded data and the user's saved library */
export function IngredientsView() {
  const { userIngredientSpecs, userIngredientSpecsLoaded } = useSessionResources();
  const { status: sessionStatus } = useSession();

  const savedSpecs = useMemo(
    () =>
      userIngredientSpecs
        .map((row) => toSpecJson(row.spec))
        .filter((s): s is IngredientSpecJson => s !== undefined),
    [userIngredientSpecs],
  );

  return (
    <div className="page-gutters page-margins mx-auto max-w-5xl">
      <IngredientSearch
        savedSpecs={savedSpecs}
        savedSpecsPending={sessionStatus !== "unauthenticated" && !userIngredientSpecsLoaded}
      />
    </div>
  );
}
