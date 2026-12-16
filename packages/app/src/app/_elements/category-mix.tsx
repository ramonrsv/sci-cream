import type { Category } from "@workspace/sci-cream";

import { ShareBar } from "@/app/_elements/share-bar";
import { isRowFilled, type Recipe } from "@/lib/recipe/recipe";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

/** One category's part of a recipe's mix: its grams, and its percent of the mix total */
export interface CategoryShare {
  category: Category;
  grams: number;
  percent: number;
}

/**
 * Sums a recipe's ingredient grams by category, as percents of the mix total, largest first. Rows
 * whose name resolves to no category are left out, so the shares then sum to under 100%.
 */
export function categoryShares(
  recipe: Recipe,
  categoryOf: (name: string) => Category | undefined,
): CategoryShare[] {
  const mixTotal = recipe.mixTotal;
  if (!mixTotal) return [];

  const grams = new Map<Category, number>();
  for (const row of recipe.ingredientRows) {
    if (!isRowFilled(row) || !row.quantity) continue;
    const category = categoryOf(row.name);
    if (category === undefined) continue;
    grams.set(category, (grams.get(category) ?? 0) + row.quantity);
  }

  return [...grams]
    .map(([category, g]) => ({ category, grams: g, percent: (g / mixTotal) * 100 }))
    .sort((a, b) => b.grams - a.grams);
}

/**
 * A recipe's mix by ingredient category, as a {@link ShareBar} of its category shares.
 * Renders nothing when no ingredient has a category.
 */
export function CategoryMix({
  recipe,
  categoryOf,
}: {
  recipe: Recipe;
  categoryOf: (name: string) => Category | undefined;
}) {
  const segments = categoryShares(recipe, categoryOf).map((share) => ({
    id: share.category,
    name: share.category,
    percent: share.percent,
    color: getCssColor(ingredientColor(share.category)),
  }));

  return (
    <ShareBar
      label="Mix by category"
      segments={segments}
      dataAttr="category"
      testId="category-mix"
    />
  );
}
