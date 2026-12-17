import {
  Bridge,
  Category,
  CompKey,
  Ingredient,
  PropKey,
  TsCategory,
  compToPropKey,
} from "@workspace/sci-cream";

import { getCssColor, ingredientColor } from "@/lib/styles/colors";

/** The `Category` named `name`, or `undefined` for an unknown or missing name */
export function categoryFromName(name: string | undefined): Category | undefined {
  return (Object.values(Category) as string[]).includes(name ?? "")
    ? (name as Category)
    : undefined;
}

/** Returns an ingredient's category by name, from the numeric `TsCategory` that WASM gives it */
export function ingredientCategory(ingredient: Ingredient): Category {
  return TsCategory[ingredient.category] as Category;
}

/**
 * Looks up the category of the ingredient `name` resolves to in `bridge`, or `undefined` if it
 * resolves to none. For tables that hold only names, such as a recipe-search result.
 */
export function bridgeIngredientCategory(bridge: Bridge, name: string): Category | undefined {
  if (!bridge.has_ingredient(name)) return undefined;
  const ingredient = bridge.get_ingredient_by_name(name);
  try {
    return ingredientCategory(ingredient);
  } finally {
    ingredient.free();
  }
}

/**
 * Small dot in a category's hue, shown before an ingredient's name in recipe tables. With no
 * category it is an invisible placeholder of the same size, so names stay aligned.
 */
export function CategoryDot({ category, className }: { category?: Category; className?: string }) {
  const base = `size-2 shrink-0${className ? ` ${className}` : ""}`;
  if (category === undefined) {
    return <span className={`invisible ${base}`} aria-hidden />;
  }
  return (
    <span
      className={`rounded-full ${base}`}
      style={{ backgroundColor: getCssColor(ingredientColor(category)) }}
      title={category}
      data-category={category}
      aria-hidden
    />
  );
}

/** Property rows that total one source's contribution, by the category its ingredients come from */
const PROP_KEY_CATEGORIES: Partial<Record<PropKey, Category>> = {
  [PropKey.MilkSolids]: Category.Dairy,
  [PropKey.EggSolids]: Category.Egg,
  [PropKey.CocoaSolids]: Category.Chocolate,
  [PropKey.NutSolids]: Category.Nut,
  [PropKey.TotalSweeteners]: Category.Sweetener,
  [PropKey.TotalStabilizers]: Category.Stabilizer,
  [PropKey.TotalEmulsifiers]: Category.Emulsifier,
  [PropKey.Alcohol]: Category.Alcohol,
};

/**
 * The ingredient category a property totals the contribution of, such as Dairy for milk solids,
 * or `undefined` for a property no one category stands behind, such as total solids.
 */
export function propKeyCategory(propKey: PropKey): Category | undefined {
  return PROP_KEY_CATEGORIES[propKey];
}

/** {@link propKeyCategory} for a composition value, such as Dairy for milk solids */
export function compKeyCategory(compKey: CompKey): Category | undefined {
  return propKeyCategory(compToPropKey(compKey));
}

/**
 * Short upright bar in a category's hue, shown before a property group's name in the properties
 * and composition tables. With no category it is an invisible placeholder of the same size.
 */
export function CategoryBar({ category }: { category?: Category }) {
  const base = "h-3.5 w-0.75 shrink-0 rounded-sm";
  if (category === undefined) {
    return <span className={`invisible ${base}`} aria-hidden />;
  }
  return (
    <span
      className={base}
      style={{ backgroundColor: getCssColor(ingredientColor(category)) }}
      title={category}
      data-category={category}
      aria-hidden
    />
  );
}

/**
 * An ingredient's category as a tag tinted in its hue, in the search list and on the ingredient's
 * page. A name that is no known category gets the plain grey tag.
 */
export function CategoryTag({ name, className }: { name: string; className?: string }) {
  const category = categoryFromName(name);
  const extra = className ? ` ${className}` : "";
  if (category === undefined) return <span className={`meta-tag${extra}`}>{name}</span>;
  return (
    <span
      className={`category-tag${extra}`}
      style={{ "--cat": getCssColor(ingredientColor(category)) } as React.CSSProperties}
      data-category={category}
    >
      {name}
    </span>
  );
}
