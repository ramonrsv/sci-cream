// Generated from the JSON schema of the crate's specs by `scripts/gen-spec-fields.ts`
// (`pnpm gen:spec-fields`). Its own entry, `./spec-fields`, so it loads no WASM.
import specTypesJson from "../../docs/generated/spec-fields.json";

/** The unit of a number in a spec. */
export type SpecUnit = "%" | "g" | "mg" | "ml" | "kcal" | "g/mol" | "parts";

/**
 * What a number in a spec is relative to: 100 g of the ingredient as a whole, or of its dry solids;
 * a serving, i.e. the spec's `serving_size`; or 100 ml of the ingredient, for alcohol by volume.
 * `composition_basis` is `solids` for a spec given `ByDryWeight`, and `whole` for `ByTotalWeight`.
 */
export type SpecBasis = "whole" | "solids" | "serving" | "volume" | "composition_basis";

/** The unit and basis of every number in a type or field, unless something further in gives it. */
interface SpecNumbers {
  /** `null` for a relative scale, e.g. sweetening power. If left out, look in what holds this. */
  unit?: SpecUnit | null;
  /** `null` for a serving size. If left out, look in what holds this. */
  basis?: SpecBasis | null;
}

/** How to show a field of a spec. An optional field has a `default` or a `defaultText`. */
export interface SpecField extends SpecNumbers {
  /** Its name, e.g. "Total fat" for `total_fat`. */
  label: string;
  /** The value that leaving it out is the same as; `{}` if each of its own fields is left out. */
  default?: unknown;
  /** How the crate works it out if it's left out, where no one value is the same. */
  defaultText?: string;
  /** Its type, a key of {@link specTypes}, unless it's a number, text, a list, or has `fields`. */
  type?: string;
  /** Its own fields, if they are of no named type. */
  fields?: Record<string, SpecField>;
}

/** How to show a type of a spec's JSON: a spec, or a part of one that has fields or names. */
export interface SpecType extends SpecNumbers {
  /** Its fields, by name, those of every variant included, e.g. a `Unit`'s `grams` and `ml`. */
  fields?: Record<string, SpecField>;
  /** The label of each name it can be, e.g. "Whole egg" for an `EggSource`'s `WholeEgg`. */
  values?: Record<string, string>;
}

/**
 * How to show each type of a spec's JSON, by name.
 *
 * An entry is either an `IngredientSpec` or an `AliasSpec`, and `TaggedSpec`'s fields are the types
 * of spec, e.g. `DairySimpleSpec`, with their labels.
 */
export const specTypes = specTypesJson as Record<string, SpecType>;
