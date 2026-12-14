import type { Category } from "@workspace/sci-cream";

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

/** Shares under this percent draw as a fixed sliver, and their legend entry drops the percent */
const SLIVER_BELOW_PERCENT = 1;

/** A share's percent to one decimal, without a trailing `.0`, or `<0.1` when it rounds to zero */
export function formatSharePercent(percent: number): string {
  if (percent > 0 && percent < 0.05) return "<0.1";
  return percent.toFixed(1).replace(/\.0$/, "");
}

/**
 * A recipe's mix by ingredient category: a thin bar, a segment per category sized by its share,
 * over a legend naming each. A share under 1% draws as a visible sliver, its legend entry leaving
 * the percent to the bar's label. Renders nothing when no ingredient has a category.
 */
export function CategoryMix({
  recipe,
  categoryOf,
}: {
  recipe: Recipe;
  categoryOf: (name: string) => Category | undefined;
}) {
  const shares = categoryShares(recipe, categoryOf);
  if (shares.length === 0) return null;

  const label = shares.map((s) => `${s.category} ${formatSharePercent(s.percent)}%`).join(", ");
  const color = (category: Category) => getCssColor(ingredientColor(category));
  const isSliver = (share: CategoryShare) => share.percent < SLIVER_BELOW_PERCENT;

  return (
    <div className="mb-3" data-testid="category-mix">
      <div
        role="img"
        aria-label={`Mix by category: ${label}`}
        className="mb-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
      >
        {shares.map((share) => (
          <span
            key={share.category}
            data-category={share.category}
            style={{
              flex: isSliver(share) ? "0 0 3px" : `${share.percent} 0 0`,
              backgroundColor: color(share.category),
            }}
          />
        ))}
      </div>
      <ul className="text-secondary flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-hidden>
        {shares.map((share) => (
          <li key={share.category} className="flex items-center gap-1.25">
            <span
              className="size-2 shrink-0 rounded-xs"
              style={{ backgroundColor: color(share.category) }}
            />
            {share.category}
            {!isSliver(share) && ` ${formatSharePercent(share.percent)}%`}
          </li>
        ))}
      </ul>
    </div>
  );
}
