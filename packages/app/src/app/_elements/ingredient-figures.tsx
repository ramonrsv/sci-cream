import { useMemo } from "react";

import {
  CompKey,
  comp_key_as_long_str,
  comp_key_as_short_str,
  type Ingredient,
} from "@workspace/sci-cream";

import { ingredientCategory } from "@/app/_elements/category-dot";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { rowDetailKeys } from "@/lib/recipe/row-detail-keys";
import { INGREDIENT_FIGURE_MIN_W } from "@/lib/styles/sizes";

/** One of an ingredient's figures per 100 g, with its short label and its full name */
export interface IngredientFigure {
  key: CompKey;
  label: string;
  name: string;
  value: number;
}

/** The figures of an ingredient that matter most for its category, see {@link rowDetailKeys} */
export function ingredientFigures(ingredient: Ingredient): IngredientFigure[] {
  const get = (key: CompKey) => ingredient.get_comp(key);
  return rowDetailKeys(ingredientCategory(ingredient), get).map((key) => ({
    key,
    label: comp_key_as_short_str(key),
    name: comp_key_as_long_str(key),
    value: get(key),
  }));
}

/**
 * An ingredient's figures as a tile each, its label over its value, with its full name on hover.
 * `className` lays the tiles out and sizes the labels; one too long for its tile is cut short.
 */
export function FigureTiles({
  figures,
  className,
  testId,
}: {
  figures: IngredientFigure[];
  className: string;
  testId: string;
}) {
  return (
    <div className={`gap-1 ${className}`} data-testid={testId}>
      {figures.map(({ key, label, name, value }) => (
        <div key={key} className="bg-surface rounded-md px-1.5 py-1" title={name}>
          <div className="text-secondary truncate">{label}</div>
          <div className="text-txt-prim font-mono text-sm">
            {formatCompositionValue(value).trim()}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * An ingredient's figures on its page, those a recipe row's details show, in tiles as wide as their
 * labels, the short ones evened out by {@link INGREDIENT_FIGURE_MIN_W}. Renders nothing where every
 * figure is zero, as for water or an essential oil.
 */
export function IngredientFigures({ ingredient }: { ingredient: Ingredient }) {
  const figures = useMemo(() => ingredientFigures(ingredient), [ingredient]);

  if (figures.every(({ value }) => value === 0)) return null;
  return (
    <div className="mb-3">
      <FigureTiles
        figures={figures}
        className={`flex flex-wrap text-sm ${INGREDIENT_FIGURE_MIN_W}`}
        testId="ingredient-figures"
      />
      <div className="text-secondary mt-1 text-xs">Per 100 g</div>
    </div>
  );
}
