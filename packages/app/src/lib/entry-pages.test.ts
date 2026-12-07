import { describe, it, expect, vi } from "vitest";

import { allRecipeEntries, recipeEntryId } from "@workspace/sci-cream";

import {
  builtInRecipeAt,
  builtInRecipeEmbedMetadata,
  builtInRecipeEmbedPath,
  builtInRecipeMetadata,
  builtInRecipeParams,
  builtInRecipePath,
} from "@/lib/entry-pages";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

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

describe("builtInRecipeParams", () => {
  it("gives every built-in recipe's page, each finding its recipe", () => {
    const params = builtInRecipeParams();
    expect(params.map((p) => recipeEntryId(builtInRecipeAt(p)))).toEqual(
      allRecipeEntries.map(recipeEntryId),
    );
  });
});

describe("builtInRecipeAt", () => {
  it("finds the recipe whose page has the params", () => {
    const recipe = builtInRecipeAt({ author: "underbelly", name: "standard-base" });
    expect(recipeEntryId(recipe)).toBe("Underbelly: Standard Base");
  });

  it("gives the 404 for params no built-in recipe's page has", () => {
    expect(() => builtInRecipeAt({ author: "underbelly", name: "no-such-recipe" })).toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(() => builtInRecipeAt({ author: "nobody", name: "standard-base" })).toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});

describe("builtInRecipeMetadata", () => {
  it("titles the page by the recipe and its author, credited to its path", () => {
    const metadata = builtInRecipeMetadata(STANDARD_BASE);
    expect(metadata.title).toBe("Standard Base by Underbelly");
    expect(metadata.alternates?.canonical).toBe("/recipes/underbelly/standard-base");
    expect(metadata.description).toContain("Standard Base, a recipe by Underbelly");
  });

  it("describes every built-in recipe within a search snippet", () => {
    for (const recipe of allRecipeEntries) {
      expect(builtInRecipeMetadata(recipe).description?.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("builtInRecipeEmbedMetadata", () => {
  it("titles the embed as its page, and keeps it out of search indexes", () => {
    expect(builtInRecipeEmbedMetadata(STANDARD_BASE)).toEqual({
      title: "Standard Base by Underbelly",
      robots: { index: false },
    });
  });
});
