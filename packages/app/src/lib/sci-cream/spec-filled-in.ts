import { CompKey, type Ingredient } from "@workspace/sci-cream";

import { roundToCompositionValueFormat } from "@/lib/comp-value-format";

/** A spec's JSON, by field */
type SpecJson = Readonly<Record<string, unknown>>;

/**
 * The fields of each spec type that the crate works out if they're left out, and which value of the
 * composition each is. Cocoa powder's water isn't worked out, but is the one default that's a
 * number other than zero.
 *
 * The strength of stabilizers and emulsifiers is missing, as no `CompKey` has it.
 */
const FILLED_IN_KEYS: Readonly<Record<string, Readonly<Record<string, CompKey>>>> = {
  AlcoholSpec: { solids: CompKey.TotalSolids },
  ChocolateLabelSpec: { cocoa_solids: CompKey.CocoaSolids, milk_solids: CompKey.MilkSolids },
  ChocolateSpec: { total_fat: CompKey.TotalFats },
  CocoaPowderSpec: { cocoa_solids: CompKey.CocoaSolids, water: CompKey.Water },
  DairyLabelSpec: {
    energy: CompKey.Energy,
    saturated_fat: CompKey.SaturatedFat,
    trans_fat: CompKey.TransFat,
    carbohydrates: CompKey.TotalCarbohydrates,
  },
  DairySheetSpec: {
    energy: CompKey.Energy,
    saturated_fat: CompKey.SaturatedFat,
    trans_fat: CompKey.TransFat,
    casein: CompKey.Casein,
    ash: CompKey.TotalMinerals,
  },
  DairySimpleSpec: { msnf: CompKey.MSNF, protein: CompKey.MilkProteins },
  FruitSpec: { energy: CompKey.Energy, carbohydrate: CompKey.TotalCarbohydrates },
  FullSpec: { energy: CompKey.Energy, pod: CompKey.POD, pac: CompKey.TotalPAC },
  NutSpec: { saturated_fat: CompKey.SaturatedFat },
  SweetenerSpec: { pod: CompKey.POD, pac: CompKey.PACsgr },
};

/** Fields that stand in for another: with the first given, the second isn't left out */
const GIVEN_INSTEAD: Readonly<Record<string, string>> = { total_fat: "split_fats" };

/**
 * The grams in a dairy label's serving. One given in ml is worked out from a nutrient that the
 * label gives per serving and the composition per 100 g; `undefined` if the label has none.
 */
function servingGrams(spec: SpecJson, ingredient: Ingredient): number | undefined {
  const inGrams = (unit: unknown) => (unit as { grams?: number } | undefined)?.grams;
  const grams = inGrams(spec.serving_size);
  if (grams !== undefined) return grams;

  const nutrients = [
    [spec.sugars, CompKey.TotalSugars],
    [spec.protein, CompKey.TotalProteins],
    [inGrams(spec.total_fat), CompKey.TotalFats],
  ] as const;
  for (const [perServing, key] of nutrients) {
    const per100g = ingredient.get_comp(key);
    if (typeof perServing === "number" && per100g > 0) return (perServing / per100g) * 100;
  }
  return undefined;
}

/**
 * What the crate filled in for the fields that `spec`, of the type `kind`, leaves out, as the spec
 * itself would give them, and rounded as the composition is. `ingredient` is the one made from it.
 * A value of zero is left out, as it says no more than that the field isn't there.
 */
export function filledInFields(
  kind: string,
  spec: SpecJson,
  ingredient: Ingredient,
): Record<string, unknown> {
  const isGiven = (name: string) => spec[name] !== undefined && spec[name] !== null;
  const perServing = kind === "DairyLabelSpec" ? servingGrams(spec, ingredient) : 100;
  if (perServing === undefined) return {};

  const filled: Record<string, unknown> = {};
  for (const [name, key] of Object.entries(FILLED_IN_KEYS[kind] ?? {})) {
    if (isGiven(name) || isGiven(GIVEN_INSTEAD[name] ?? name)) continue;
    const value = roundToCompositionValueFormat((ingredient.get_comp(key) * perServing) / 100);
    if (!value) continue;
    if (kind !== "SweetenerSpec") filled[name] = value;
    else filled[name] = { OfWhole: name === "pac" ? { grams: value } : value };
  }
  return filled;
}
