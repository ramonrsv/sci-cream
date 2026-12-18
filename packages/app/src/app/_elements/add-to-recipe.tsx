"use client";

import { useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { Calculator, Check, Plus } from "lucide-react";

import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { useRetainedStateSetter } from "@/lib/hooks/use-retained-state";
import { NAV_ITEMS } from "@/lib/nav";
import {
  addIngredientToStore,
  getRecipeStoresFromStorage,
  ingredientInStore,
  setRecipeStoresToStorage,
  type IngredientInStore,
  type RecipeStore,
} from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { DETAIL_PANEL_ACTION_ICON_SIZE, RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";

/** A recipe slot with nothing in it, for storage that holds fewer slots than asked for */
const EMPTY_STORE: RecipeStore = { name: "", serializedRows: "" };

/** Follow recipe changes another tab saves; this tab's own adds re-render through `countAdd` */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * Adds an ingredient to the calculator's recipe, the main slot, as a row with no quantity yet, and
 * stays on the page, so several can be added in turn. Once the recipe holds it, the button gives
 * way to an "In recipe" mark and a link that opens the calculator on the recipe. A recipe with no
 * row left disables the button. Recipes live in the browser, so this works signed in or out.
 */
export function AddToRecipeAction({ name }: { name: string }) {
  const [adds, countAdd] = useReducer((n: number) => n + 1, 0);
  const openRef = useRef<HTMLAnchorElement>(null);
  const setRetained = useRetainedStateSetter();
  const inRecipe = useSyncExternalStore<IngredientInStore>(
    subscribe,
    () => ingredientInStore(getRecipeStoresFromStorage()[0] ?? EMPTY_STORE, name),
    () => "absent",
  );

  const add = () => {
    const stores = getRecipeStoresFromStorage();
    stores[0] = addIngredientToStore(stores[0] ?? EMPTY_STORE, name);
    setRecipeStoresToStorage(stores);
    countAdd();
  };

  // The button that had focus is gone once the ingredient is added, so hand focus to Open
  useEffect(() => {
    if (adds > 0) openRef.current?.focus();
  }, [adds]);

  if (inRecipe === "present") {
    return (
      <>
        <span className="text-txt-sec flex items-center gap-1 px-1 text-sm">
          <Check size={DETAIL_PANEL_ACTION_ICON_SIZE} aria-hidden />
          In recipe
        </span>
        <Link
          ref={openRef}
          href={NAV_ITEMS.calculator.href}
          onClick={() => setRetained(recipeIdxKey(STORAGE_KEYS.recipeEditorPanel), 0)}
          title="Open the recipe in the calculator"
          className="action-button flex items-center gap-1 px-2 py-0.5 text-sm"
        >
          <Calculator size={DETAIL_PANEL_ACTION_ICON_SIZE} aria-hidden />
          Open
        </Link>
      </>
    );
  }

  const full = inRecipe === "full";
  return (
    <button
      type="button"
      onClick={add}
      disabled={full}
      title={
        full ? `The recipe has all ${RECIPE_TOTAL_ROWS} rows` : "Add to the calculator's recipe"
      }
      className="action-button flex items-center gap-1 px-2 py-0.5 text-sm"
    >
      <Plus size={DETAIL_PANEL_ACTION_ICON_SIZE} aria-hidden />
      Add to recipe
    </button>
  );
}
