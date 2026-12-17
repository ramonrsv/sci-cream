import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

import {
  Category,
  CompKey,
  Composition,
  Ingredient,
  PropKey,
  TsCategory,
} from "@workspace/sci-cream";

import {
  CategoryBar,
  CategoryDot,
  CategoryTag,
  bridgeIngredientCategory,
  categoryFromName,
  compKeyCategory,
  ingredientCategory,
  propKeyCategory,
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

describe("propKeyCategory", () => {
  it("names the category behind each source's total", () => {
    expect(propKeyCategory(PropKey.MilkSolids)).toBe(Category.Dairy);
    expect(propKeyCategory(PropKey.EggSolids)).toBe(Category.Egg);
    expect(propKeyCategory(PropKey.CocoaSolids)).toBe(Category.Chocolate);
    expect(propKeyCategory(PropKey.NutSolids)).toBe(Category.Nut);
    expect(propKeyCategory(PropKey.TotalSweeteners)).toBe(Category.Sweetener);
    expect(propKeyCategory(PropKey.TotalStabilizers)).toBe(Category.Stabilizer);
    expect(propKeyCategory(PropKey.TotalEmulsifiers)).toBe(Category.Emulsifier);
    expect(propKeyCategory(PropKey.Alcohol)).toBe(Category.Alcohol);
  });

  it("returns undefined for a property no one category stands behind", () => {
    expect(propKeyCategory(PropKey.TotalSolids)).toBeUndefined();
    expect(propKeyCategory(PropKey.MilkFat)).toBeUndefined();
    expect(propKeyCategory(PropKey.FPD)).toBeUndefined();
  });
});

describe("compKeyCategory", () => {
  it("names the category behind a source's composition value", () => {
    expect(compKeyCategory(CompKey.MilkSolids)).toBe(Category.Dairy);
    expect(compKeyCategory(CompKey.CocoaSolids)).toBe(Category.Chocolate);
  });

  it("returns undefined for a value no one category stands behind", () => {
    expect(compKeyCategory(CompKey.MilkFat)).toBeUndefined();
    expect(compKeyCategory(CompKey.Energy)).toBeUndefined();
  });
});

describe("CategoryBar", () => {
  it("fills the bar with the category's hue", () => {
    const { container } = render(<CategoryBar category={Category.Dairy} />);
    const bar = container.firstElementChild as HTMLElement;

    expect(bar).toHaveAttribute("data-category", Category.Dairy);
    expect(bar).toHaveAttribute("title", Category.Dairy);
    expect(bar.style.backgroundColor).toBe(getCssColor(ingredientColor(Category.Dairy)));
  });

  it("renders an invisible placeholder with no category", () => {
    const { container } = render(<CategoryBar />);
    const bar = container.firstElementChild as HTMLElement;

    expect(bar).toHaveClass("invisible");
    expect(bar).not.toHaveAttribute("data-category");
  });
});

describe("categoryFromName", () => {
  it("finds every category by its name", () => {
    for (const category of Object.values(Category)) {
      expect(categoryFromName(category)).toBe(category);
    }
  });

  it("finds none for an unknown or missing name", () => {
    expect(categoryFromName("dairy")).toBeUndefined();
    expect(categoryFromName("Spice")).toBeUndefined();
    expect(categoryFromName(undefined)).toBeUndefined();
  });
});

describe("CategoryTag", () => {
  it("tints the tag with the category's hue", () => {
    const { container } = render(<CategoryTag name="Chocolate" className="truncate" />);
    const tag = container.firstElementChild as HTMLElement;

    expect(tag).toHaveTextContent("Chocolate");
    expect(tag).toHaveClass("category-tag", "truncate");
    expect(tag).toHaveAttribute("data-category", Category.Chocolate);
    expect(tag.style.getPropertyValue("--cat")).toBe(
      getCssColor(ingredientColor(Category.Chocolate)),
    );
  });

  it("falls back to the plain tag for an unknown category", () => {
    const { container } = render(<CategoryTag name="Spice" />);
    const tag = container.firstElementChild as HTMLElement;

    expect(tag).toHaveTextContent("Spice");
    expect(tag).toHaveClass("meta-tag");
    expect(tag).not.toHaveAttribute("data-category");
  });
});
