"use client";

import { NotebookText } from "lucide-react";

import { Recipe } from "@/lib/recipe/recipe";
import { leafKey } from "@/lib/storage-keys";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { SELECT_ICON_SIZE } from "@/lib/styles/sizes";

import { Select, type SelectOption } from "@/app/_elements/selects/select";

/**
 * Retained-state key of the recipe slot selected in the view rooted at `persistKey`, or `undefined`
 * without one, which opts out of retention. Read by {@link useRecipeIdxState}; `useOpenCalculator`
 * sets it to choose the slot the calculator opens on.
 */
export function recipeIdxKey(persistKey: string): string;
export function recipeIdxKey(persistKey: string | undefined): string | undefined;
export function recipeIdxKey(persistKey: string | undefined): string | undefined {
  return leafKey(persistKey, "recipeIdx");
}

/**
 * Retained `[value, setter]` tuple for the currently displayed recipe slot index, kept under
 * {@link recipeIdxKey}. Deliberately not persisted: a reload returns to `defaultValue`, so it
 * can't leave the view silently on a reference recipe. Plain `useState` without a `persistKey`.
 */
export function useRecipeIdxState(
  persistKey: string | undefined,
  defaultValue: number = 0,
): [number, React.Dispatch<React.SetStateAction<number>>] {
  return useRetainedState(recipeIdxKey(persistKey), defaultValue);
}

/** Name of the {@link RecipeSelect} control, for its accessible name and tooltip. */
const RECIPE_SELECT_LABEL = "Recipe slot";

/**
 * The mark beside each slot's name in {@link RecipeSlotToggle}: a dot for the recipe, a ring for
 * the first reference and a dashed ring for the second, as the Compare chart draws their ticks.
 */
export const SLOT_MARK_CLASSES = [
  "bg-current",
  "border-2 border-current",
  "border-2 border-dashed border-current",
];

/** Classes shared by every {@link RecipeSlotToggle} button, checked or not */
const SLOT_BUTTON_CLASSES =
  "focus-visible:ring-foc flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 " +
  "text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none";

/**
 * Segmented toggle for the recipe editor's slot: a button per recipe (Recipe, Ref A, Ref B), the
 * current one raised. Every slot shows, empty or not, so an empty reference can be picked to fill.
 */
export function RecipeSlotToggle({
  allRecipes,
  currentRecipeIdxState,
}: {
  allRecipes: Recipe[];
  currentRecipeIdxState: [number, React.Dispatch<React.SetStateAction<number>>];
}) {
  const [currentRecipeIdx, setCurrentRecipeIdx] = currentRecipeIdxState;

  return (
    <div
      id="recipe-slot-toggle"
      role="radiogroup"
      aria-label={RECIPE_SELECT_LABEL}
      className="bg-page my-1 flex shrink-0 rounded-lg p-0.5"
    >
      {allRecipes.map((recipe, idx) => {
        const checked = idx === currentRecipeIdx;
        return (
          <button
            key={recipe.id}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => setCurrentRecipeIdx(idx)}
            className={`${SLOT_BUTTON_CLASSES} ${
              checked ? "bg-surface text-txt-prim shadow-sm" : "text-txt-sec hover:text-txt-prim"
            }`}
            data-testid={`recipe-slot-${idx}`}
          >
            <span
              aria-hidden
              className={`box-border size-2 shrink-0 rounded-full ${SLOT_MARK_CLASSES[idx] ?? ""}`}
            />
            {recipe.id}
          </button>
        );
      })}
    </div>
  );
}

/** Select element for switching between recipes; renders only the enabled indices as options */
export function RecipeSelect({
  allRecipes,
  enabledRecipeIndices,
  currentRecipeIdxState,
}: {
  allRecipes: Recipe[];
  enabledRecipeIndices: number[];
  currentRecipeIdxState: [number, React.Dispatch<React.SetStateAction<number>>];
}) {
  const [currentRecipeIdx, setCurrentRecipeIdx] = currentRecipeIdxState;

  const options: SelectOption<number>[] = enabledRecipeIndices.map((idx) => ({
    value: idx,
    label: allRecipes[idx].id,
  }));

  return (
    <div id="recipe-selection">
      <Select
        value={currentRecipeIdx}
        onChange={setCurrentRecipeIdx}
        options={options}
        icon={<NotebookText size={SELECT_ICON_SIZE} />}
        ariaLabel={RECIPE_SELECT_LABEL}
        title={`${RECIPE_SELECT_LABEL} (${allRecipes[currentRecipeIdx].id})`}
      />
    </div>
  );
}
