/**
 * Links to built-in recipes and ingredients: the URLs of their pages and of a recipe's embed.
 * Changing their format breaks links already shared, as does renaming an entry.
 */

import {
  builtInIngredientPath,
  builtInRecipeEmbedPath,
  builtInRecipePath,
} from "@/lib/entry-pages";

/** A built-in recipe, as its link names it. */
export interface BuiltInRecipeRef {
  name: string;
  author?: string;
}

/** The URL of `recipe`'s page. */
export function builtInRecipeUrl(recipe: BuiltInRecipeRef, origin: string): string {
  return `${origin}${builtInRecipePath(recipe)}`;
}

/** The URL of `recipe`'s embed. */
export function builtInRecipeEmbedUrl(recipe: BuiltInRecipeRef, origin: string): string {
  return `${origin}${builtInRecipeEmbedPath(recipe)}`;
}

/** The URL of the page of the built-in ingredient `name`. */
export function builtInIngredientUrl(name: string, origin: string): string {
  return `${origin}${builtInIngredientPath(name)}`;
}
