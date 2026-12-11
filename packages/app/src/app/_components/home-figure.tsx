"use client";

import Link from "next/link";
import { useMemo } from "react";

import { FpdKey, allRecipeEntries, type RecipeEntryJson } from "@workspace/sci-cream";

import { FpdGraph } from "@/app/_elements/charts/fpd-graph";
import { docsHref } from "@/lib/docs";
import type { RecipeSummary } from "@/lib/recipe/recipe";
import { useFreeOnReplace, useSeededWasmResources } from "@/lib/resources/wasm";
import { formatTemp } from "@/lib/temperature";
import { STATE_VAL, verifyDefined } from "@/lib/util";

/**
 * The figure's recipe: a chocolate, whose cocoa firms it beyond what its ice does, so its hardness
 * and frozen water curves part, as they do in the calculator for any mix with cocoa or nuts.
 */
const FIGURE_AUTHOR = "Underbelly";
const FIGURE_RECIPE = '"Double Origin" Chocolate Ice Cream';

/** The Reference chapter explaining what the figure plots. */
const FPD_CHAPTER_HREF = docsHref("reference/freezing-point-depression");

/** The embedded recipe the figure draws; a missing one is an error, not an empty figure. */
function figureRecipe(): RecipeEntryJson {
  const entry = allRecipeEntries.find(
    ({ author, name }) => author === FIGURE_AUTHOR && name === FIGURE_RECIPE,
  );
  verifyDefined(entry, `No embedded recipe "${FIGURE_RECIPE}" by ${FIGURE_AUTHOR}`);
  return entry;
}

/**
 * The home page's figure: a built-in recipe's FPD curves, drawn by the calculator's `FpdGraph`.
 *
 * Computed with the session's bridge, as the Recipes page computes the recipe it shows, so the
 * graph is the one the calculator draws when the recipe is loaded there.
 */
export function HomeFigure() {
  const wasmResources = useSeededWasmResources()[STATE_VAL];

  // Keyed on `wasmResources` to rerun on reseeds; see `WasmResources`.
  const { recipe, servingTemp } = useMemo(() => {
    const { name, recipe, evaporation: evap } = figureRecipe();
    const mixProperties = wasmResources.wasmBridge.calculate_recipe_mix_properties(recipe, evap);
    const summary: RecipeSummary = { id: "Recipe", name: name, mixProperties };
    return { recipe: summary, servingTemp: mixProperties.get_fpd(FpdKey.ServingTemp) };
  }, [wasmResources]);

  // Free the prior `MixProperties` once a new one replaces it, never the live one.
  useFreeOnReplace(recipe.mixProperties);

  return (
    <figure className="data-card flex flex-col gap-3 p-4 sm:p-5">
      <p className="text-sm">
        <span className="font-medium">{recipe.name}</span>{" "}
        <span className="text-txt-sec">by {FIGURE_AUTHOR}</span>
      </p>
      <div className="relative aspect-4/3 w-full">
        <FpdGraph main={recipe} />
      </div>
      <figcaption className="text-txt-sec text-sm">
        Freezing point depression curves for this recipe, with frozen water and hardness lines,
        estimating an ideal serving temperature of {formatTemp(servingTemp)}. See{" "}
        <Link href={FPD_CHAPTER_HREF} className="home-inline-link">
          how freezing curves work
        </Link>
        .
      </figcaption>
    </figure>
  );
}
