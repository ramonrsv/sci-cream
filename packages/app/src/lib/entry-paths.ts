/**
 * The paths of built-in entries' pages: a recipe's is `/recipes/<author>/<name>` by their slugs,
 * with its embed at the same path under `/share/embed`, its author's is `/recipes/<author>`, and an
 * ingredient's is `/ingredients/<name>`. Renaming an entry moves its page, breaking links to it.
 *
 * Reads none of the entries, so client code that links to a page needn't import them.
 * `entry-pages.ts` finds the entry at each path.
 */

import { entrySlug } from "@workspace/sci-cream";

import type { BuiltInRecipeRef } from "@/lib/built-in-link";
import { NAV_ITEMS } from "@/lib/nav";
import { SHARE_EMBED_PATH } from "@/lib/recipe/share";
import { verifyDefined } from "@/lib/util";

/** A built-in recipe page's params: the slugs of the recipe's author and name. */
export interface BuiltInRecipeParams {
  author: string;
  name: string;
}

/** A built-in recipe author's page's params: the slug of the author. */
export interface BuiltInAuthorParams {
  author: string;
}

/** A built-in ingredient page's params: the slug of the ingredient's name. */
export interface BuiltInIngredientParams {
  slug: string;
}

/** The author of `recipe`, which every built-in recipe has. */
export function recipeAuthor({ name, author }: BuiltInRecipeRef): string {
  verifyDefined(author, `Built-in recipe "${name}" has no author`);
  return author;
}

/** The params of `recipe`'s page. */
export function recipeParams(recipe: BuiltInRecipeRef): BuiltInRecipeParams {
  return { author: entrySlug(recipeAuthor(recipe)), name: entrySlug(recipe.name) };
}

/** The path of the author page with `params`. */
export function authorPathOf({ author }: BuiltInAuthorParams): string {
  return `${NAV_ITEMS.recipes.href}/${author}`;
}

/** The path of the recipe page with `params`, under its author's. */
export function recipePathOf({ author, name }: BuiltInRecipeParams): string {
  return `${authorPathOf({ author })}/${name}`;
}

/** The path of `recipe`'s page. */
export function builtInRecipePath(recipe: BuiltInRecipeRef): string {
  return recipePathOf(recipeParams(recipe));
}

/** The path of `recipe`'s embed: its page's, under the share viewer's embed. */
export function builtInRecipeEmbedPath(recipe: BuiltInRecipeRef): string {
  return `${SHARE_EMBED_PATH}${builtInRecipePath(recipe)}`;
}

/** The path of the page of `recipe`'s author. */
export function builtInAuthorPath(recipe: BuiltInRecipeRef): string {
  return authorPathOf({ author: recipeParams(recipe).author });
}

/** The path of the ingredient page with `params`. */
function ingredientPathOf({ slug }: BuiltInIngredientParams): string {
  return `${NAV_ITEMS.ingredients.href}/${slug}`;
}

/** The path of the page of the built-in ingredient `name`. */
export function builtInIngredientPath(name: string): string {
  return ingredientPathOf({ slug: entrySlug(name) });
}
