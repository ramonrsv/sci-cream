/**
 * The pages of built-in recipes, each at `/recipes/<author>/<name>` by their slugs, with its embed
 * at the same path under `/share/embed`. Renaming an entry moves its page, breaking links to it.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { allRecipeEntries, entrySlug, type RecipeEntryJson } from "@workspace/sci-cream";

import type { BuiltInRecipeRef } from "@/lib/built-in-link";
import { pageMetadata } from "@/lib/metadata";
import { NAV_ITEMS } from "@/lib/nav";
import { SHARE_EMBED_PATH } from "@/lib/recipe/share";
import { verifyDefined } from "@/lib/util";

/** A built-in recipe page's params: the slugs of the recipe's author and name. */
export interface BuiltInRecipeParams {
  author: string;
  name: string;
}

/** The params of `recipe`'s page. Every built-in recipe has an author. */
function recipeParams({ name, author }: BuiltInRecipeRef): BuiltInRecipeParams {
  verifyDefined(author, `Built-in recipe "${name}" has no author`);
  return { author: entrySlug(author), name: entrySlug(name) };
}

/** The path of the page with `params`. */
function recipePathOf({ author, name }: BuiltInRecipeParams): string {
  return `${NAV_ITEMS.recipes.href}/${author}/${name}`;
}

/** The path of `recipe`'s page. */
export function builtInRecipePath(recipe: BuiltInRecipeRef): string {
  return recipePathOf(recipeParams(recipe));
}

/** The path of `recipe`'s embed: its page's, under the share viewer's embed. */
export function builtInRecipeEmbedPath(recipe: BuiltInRecipeRef): string {
  return `${SHARE_EMBED_PATH}${builtInRecipePath(recipe)}`;
}

/** Every built-in recipe page's params, to prerender each. */
export function builtInRecipeParams(): BuiltInRecipeParams[] {
  return allRecipeEntries.map(recipeParams);
}

/** Each built-in recipe, by its page's path. */
const RECIPE_BY_PATH = new Map(allRecipeEntries.map((entry) => [builtInRecipePath(entry), entry]));

/** The built-in recipe whose page has `params`, or the 404. */
export function builtInRecipeAt(params: BuiltInRecipeParams): RecipeEntryJson {
  const recipe = RECIPE_BY_PATH.get(recipePathOf(params));
  if (recipe === undefined) notFound();
  return recipe;
}

/** A built-in recipe's title: the recipe, and who it's by. */
function builtInRecipeTitle({ name, author }: BuiltInRecipeRef): string {
  return `${name} by ${author}`;
}

/** A built-in recipe page's metadata, its description a template, as notes can be long or none. */
export function builtInRecipeMetadata(recipe: BuiltInRecipeRef): Metadata {
  const { name, author } = recipe;
  return pageMetadata({
    title: builtInRecipeTitle(recipe),
    description:
      `${name}, a recipe by ${author}: ` +
      "its ingredients and mix properties, to load into the calculator.",
    path: builtInRecipePath(recipe),
  });
}

/** A built-in recipe embed's metadata: its title, kept out of search indexes like every embed. */
export function builtInRecipeEmbedMetadata(recipe: BuiltInRecipeRef): Metadata {
  return { title: builtInRecipeTitle(recipe), robots: { index: false } };
}
