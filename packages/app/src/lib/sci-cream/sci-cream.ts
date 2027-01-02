import {
  CompKey,
  PropKey,
  compToPropKey,
  getWasmEnums,
  groupEnabledKeys,
  isCompKey,
  isRatioKey,
  propToRatioKey,
  getMixProperty,
  type GroupOptions,
  propToCompKey,
  getRatioKeyParts,
} from "@workspace/sci-cream";

import type { Recipe, RecipeSummary } from "@/lib/recipe/recipe";

import type { OrderedKeyRow } from "@/lib/group-by";

/** `PropKey`→`CompKey` inverse of `compToPropKey` over every `CompKey`; stable, so built once. */
const PROP_TO_COMP_KEY = new Map<PropKey, CompKey>(
  getWasmEnums(CompKey).map((key) => [compToPropKey(key), key]),
);

/**
 * `CompKey`-space wrapper around `groupEnabledKeys` (which lives in `PropKey` space): groups the
 * keys as `PropKey`s, then maps each result back to its `CompKey` via the shared inverse map.
 */
export function groupEnabledCompKeys(
  keys: CompKey[],
  options: GroupOptions = {},
): OrderedKeyRow<CompKey>[] {
  return groupEnabledKeys(keys.map(compToPropKey), options).flatMap(({ key, depth, isRollup }) => {
    const comp = PROP_TO_COMP_KEY.get(key);
    return comp === undefined ? [] : [{ key: comp, depth, isRollup }];
  });
}

/**
 * Keys that are always considered active for the auto heuristic - shown for empty recipes
 *
 * These keys will be shown in the {@link PropertiesChartView} and {@link BalancingView} even if all
 * recipe slots are empty. This ensures that there are always some display elements visible in the
 * chart and balancing view, as opposed to a blank panel.
 */
export const UNCONDITIONAL_AUTO_PROPERTIES: Set<PropKey> = new Set([
  PropKey.TotalSolids,
  PropKey.POD,
  PropKey.ServingTemp,
]);

/**
 * The active ones of `keys`, in their order.
 *
 * This makes the `autoKeys` for {@link getEnabledKeys} from a panel's default selection, leaving
 * its inactive keys out, to avoid cluttering the UI. A key is active if it has a non-zero value in
 * any reference recipe, or in any ingredient in the main recipe. {@link RatioKey}s are also
 * considered active if the numerator and denominator keys are active. Keys in
 * {@link UNCONDITIONAL_AUTO_PROPERTIES} are always unconditionally considered active.
 *
 * See {@link getBalancingAutoKeys} and {@link getCompareAutoKeys} for current users.
 */
export function filterActiveKeys(
  keys: Iterable<PropKey>,
  main: Recipe,
  refs: RecipeSummary[],
): Set<PropKey> {
  const isActiveValue = (value: number) => !Number.isNaN(value) && value !== 0;

  const isCompKeyActive = (propKey: PropKey) =>
    main.ingredientRows.some((row) =>
      isActiveValue(row.ingredient?.get_comp(propToCompKey(propKey)) ?? NaN),
    );

  const isRatioKeyActive = (propKey: PropKey) => {
    const [num, den] = getRatioKeyParts(propToRatioKey(propKey));
    return isCompKeyActive(num) && isCompKeyActive(den);
  };

  const isActive = (propKey: PropKey) => {
    return (
      UNCONDITIONAL_AUTO_PROPERTIES.has(propKey) ||
      (isCompKey(propKey)
        ? isCompKeyActive(propKey)
        : isRatioKey(propKey)
          ? isRatioKeyActive(propKey)
          : true) ||
      refs.some((ref) => isActiveValue(getMixProperty(ref.mixProperties, propKey)))
    );
  };

  return new Set([...keys].filter(isActive));
}
