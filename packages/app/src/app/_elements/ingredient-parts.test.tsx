import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { Bridge, Composition } from "@workspace/sci-cream";

import { IngredientParts, ingredientParts, WATER_COLOR } from "@/app/_elements/ingredient-parts";
import { getCssColor, IngredientColor } from "@/lib/styles/colors";

afterEach(cleanup);

let bridge: Bridge;

beforeAll(async () => {
  const { Bridge, new_ingredient_database_seeded_from_embedded_data } =
    await import("@workspace/sci-cream");
  bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
});

/** The composition of the built-in ingredient named `name` */
const compositionOf = (name: string): Composition =>
  bridge.get_ingredient_by_name(name).composition;

/** Each part's id and grams, to one decimal */
const gramsById = (name: string) =>
  Object.fromEntries(
    ingredientParts(compositionOf(name)).map((p) => [p.id, Math.round(p.grams * 10) / 10]),
  );

const totalGrams = (name: string) =>
  ingredientParts(compositionOf(name)).reduce((sum, p) => sum + p.grams, 0);

describe("ingredientParts", () => {
  it("splits a milk chocolate into milk, cocoa, sweeteners and other solids", () => {
    expect(gramsById("Lindt Classic Milk Chocolate")).toEqual({
      "milk-solids": 22.1,
      "cocoa-solids": 30,
      sweeteners: 46.1,
      "other-solids": 1.8,
    });
  });

  it("keeps an egg's own emulsifiers inside its egg solids", () => {
    expect(gramsById("Egg Yolk")).toEqual({ "egg-solids": 49, water: 51 });
  });

  it("names a spread's parts in order, origins first and water last", () => {
    expect(
      ingredientParts(compositionOf("Nutella Hazelnut Spread with Cocoa")).map((p) => p.id),
    ).toEqual([
      "milk-solids",
      "cocoa-solids",
      "nut-solids",
      "sweeteners",
      "emulsifiers",
      "other-solids",
      "water",
    ]);
  });

  it("shows a single-part ingredient as one part", () => {
    expect(gramsById("Sucrose")).toEqual({ sweeteners: 100 });
    expect(gramsById("Guar Gum")).toEqual({ stabilizers: 100 });
    expect(gramsById("Vodka")).toEqual({ alcohol: 33.3, water: 66.7 });
  });

  it("sums to the whole 100 g", () => {
    for (const name of [
      "Lindt Classic Milk Chocolate",
      "Egg Yolk",
      "Nutella Hazelnut Spread with Cocoa",
      "35% Cream",
      "Strawberry",
      "Vodka",
    ]) {
      expect(totalGrams(name), name).toBeCloseTo(100, 6);
    }
  });

  it("colors each part by its category, and water apart from them", () => {
    const parts = ingredientParts(compositionOf("35% Cream"));
    expect(parts.map((p) => [p.id, p.color])).toEqual([
      ["milk-solids", getCssColor(IngredientColor.Dairy)],
      ["water", WATER_COLOR],
    ]);
  });
});

describe("IngredientParts", () => {
  it("labels the bar with every part per 100 g", () => {
    render(<IngredientParts composition={compositionOf("Vodka")} />);
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "Per 100 g: Alcohol 33.3%, Water 66.7%",
    );
  });

  it("draws a segment per part, and names each in the legend", () => {
    render(<IngredientParts composition={compositionOf("Lindt Classic Milk Chocolate")} />);
    const segments = Array.from(screen.getByRole("img").children) as HTMLElement[];
    expect(segments.map((s) => s.dataset.part)).toEqual([
      "milk-solids",
      "cocoa-solids",
      "sweeteners",
      "other-solids",
    ]);
    const items = screen.getAllByRole("listitem", { hidden: true }).map((li) => li.textContent);
    expect(items).toEqual([
      "Milk solids 22.1%",
      "Cocoa solids 30%",
      "Sweeteners 46.1%",
      "Other solids 1.8%",
    ]);
  });
});
