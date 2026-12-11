import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

import { Category, Composition, Ingredient, TsCategory } from "@workspace/sci-cream";

import {
  CategoryDot,
  bridgeIngredientCategory,
  ingredientCategory,
} from "@/app/_elements/category-dot";
import { makeWasmResourcesFromEmbeddedData } from "@/lib/resources/wasm";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

afterEach(cleanup);

describe("ingredientCategory", () => {
  it("names the category of a WASM ingredient", () => {
    for (const category of Object.values(Category)) {
      const ingredient = new Ingredient("Test", TsCategory[category], new Composition());
      expect(ingredientCategory(ingredient)).toBe(category);
    }
  });
});

describe("bridgeIngredientCategory", () => {
  const { wasmBridge } = makeWasmResourcesFromEmbeddedData();

  it("names the category of the ingredient a name resolves to", () => {
    expect(bridgeIngredientCategory(wasmBridge, "2% Milk")).toBe(Category.Dairy);
    expect(bridgeIngredientCategory(wasmBridge, "Dextrose")).toBe(Category.Sweetener);
  });

  it("returns undefined for a name that resolves to no ingredient", () => {
    expect(bridgeIngredientCategory(wasmBridge, "Not An Ingredient")).toBeUndefined();
  });
});

describe("CategoryDot", () => {
  it("fills the dot with the category's hue", () => {
    const { container } = render(<CategoryDot category={Category.Sweetener} />);
    const dot = container.firstElementChild as HTMLElement;

    expect(dot).toHaveAttribute("data-category", Category.Sweetener);
    expect(dot).toHaveAttribute("title", Category.Sweetener);
    expect(dot.style.backgroundColor).toBe(getCssColor(ingredientColor(Category.Sweetener)));
  });

  it("renders an invisible placeholder with no category", () => {
    const { container } = render(<CategoryDot />);
    const dot = container.firstElementChild as HTMLElement;

    expect(dot).toHaveClass("invisible");
    expect(dot).not.toHaveAttribute("data-category");
  });
});
