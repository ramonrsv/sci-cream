import { Bridge, Category, Ingredient, TsCategory } from "@workspace/sci-cream";

import { getCssColor, ingredientColor } from "@/lib/styles/colors";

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
