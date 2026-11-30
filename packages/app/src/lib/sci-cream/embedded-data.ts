/**
 * Counts of the crate's embedded data, for the pages that cite them: the home page's directory,
 * and the docs pages' `{{name}}` placeholders.
 */

import { allRecipeEntries, allSpecEntries, getNonAliasIngredientSpecs } from "@workspace/sci-cream";

/** What the built-in data holds, as the Recipes and Ingredients pages list it. */
export interface EmbeddedDataSummary {
  recipeCount: number;
  /** Authors of the built-in recipes, in alphabetical order. */
  recipeAuthors: string[];
  /** Every ingredient entry, aliases included, as the Ingredients page lists them. */
  ingredientCount: number;
  /** The ingredients with a definition of their own: every entry but the aliases. */
  nonAliasIngredientCount: number;
}

/** Count the embedded recipes and ingredients, and name the recipes' authors. */
export function getEmbeddedDataSummary(): EmbeddedDataSummary {
  const authors = new Set(allRecipeEntries.flatMap(({ author }) => (author ? [author] : [])));
  return {
    recipeCount: allRecipeEntries.length,
    recipeAuthors: [...authors].sort((a, b) => a.localeCompare(b)),
    ingredientCount: allSpecEntries.length,
    nonAliasIngredientCount: getNonAliasIngredientSpecs().length,
  };
}
