"use client";

import { NotebookText } from "lucide-react";

import { Recipe } from "@/lib/recipe/recipe";
import { leafKey } from "@/lib/storage-keys";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { SELECT_ICON_SIZE } from "@/lib/styles/sizes";

import { SegmentedToggle } from "@/app/_elements/selects/segmented-toggle";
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

/**
 * A recipe slot's mark, from {@link SLOT_MARK_CLASSES}: the dot or ring drawn beside its name.
 * Decorative, so hidden from readers; the slot's name beside it says which it is.
 */
export function SlotMark({ idx }: { idx: number }) {
  return (
    <span
      aria-hidden
      className={`box-border size-2 shrink-0 rounded-full ${SLOT_MARK_CLASSES[idx] ?? ""}`}
    />
  );
}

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
    <SegmentedToggle
      id="recipe-slot-toggle"
      ariaLabel={RECIPE_SELECT_LABEL}
      value={currentRecipeIdx}
      onChange={setCurrentRecipeIdx}
      options={allRecipes.map((recipe, idx) => ({
        value: idx,
        label: recipe.id,
        mark: <SlotMark idx={idx} />,
        testId: `recipe-slot-${idx}`,
      }))}
      className="my-1"
    />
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
