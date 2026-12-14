import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { Category } from "@workspace/sci-cream";

import { CategoryMix, categoryShares, formatSharePercent } from "@/app/_elements/category-mix";
import { makeEmptyRecipe, type Recipe } from "@/lib/recipe/recipe";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

afterEach(cleanup);

const CATEGORIES: Record<string, Category> = {
  Milk: Category.Dairy,
  Cream: Category.Dairy,
  Sucrose: Category.Sweetener,
  "Egg Yolk": Category.Egg,
  "Guar Gum": Category.Stabilizer,
  Salt: Category.Miscellaneous,
};

const categoryOf = (name: string) => CATEGORIES[name];

/** A recipe with the given rows filled in order, its mix total their sum */
function makeRecipe(rows: [string, number | undefined][]): Recipe {
  const recipe = makeEmptyRecipe(0);
  rows.forEach(([name, quantity], index) => {
    recipe.ingredientRows[index] = { index, name, quantity, ingredient: undefined };
  });
  const total = rows.reduce((sum, [, qty]) => sum + (qty ?? 0), 0);
  recipe.mixTotal = total || undefined;
  return recipe;
}

/** 1000 g: Dairy 80%, Sweetener 15%, Egg 4.5%, Stabilizer 0.3%, Miscellaneous 0.2% */
const RECIPE = makeRecipe([
  ["Milk", 500],
  ["Sucrose", 150],
  ["Cream", 300],
  ["Guar Gum", 3],
  ["Egg Yolk", 45],
  ["Salt", 2],
]);

describe("categoryShares", () => {
  it("sums grams by category, as percents of the mix, largest first", () => {
    expect(categoryShares(RECIPE, categoryOf)).toEqual([
      { category: Category.Dairy, grams: 800, percent: 80 },
      { category: Category.Sweetener, grams: 150, percent: 15 },
      { category: Category.Egg, grams: 45, percent: 4.5 },
      { category: Category.Stabilizer, grams: 3, percent: 0.3 },
      { category: Category.Miscellaneous, grams: 2, percent: 0.2 },
    ]);
  });

  it("leaves out rows with no category or no quantity, against the whole mix", () => {
    const recipe = makeRecipe([
      ["Milk", 750],
      ["Mystery", 250],
      ["Sucrose", undefined],
    ]);
    expect(categoryShares(recipe, categoryOf)).toEqual([
      { category: Category.Dairy, grams: 750, percent: 75 },
    ]);
  });

  it("is empty for an empty recipe", () => {
    expect(categoryShares(makeEmptyRecipe(0), categoryOf)).toEqual([]);
  });
});

describe("formatSharePercent", () => {
  it("rounds to one decimal and drops a trailing .0", () => {
    expect(formatSharePercent(84.04)).toBe("84");
    expect(formatSharePercent(11.94)).toBe("11.9");
    expect(formatSharePercent(0.2)).toBe("0.2");
    expect(formatSharePercent(100)).toBe("100");
  });

  it("shows a share that rounds to zero as under 0.1", () => {
    expect(formatSharePercent(0.04)).toBe("<0.1");
  });
});

describe("CategoryMix", () => {
  it("labels the bar with every category's share", () => {
    render(<CategoryMix recipe={RECIPE} categoryOf={categoryOf} />);
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "Mix by category: Dairy 80%, Sweetener 15%, Egg 4.5%, Stabilizer 0.3%, Miscellaneous 0.2%",
    );
  });

  it("draws a segment per category in its color, slivers for shares under 1%", () => {
    render(<CategoryMix recipe={RECIPE} categoryOf={categoryOf} />);
    const segments = Array.from(screen.getByRole("img").children) as HTMLElement[];
    expect(segments.map((s) => s.dataset.category)).toEqual([
      Category.Dairy,
      Category.Sweetener,
      Category.Egg,
      Category.Stabilizer,
      Category.Miscellaneous,
    ]);
    expect(segments[0].style.flex).toBe("80 0 0px");
    expect(segments[3].style.flex).toBe("0 0 3px");
    expect(segments[0].style.backgroundColor).toBe(getCssColor(ingredientColor(Category.Dairy)));
  });

  it("names each category in the legend, with a percent unless it is a sliver", () => {
    render(<CategoryMix recipe={RECIPE} categoryOf={categoryOf} />);
    const items = screen.getAllByRole("listitem", { hidden: true }).map((li) => li.textContent);
    expect(items).toEqual([
      "Dairy 80%",
      "Sweetener 15%",
      "Egg 4.5%",
      "Stabilizer",
      "Miscellaneous",
    ]);
  });

  it("renders nothing when no ingredient has a category", () => {
    const { container } = render(
      <CategoryMix recipe={makeRecipe([["Mystery", 100]])} categoryOf={categoryOf} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
