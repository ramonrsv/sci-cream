import {
  CompKey,
  FpdKey,
  RatioKey,
  KeyScope,
  comp_key_as_short_str,
  comp_key_as_med_str,
  comp_key_as_long_str,
  ratio_key_as_short_str,
  ratio_key_as_med_str,
  ratio_key_as_long_str,
  fpd_key_as_short_str,
  fpd_key_as_med_str,
  fpd_key_as_long_str,
  get_ratio_key_parts,
  ratio_key_scope,
  MixProperties,
} from "../../wasm/index";

import { PropKey } from "./enums";
import { getTsEnumStringKeys } from "./util";

const COMP_KEY_SET: ReadonlySet<string> = new Set(getTsEnumStringKeys(CompKey));
const RATIO_KEY_SET: ReadonlySet<string> = new Set(getTsEnumStringKeys(RatioKey));
const FPD_KEY_SET: ReadonlySet<string> = new Set(getTsEnumStringKeys(FpdKey));

/** Converts a `CompKey` enum value to its equivalent `PropKey`. */
export function compToPropKey(comp_key: CompKey): PropKey {
  return CompKey[comp_key] as PropKey;
}

/** Converts a `RatioKey` enum value to its equivalent `PropKey`. */
export function ratioToPropKey(ratio_key: RatioKey): PropKey {
  return RatioKey[ratio_key] as PropKey;
}

/** Converts an `FpdKey` enum value to its equivalent `PropKey`. */
export function fpdToPropKey(fpd_key: FpdKey): PropKey {
  return FpdKey[fpd_key] as PropKey;
}

/** Returns true if the given `PropKey` corresponds to a `CompKey`. */
export function isCompKey(prop_key: PropKey): prop_key is keyof typeof CompKey {
  return COMP_KEY_SET.has(prop_key);
}

/** Returns true if the given `PropKey` corresponds to a `RatioKey`. */
export function isRatioKey(prop_key: PropKey): prop_key is keyof typeof RatioKey {
  return RATIO_KEY_SET.has(prop_key);
}

/** Returns true if the given `PropKey` corresponds to an `FpdKey`. */
export function isFpdKey(prop_key: PropKey): prop_key is keyof typeof FpdKey {
  return FPD_KEY_SET.has(prop_key);
}

/** Converts a `PropKey` to its equivalent `CompKey` value, throwing if it's not a `CompKey`. */
export function propToCompKey(prop_key: PropKey): CompKey {
  if (isCompKey(prop_key)) return CompKey[prop_key];
  throw new Error("PropKey is not a CompKey: " + prop_key);
}

/** Converts a `PropKey` to its equivalent `RatioKey` value, throwing if it's not a `RatioKey`. */
export function propToRatioKey(prop_key: PropKey): RatioKey {
  if (isRatioKey(prop_key)) return RatioKey[prop_key];
  throw new Error("PropKey is not a RatioKey: " + prop_key);
}

/** Converts a `PropKey` to its equivalent `FpdKey` value, throwing if it's not an `FpdKey`. */
export function propToFpdKey(prop_key: PropKey): FpdKey {
  if (isFpdKey(prop_key)) return FpdKey[prop_key];
  throw new Error("PropKey is not an FpdKey: " + prop_key);
}

/** Returns a `RatioKey`'s `(numerator, denominator)` parts as [`PropKey`, `PropKey`]. */
export function getRatioKeyParts(ratio_key: RatioKey): [PropKey, PropKey] {
  return get_ratio_key_parts(ratio_key) as [PropKey, PropKey];
}

/** Returns all `PropKey`s: `CompKey`'s, then `RatioKey`'s, then `FpdKey`'s, each in its order */
export function getPropKeys(): PropKey[] {
  return Object.values(PropKey);
}

/** Dispatches a `PropKey` to the matching typed callback, throwing if the key is unrecognized. */
function dispatchPropKeyCallback<T>(
  prop_key: PropKey,
  onComp: (k: CompKey) => T,
  onRatio: (k: RatioKey) => T,
  onFpd: (k: FpdKey) => T,
): T {
  if (isCompKey(prop_key)) return onComp(CompKey[prop_key]);
  if (isRatioKey(prop_key)) return onRatio(RatioKey[prop_key]);
  if (isFpdKey(prop_key)) return onFpd(FpdKey[prop_key]);
  throw new Error("Invalid PropKey: " + prop_key);
}

/**
 * Returns the compact display string for the given `PropKey`.
 *
 * @see comp_key_as_short_str original implementation for `CompKey` values in Rust.
 * @see ratio_key_as_short_str original implementation for `RatioKey` values in Rust.
 * @see fpd_key_as_short_str original implementation for `FpdKey` values in Rust.
 */
export function prop_key_as_short_str(prop_key: PropKey): string {
  return dispatchPropKeyCallback(
    prop_key,
    comp_key_as_short_str,
    ratio_key_as_short_str,
    fpd_key_as_short_str,
  );
}

/**
 * Returns the medium-length display string for the given `PropKey`.
 *
 * @see comp_key_as_med_str original implementation for `CompKey` values in Rust.
 * @see ratio_key_as_med_str original implementation for `RatioKey` values in Rust.
 * @see fpd_key_as_med_str original implementation for `FpdKey` values in Rust.
 */
export function prop_key_as_med_str(prop_key: PropKey): string {
  return dispatchPropKeyCallback(
    prop_key,
    comp_key_as_med_str,
    ratio_key_as_med_str,
    fpd_key_as_med_str,
  );
}

/**
 * Returns the full-length display string for the given `PropKey`.
 *
 * @see comp_key_as_long_str original implementation for `CompKey` values in Rust.
 * @see ratio_key_as_long_str original implementation for `RatioKey` values in Rust.
 * @see fpd_key_as_long_str original implementation for `FpdKey` values in Rust.
 */
export function prop_key_as_long_str(prop_key: PropKey): string {
  return dispatchPropKeyCallback(
    prop_key,
    comp_key_as_long_str,
    ratio_key_as_long_str,
    fpd_key_as_long_str,
  );
}

/** Returns the numeric value of the given `PropKey` from the provided `MixProperties`. */
export function getMixProperty(mixProperties: MixProperties, prop_key: PropKey): number {
  return dispatchPropKeyCallback(
    prop_key,
    (k) => mixProperties.composition.get(k),
    (k) => mixProperties.composition.get_ratio(k),
    (k) => mixProperties.fpd.get(k),
  );
}

/**
 * Returns `true` when a `PropKey` is a quantity (g, additive and scalable by ingredient amount).
 *
 * Every `CompKey` is extensive (additive), so this is exactly `isCompKey`: `FpdKey` and `RatioKey`
 * prop keys are non-additive (intensive), not grams, and never multiplied by an ingredient amount.
 */
export function isPropKeyQuantity(prop_key: PropKey): boolean {
  return isCompKey(prop_key);
}

/**
 * Returns `true` when a `PropKey` is meaningful in a whole-mix context, not per-ingredient.
 *
 * Non-ratio keys always are; a ratio key is not when its `KeyScope` is `Ingredient`, as for
 * sweetener-classification ratios like PAC:POD, which describe a single ingredient, not a mix.
 */
export function isPropKeyMixScope(prop_key: PropKey): boolean {
  return !isRatioKey(prop_key) || ratio_key_scope(propToRatioKey(prop_key)) !== KeyScope.Ingredient;
}

/** Mix-scope property keys: all `getPropKeys`, minus ingredient-only ratio keys. */
export function getMixScopePropKeys(): PropKey[] {
  return getPropKeys().filter(isPropKeyMixScope);
}
