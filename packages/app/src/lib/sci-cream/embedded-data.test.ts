import { describe, it, expect } from "vitest";

import { allRecipeEntries, allSpecEntries, isSpecEntryAlias } from "@workspace/sci-cream";

import { getEmbeddedDataSummary } from "./embedded-data";

describe("getEmbeddedDataSummary", () => {
  it("counts the recipes and ingredients that the Recipes and Ingredients pages list", () => {
    const summary = getEmbeddedDataSummary();
    expect(summary.recipeCount).toBe(allRecipeEntries.length);
    expect(summary.ingredientCount).toBe(allSpecEntries.length);
  });

  it("counts the ingredients with a definition of their own apart, leaving out the aliases", () => {
    const summary = getEmbeddedDataSummary();
    const aliases = allSpecEntries.filter(isSpecEntryAlias).length;
    expect(aliases).toBeGreaterThan(0);
    expect(summary.nonAliasIngredientCount).toBe(summary.ingredientCount - aliases);
  });

  it("names every recipe author once, alphabetically", () => {
    const { recipeAuthors } = getEmbeddedDataSummary();
    const authors = new Set(allRecipeEntries.map(({ author }) => author).filter(Boolean));
    expect(recipeAuthors).toEqual([...authors].sort((a, b) => a!.localeCompare(b!)));
  });
});
