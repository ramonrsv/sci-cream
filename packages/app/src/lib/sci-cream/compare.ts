import { PropKey } from "@workspace/sci-cream";

import type { Recipe, RecipeSummary } from "@/lib/recipe/recipe";
import { BALANCING_DEFAULT_PROPERTIES } from "@/lib/sci-cream/balancing";
import { filterActiveKeys } from "@/lib/sci-cream/sci-cream";

/**
 * The properties Compare shows by default: Balancing's, whose targets it marks, with Milk Fat after
 * Total Fats. Balancing leaves Milk Fat out since the two targets compete, but profiles range it.
 */
export const COMPARE_DEFAULT_PROPERTIES: Set<PropKey> = new Set([
  PropKey.TotalFats,
  PropKey.MilkFat,
  ...BALANCING_DEFAULT_PROPERTIES,
]);

/** The properties Compare shows on auto: the active {@link COMPARE_DEFAULT_PROPERTIES} */
export function getCompareAutoKeys(main: Recipe, refs: RecipeSummary[]): Set<PropKey> {
  return filterActiveKeys(COMPARE_DEFAULT_PROPERTIES, main, refs);
}
