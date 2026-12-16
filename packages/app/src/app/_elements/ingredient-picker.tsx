"use client";

import { useMemo, useState } from "react";
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { Search } from "lucide-react";

import {
  allSpecEntries,
  isSpecEntryAlias,
  specEntryName,
  type Bridge,
  type Category,
} from "@workspace/sci-cream";

import { CategoryDot, bridgeIngredientCategory } from "@/app/_elements/category-dot";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import {
  INGREDIENT_PICKER_LIST_MAX_HEIGHT_PX,
  INGREDIENT_PICKER_OPTION_HEIGHT_PX,
} from "@/lib/styles/sizes";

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
    if (!isSpecEntryAlias(entry)) categories.set(entry.name, entry.category as Category);
  }
  return new Map<string, Omit<PickerIngredient, "name">>(
    allSpecEntries.map((entry) =>
      isSpecEntryAlias(entry)
        ? [specEntryName(entry), { category: categories.get(entry.for), aliasFor: entry.for }]
        : [specEntryName(entry), { category: entry.category as Category }],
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
  const query = q.trim().toLowerCase();
  if (query === "") return [...ingredients];

  const rank = ({ name, aliasFor, category }: PickerIngredient): number | undefined => {
    const lower = name.toLowerCase();
    if (lower === query) return 0;
    if (lower.startsWith(query)) return 1;
    const at = lower.indexOf(query);
    if (at > 0) return /[\s(,/-]/.test(lower[at - 1]) ? 2 : 3;
    if (aliasFor?.toLowerCase().includes(query) || category?.toLowerCase().includes(query)) {
      return 4;
    }
    return undefined;
  };

  const ranked: PickerIngredient[][] = [[], [], [], [], []];
  for (const ingredient of ingredients) {
    const r = rank(ingredient);
    if (r !== undefined) ranked[r].push(ingredient);
  }
  return ranked.flat();
}

/**
 * The names of the ingredients picked most recently, newest first, kept in `localStorage`, and a
 * function to record a pick. Shared by every picker, so a pick in one shows first in the next.
 */
export function useRecentIngredients(): [string[], (name: string) => void] {
  const [recent, setRecent] = usePersistedState<string[]>(STORAGE_KEYS.recentIngredients, [], {
    isValid: (value) => Array.isArray(value) && value.every((v) => typeof v === "string"),
  });

  const recordPick = (name: string) =>
    setRecent((prev) => [name, ...prev.filter((n) => n !== name)].slice(0, RECENT_INGREDIENTS_MAX));

  return [recent, recordPick];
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
  const [query, setQuery] = useState("");

  const byName = useMemo(
    () => new Map(ingredients.map((ingredient) => [ingredient.name, ingredient])),
    [ingredients],
  );

  const recentIngredients = recent.flatMap((name) => byName.get(name) ?? []);
  const options =
    query.trim() === ""
      ? [...recentIngredients, ...ingredients.filter(({ name }) => !recent.includes(name))]
      : matchPickerIngredients(ingredients, query);

  const label =
    query.trim() !== "" ? "Matches" : recentIngredients.length > 0 ? "Recent, then all" : "All";

  return (
    <Combobox<PickerIngredient | null>
      value={null}
      onChange={(ingredient) => ingredient && onPick(ingredient.name)}
      by="name"
      virtual={{ options }}
    >
      <div className="border-brd flex items-center gap-2 border-b px-2.5 py-2">
        <Search size={15} className="text-secondary shrink-0" aria-hidden />
        <ComboboxInput
          autoFocus
          className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          data-testid="ingredient-picker-input"
        />
      </div>
      <div className="text-secondary px-3 pt-1.5 text-xs font-medium tracking-wide uppercase">
        {label}
      </div>
      {/*
        Virtual: only the options in view are rendered, since rendering all few hundred ingredients
        made the picker slow to open. The list needs its height up front to know how many fit. Keyed
        by the query, so a pasted query activates its first match, not a stale position.
      */}
      <ComboboxOptions
        key={query}
        static
        className="m-1 overflow-y-auto"
        style={{
          height: Math.min(
            options.length * INGREDIENT_PICKER_OPTION_HEIGHT_PX,
            INGREDIENT_PICKER_LIST_MAX_HEIGHT_PX,
          ),
        }}
        data-testid="ingredient-picker-options"
      >
        {({ option: ingredient }: { option: PickerIngredient }) => (
          <ComboboxOption
            value={ingredient}
            className="select-option w-full rounded-md"
            data-testid="ingredient-picker-option"
          >
            <CategoryDot category={ingredient.category} className="mr-1" />
            <span className="min-w-0 flex-1 truncate">{ingredient.name}</span>
            <span className="text-secondary shrink-0 text-xs">
              {inRecipe.has(ingredient.name)
                ? "in recipe"
                : ingredient.userDefined
                  ? "Yours"
                  : ingredient.category}
            </span>
          </ComboboxOption>
        )}
      </ComboboxOptions>
      {options.length === 0 && (
        <div className="text-secondary px-3 py-2 text-sm">
          No ingredients match. Try a category, such as “stabilizer”.
        </div>
      )}
      <div className="border-brd text-secondary border-t px-3 py-1.5 text-xs">
        ↑ ↓ to choose · Enter to pick · Esc to close
      </div>
    </Combobox>
  );
}
