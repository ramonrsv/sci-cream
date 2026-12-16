"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { FpdKey, allRecipeEntries, type RecipeEntryJson } from "@workspace/sci-cream";

import {
  FreezingCurvesChart,
  type CurveSeries,
} from "@/app/_elements/charts/freezing-curves-chart";
import { FreezingCurvesKey } from "@/app/_elements/charts/freezing-curves-table";
import { docsHref } from "@/lib/docs";
import { useFreeOnReplace, useSeededWasmResources } from "@/lib/resources/wasm";
import { FULL_DOMAIN, readFreezingCurves } from "@/lib/sci-cream/freezing-curves";
import { categoryColor } from "@/lib/styles/colors";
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
 * The home page's figure: a built-in recipe's FPD curves, drawn by the calculator's chart over its
 * full range, from where the mix starts to freeze to -30°C.
 *
 * Computed with the session's bridge, as the Recipes page computes the recipe it shows, so the
 * chart is the one the calculator draws, in its Full view, when the recipe is loaded there.
 */
export function HomeFigure() {
  const wasmResources = useSeededWasmResources()[STATE_VAL];

  // Keyed on `wasmResources` to rerun on reseeds; see `WasmResources`.
  const { name, mixProperties, series, servingTemp } = useMemo(() => {
    const { name, recipe, evaporation: evap } = figureRecipe();
    const mixProperties = wasmResources.wasmBridge.calculate_recipe_mix_properties(recipe, evap);
    const series: CurveSeries[] = [
      { id: "Recipe", name, color: categoryColor(0), curves: readFreezingCurves(mixProperties) },
    ];
    return { name, mixProperties, series, servingTemp: mixProperties.get_fpd(FpdKey.ServingTemp) };
  }, [wasmResources]);

  // Free the prior `MixProperties` once a new one replaces it, never the live one.
  useFreeOnReplace(mixProperties);

  const [readout, setReadout] = useState<number | undefined>();

  return (
    <figure className="data-card flex flex-col gap-3 p-4 sm:p-5">
      <p className="text-sm">
        <span className="font-medium">{name}</span>{" "}
        <span className="text-txt-sec">by {FIGURE_AUTHOR}</span>
      </p>
      <div className="flex flex-col gap-1.5">
        <div className="relative aspect-4/3 w-full">
          <FreezingCurvesChart
            series={series}
            domain={FULL_DOMAIN}
            readout={readout}
            onReadoutChange={setReadout}
          />
        </div>
        <FreezingCurvesKey className="text-txt-sec justify-center gap-4 text-xs" />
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
