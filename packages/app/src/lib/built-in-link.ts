/**
 * Links to built-in recipes and ingredients by name, which open `/recipes` or `/ingredients` with
 * the entry selected, or a recipe in the share viewer's embed. Changing their format breaks links
 * already shared, as does renaming an entry.
 */

import { recipeEntryId } from "@workspace/sci-cream";

import { SHARE_EMBED_PATH } from "@/lib/recipe/share";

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

/** The page that lists the built-in recipes. */
const RECIPES_PATH = "/recipes";

/** The page that lists the built-in ingredients. */
const INGREDIENTS_PATH = "/ingredients";

/** A recipe's link params: `name`, and `author` unless it has none. */
function recipeParams({ name, author }: BuiltInRecipeRef): URLSearchParams {
  return new URLSearchParams({ name, ...(author !== undefined && { author }) });
}

/** The link that opens `/recipes` with `recipe` selected. */
export function builtInRecipeUrl(recipe: BuiltInRecipeRef, origin: string): string {
  return `${origin}${RECIPES_PATH}?${recipeParams(recipe).toString()}`;
}

/** The share viewer's embed URL for `recipe`, which it looks up by name. */
export function builtInRecipeEmbedUrl(recipe: BuiltInRecipeRef, origin: string): string {
  return `${origin}${SHARE_EMBED_PATH}?${recipeParams(recipe).toString()}`;
}

/** The link that opens `/ingredients` with the ingredient `name` selected. */
export function builtInIngredientUrl(name: string, origin: string): string {
  return `${origin}${INGREDIENTS_PATH}?${new URLSearchParams({ name }).toString()}`;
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
