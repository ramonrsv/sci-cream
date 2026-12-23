"use client";

import { BookOpen, Calculator } from "lucide-react";

import { SearchPicker, rankByName, useRecentPicks } from "@/app/_elements/search-picker";
import type { AddableRecipe } from "@/lib/batch/builder";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { RECIPE_PICKER_OPTION_ICON_SIZE } from "@/lib/styles/sizes";

/** How many recently added recipes the batch picker remembers and lists first */
export const RECENT_RECIPES_MAX = 5;

/** Whether `recipe` is a calculator slot, as opposed to a saved recipe */
const isSlot = (recipe: AddableRecipe) => recipe.id.startsWith("slot:");

/**
 * Rank `recipes` for the query `q` by name: an exact name first, then names that start with it,
 * names with a word that does, names that contain it, and last those whose qualifier (a slot's
 * "Recipe" or "Ref A", "3 versions") contains it. Each group keeps the given order.
 */
export function matchPickerRecipes(recipes: readonly AddableRecipe[], q: string): AddableRecipe[] {
  return rankByName(
    recipes,
    q,
    ({ name }) => name,
    ({ detail }) => [detail],
  );
}

/**
 * The source ids of the recipes added to a batch most recently, newest first, kept in
 * `localStorage`, and a function to record a pick. A slot's id is its position, so a recent slot
 * offers whatever that slot holds now.
 */
export function useRecentRecipes(): [string[], (id: string) => void] {
  return useRecentPicks(STORAGE_KEYS.makeRecipeRecent, RECENT_RECIPES_MAX);
}

/**
 * Search list for choosing a recipe to add to a batch, like the recipe editor's ingredient picker:
 * a query field over the calculator slots and saved recipes, matching by name. With no query it
 * lists `recent` ids first, then the rest. Each option shows where it comes from or its version
 * count, and adds "in batch" when `inBatch` holds its id, so adding it twice is a choice the user
 * makes knowingly.
 *
 * Meant to sit in a popup: it focuses its field on mount, and `onPick` is where the caller closes
 * the popup.
 */
export function RecipePicker({
  recipes,
  recent,
  inBatch,
  onPick,
  placeholder = "Add a recipe…",
}: {
  recipes: readonly AddableRecipe[];
  recent: readonly string[];
  inBatch: ReadonlySet<string>;
  onPick: (id: string) => void;
  placeholder?: string;
}) {
  return (
    <SearchPicker
      items={recipes}
      keyOf={({ id }) => id}
      recent={recent}
      match={matchPickerRecipes}
      onPick={({ id }) => onPick(id)}
      placeholder={placeholder}
      emptyMessage="No recipes match."
      testIdPrefix="recipe-picker"
      renderOption={(recipe) => {
        // The qualifier beside the name says it too, so the icon is left out of the option's name
        const Icon = isSlot(recipe) ? Calculator : BookOpen;
        const qualifier = recipe.detail ?? "Saved";
        return (
          <>
            <Icon
              size={RECIPE_PICKER_OPTION_ICON_SIZE}
              className="text-secondary mr-1 shrink-0"
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{recipe.name}</span>
            <span className="text-secondary shrink-0 text-xs">
              {inBatch.has(recipe.id) ? `${qualifier} · in batch` : qualifier}
            </span>
          </>
        );
      }}
    />
  );
}
