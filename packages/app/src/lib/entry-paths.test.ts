import { describe, it, expect } from "vitest";

import {
  builtInAuthorPath,
  builtInIngredientPath,
  builtInRecipeEmbedPath,
  builtInRecipePath,
} from "@/lib/entry-paths";

const STANDARD_BASE = { name: "Standard Base", author: "Underbelly" };

describe("builtInRecipePath", () => {
  it("is the recipe's author slug, then its name slug, under /recipes", () => {
    expect(builtInRecipePath(STANDARD_BASE)).toBe("/recipes/underbelly/standard-base");
    expect(builtInRecipePath({ name: "White Cream, -11°C", author: "Corvitto" })).toBe(
      "/recipes/corvitto/white-cream-11-c",
    );
  });

  it("throws for a recipe with no author, as no built-in lacks one", () => {
    expect(() => builtInRecipePath({ name: "My Base" })).toThrow(
      'Built-in recipe "My Base" has no author',
    );
  });
});

describe("builtInRecipeEmbedPath", () => {
  it("is the page's path under /share/embed", () => {
    expect(builtInRecipeEmbedPath(STANDARD_BASE)).toBe(
      "/share/embed/recipes/underbelly/standard-base",
    );
  });
});

describe("builtInAuthorPath", () => {
  it("is the recipe's author slug under /recipes", () => {
    expect(builtInAuthorPath(STANDARD_BASE)).toBe("/recipes/underbelly");
    expect(builtInAuthorPath({ name: "Vanilla Ice Cream", author: "Dana Cree" })).toBe(
      "/recipes/dana-cree",
    );
  });

  it("throws for a recipe with no author, as no built-in lacks one", () => {
    expect(() => builtInAuthorPath({ name: "My Base" })).toThrow(
      'Built-in recipe "My Base" has no author',
    );
  });
});

const COCOA_POWDER = "Cocoa Powder, 10/12% Fat";

describe("builtInIngredientPath", () => {
  it("is the ingredient's name slug under /ingredients", () => {
    expect(builtInIngredientPath(COCOA_POWDER)).toBe("/ingredients/cocoa-powder-10-12-fat");
    expect(builtInIngredientPath("Whole Milk")).toBe("/ingredients/whole-milk");
  });
});
