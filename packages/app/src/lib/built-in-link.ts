/**
 * Links to built-in recipes and ingredients: the URLs of their pages and of a recipe's embed.
 * Changing their format breaks links already shared, as does renaming an entry.
 */

import { allSpecEntries, specEntryName } from "@workspace/sci-cream";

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

/** The names of the built-in ingredients, aliases included, each with a page. */
const BUILT_IN_INGREDIENT_NAMES: ReadonlySet<string> = new Set(allSpecEntries.map(specEntryName));

/**
 * The path of the page of the built-in ingredient `name`, unless no built-in has that name, or one
 * of `userDefinedNames` does: a user-defined spec replaces the built-in of the same name in the
 * calculation, so the page would show an ingredient the recipe doesn't use.
 */
export function builtInIngredientHref(
  name: string,
  userDefinedNames: ReadonlySet<string>,
): string | undefined {
  if (!BUILT_IN_INGREDIENT_NAMES.has(name) || userDefinedNames.has(name)) return undefined;
  return builtInIngredientPath(name);
}
