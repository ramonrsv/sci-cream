"use client";

import {
  allSpecEntries,
  isSpecEntryAlias,
  specEntryName,
  type Bridge,
  type Category,
} from "@workspace/sci-cream";

import { CategoryDot, bridgeIngredientCategory } from "@/app/_elements/category-dot";
import { SearchPicker, rankByName, useRecentPicks } from "@/app/_elements/search-picker";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/** How many recently picked ingredients the picker remembers and lists first */
export const RECENT_INGREDIENTS_MAX = 8;

/** What the picker knows of an ingredient it offers: what to show and what a query can match */
export interface PickerIngredient {
  name: string;
  category?: Category;
  /** The ingredient an alias stands for, e.g. "3.25% Milk" for the alias "Whole Milk" */
  aliasFor?: string;
  /** Set for the user's own ingredient, which replaces a built-in of the same name */
  userDefined?: boolean;
}

/** Built-in ingredients by name: an alias takes the category of the ingredient it stands for */
const BUILT_IN_INFO: ReadonlyMap<string, Omit<PickerIngredient, "name">> = (() => {
  const categories = new Map<string, Category>();
  for (const entry of allSpecEntries) {
    if (!isSpecEntryAlias(entry)) categories.set(entry.name, entry.category);
  }
  return new Map<string, Omit<PickerIngredient, "name">>(
    allSpecEntries.map((entry) =>
      isSpecEntryAlias(entry)
        ? [specEntryName(entry), { category: categories.get(entry.for), aliasFor: entry.for }]
        : [specEntryName(entry), { category: entry.category }],
    ),
  );
})();

/**
 * Describe each of `names` for the picker, sorted by name: built-ins from the embedded data, and
 * the user's own (`userDefinedNames`) by asking `bridge` for their category, the slower path.
 */
export function makePickerIngredients(
  names: readonly string[],
  userDefinedNames: ReadonlySet<string>,
  bridge: Bridge,
): PickerIngredient[] {
  const sorted = [...names].sort((a, b) => a.localeCompare(b));
  return sorted.map((name) =>
    userDefinedNames.has(name) || !BUILT_IN_INFO.has(name)
      ? { name, category: bridgeIngredientCategory(bridge, name), userDefined: true }
      : { name, ...BUILT_IN_INFO.get(name) },
  );
}

/**
 * Rank `ingredients` for the query `q`: an exact name first, then names that start with it, names
 * with a word that does, names that contain it anywhere, and last those whose alias target or
 * category contains it. Each group keeps the given order.
 */
export function matchPickerIngredients(
  ingredients: readonly PickerIngredient[],
  q: string,
): PickerIngredient[] {
  return rankByName(
    ingredients,
    q,
    ({ name }) => name,
    ({ aliasFor, category }) => [aliasFor, category],
  );
}

/**
 * The names of the ingredients picked most recently, newest first, kept in `localStorage`, and a
 * function to record a pick. Shared by every picker, so a pick in one shows first in the next.
 */
export function useRecentIngredients(): [string[], (name: string) => void] {
  return useRecentPicks(STORAGE_KEYS.recentIngredients, RECENT_INGREDIENTS_MAX);
}

/**
 * Search list for choosing an ingredient: a query field over a list that matches by name, by an
 * alias's target, or by category. With no query it lists `recent` names first, then the rest.
 * Each option shows its category dot, and "in recipe" when `inRecipe` holds it, so a duplicate is
 * a choice the user makes knowingly. Arrow keys move through the list and Enter picks.
 *
 * Meant to sit in a popup: it focuses its field on mount, and `onPick` is where the caller closes
 * the popup. `placeholder` names the action, e.g. "Add an ingredient…" or "Replace with…".
 */
export function IngredientPicker({
  ingredients,
  recent,
  inRecipe,
  onPick,
  placeholder,
}: {
  ingredients: readonly PickerIngredient[];
  recent: readonly string[];
  inRecipe: ReadonlySet<string>;
  onPick: (name: string) => void;
  placeholder: string;
}) {
  return (
    <SearchPicker
      items={ingredients}
      keyOf={({ name }) => name}
      recent={recent}
      match={matchPickerIngredients}
      onPick={({ name }) => onPick(name)}
      placeholder={placeholder}
      emptyMessage="No ingredients match. Try a category, such as “stabilizer”."
      testIdPrefix="ingredient-picker"
      renderOption={(ingredient) => (
        <>
          <CategoryDot category={ingredient.category} className="mr-1" />
          <span className="min-w-0 flex-1 truncate">{ingredient.name}</span>
          <span className="text-secondary shrink-0 text-xs">
            {inRecipe.has(ingredient.name)
              ? "in recipe"
              : ingredient.userDefined
                ? "Yours"
                : ingredient.category}
          </span>
        </>
      )}
    />
  );
}
