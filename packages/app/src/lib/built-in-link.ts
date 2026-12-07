/**
 * Links to built-in recipes and ingredients: the URLs of their pages and of a recipe's embed, and
 * the readers of links by name, which open `/recipes` or `/ingredients` with the entry selected,
 * or a recipe in the share viewer's embed. Changing their format breaks links already shared, as
 * does renaming an entry.
 */

import { recipeEntryId } from "@workspace/sci-cream";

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

/** A link to a built-in entry, read from a URL's params. */
export interface BuiltInLink {
  /** The entry's id: an ingredient's name, or a recipe's {@link recipeEntryId}. */
  id: string;
  /** The notice for a link naming no built-in entry. */
  notFoundText: string;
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

/** The built-in recipe `params` name, if they name one. */
export function parseBuiltInRecipeLink(params: URLSearchParams): BuiltInLink | undefined {
  const name = params.get("name");
  if (name === null) return undefined;

  const author = params.get("author") ?? undefined;
  return {
    id: recipeEntryId({ name, author }),
    notFoundText: `No built-in recipe named "${name}"${author ? ` by ${author}` : ""}.`,
  };
}

/** The built-in ingredient `params` name, if they name one. */
export function parseBuiltInIngredientLink(params: URLSearchParams): BuiltInLink | undefined {
  const name = params.get("name");
  if (name === null) return undefined;

  return { id: name, notFoundText: `No built-in ingredient named "${name}".` };
}
