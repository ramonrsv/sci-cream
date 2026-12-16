import { CompKey, type Composition } from "@workspace/sci-cream";

import { ShareBar } from "@/app/_elements/share-bar";
import { getCssColor, IngredientColor } from "@/lib/styles/colors";

/** One part of an ingredient: what it is, its grams in 100 g, and the color it draws in */
export interface IngredientPart {
  /** Stable id, e.g. `milk-solids` */
  id: string;
  name: string;
  grams: number;
  color: string;
}

/** Water draws as a faint tint of the text color, apart from every category's hue */
export const WATER_COLOR = "color-mix(in oklab, currentColor 16%, transparent)";

/** Parts under this many grams are rounding noise, and are left out */
const MIN_PART_GRAMS = 0.005;

/**
 * What 100 g of an ingredient is made of, by where each part comes from, in the hues of the
 * ingredient categories. Milk, cocoa, nut and egg solids come first, as the composition gives them.
 * Sweeteners, stabilizers and emulsifiers then take only the solids that those left, as an egg's
 * lecithin or a nut's own sugars already sit in its solids, and the rest are other solids. Alcohol
 * and water close the list, so the parts sum to the whole 100 g.
 */
export function ingredientParts(composition: Composition): IngredientPart[] {
  const get = (key: CompKey) => composition.get(key) || 0;

  const milk = get(CompKey.MilkSolids);
  const cocoa = get(CompKey.CocoaSolids);
  const nut = get(CompKey.NutSolids);
  const egg = get(CompKey.EggSolids);

  let left = Math.max(0, get(CompKey.TotalSolids) - milk - cocoa - nut - egg);
  const takeFromLeft = (grams: number) => {
    const taken = Math.min(Math.max(0, grams), left);
    left -= taken;
    return taken;
  };
  // Milk sugars are part of the milk solids, so the sweeteners leave them out.
  const sweeteners = takeFromLeft(get(CompKey.TotalSweeteners) - get(CompKey.MilkSugars));
  const stabilizers = takeFromLeft(get(CompKey.TotalStabilizers));
  const emulsifiers = takeFromLeft(get(CompKey.TotalEmulsifiers));

  const hue = (color: IngredientColor) => getCssColor(color);
  const parts: IngredientPart[] = [
    { id: "milk-solids", name: "Milk solids", grams: milk, color: hue(IngredientColor.Dairy) },
    {
      id: "cocoa-solids",
      name: "Cocoa solids",
      grams: cocoa,
      color: hue(IngredientColor.Chocolate),
    },
    { id: "nut-solids", name: "Nut solids", grams: nut, color: hue(IngredientColor.Nut) },
    { id: "egg-solids", name: "Egg solids", grams: egg, color: hue(IngredientColor.Egg) },
    {
      id: "sweeteners",
      name: "Sweeteners",
      grams: sweeteners,
      color: hue(IngredientColor.Sweetener),
    },
    {
      id: "stabilizers",
      name: "Stabilizers",
      grams: stabilizers,
      color: hue(IngredientColor.Stabilizer),
    },
    {
      id: "emulsifiers",
      name: "Emulsifiers",
      grams: emulsifiers,
      color: hue(IngredientColor.Emulsifier),
    },
    {
      id: "other-solids",
      name: "Other solids",
      grams: left,
      color: hue(IngredientColor.Miscellaneous),
    },
    {
      id: "alcohol",
      name: "Alcohol",
      grams: get(CompKey.Alcohol),
      color: hue(IngredientColor.Alcohol),
    },
    { id: "water", name: "Water", grams: get(CompKey.Water), color: WATER_COLOR },
  ];
  return parts.filter((part) => part.grams > MIN_PART_GRAMS);
}

/**
 * An ingredient's parts, per {@link ingredientParts}, as a {@link ShareBar} like a recipe's
 * category mix. Its grams in 100 g are its percents.
 */
export function IngredientParts({ composition }: { composition: Composition }) {
  const segments = ingredientParts(composition).map(({ grams, ...part }) => ({
    ...part,
    percent: grams,
  }));

  return (
    <ShareBar label="Per 100 g" segments={segments} dataAttr="part" testId="ingredient-parts" />
  );
}
