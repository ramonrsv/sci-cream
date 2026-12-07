/**
 * The pages of built-in recipes, each at `/recipes/<author>/<name>` by their slugs, with its embed
 * at the same path under `/share/embed`, and of their authors, at `/recipes/<author>`. Renaming an
 * entry moves its page, breaking links to it.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import {
  allRecipeEntries,
  entrySlug,
  recipeEntryIntro,
  type DataFileIntro,
  type RecipeEntryJson,
} from "@workspace/sci-cream";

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

/** A built-in recipe author's page's params: the slug of the author. */
export interface BuiltInAuthorParams {
  author: string;
}

/** A built-in recipe author: their name, their page's path, data file intro, and recipes. */
export interface BuiltInAuthor {
  name: string;
  path: string;
  intro: DataFileIntro | undefined;
  recipes: RecipeEntryJson[];
}

/** The author of `recipe`, which every built-in recipe has. */
function recipeAuthor({ name, author }: BuiltInRecipeRef): string {
  verifyDefined(author, `Built-in recipe "${name}" has no author`);
  return author;
}

/** The params of `recipe`'s page. */
function recipeParams(recipe: BuiltInRecipeRef): BuiltInRecipeParams {
  return { author: entrySlug(recipeAuthor(recipe)), name: entrySlug(recipe.name) };
}

/** The path of the author page with `params`. */
function authorPathOf({ author }: BuiltInAuthorParams): string {
  return `${NAV_ITEMS.recipes.href}/${author}`;
}

/** The path of the recipe page with `params`, under its author's. */
function recipePathOf({ author, name }: BuiltInRecipeParams): string {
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

/** The path of the page of `recipe`'s author. */
export function builtInAuthorPath(recipe: BuiltInRecipeRef): string {
  return authorPathOf({ author: recipeParams(recipe).author });
}

/** The authors of `recipes`, by their pages' slugs, each with their recipes in the order given. */
function groupByAuthor(recipes: RecipeEntryJson[]): Map<string, BuiltInAuthor> {
  const authors = new Map<string, BuiltInAuthor>();
  for (const recipe of recipes) {
    const { author: slug } = recipeParams(recipe);
    const author = authors.get(slug) ?? {
      name: recipeAuthor(recipe),
      path: authorPathOf({ author: slug }),
      intro: recipeEntryIntro(recipe),
      recipes: [],
    };
    author.recipes.push(recipe);
    authors.set(slug, author);
  }
  return authors;
}

/** Each built-in recipe author, by their page's slug, with their recipes in data file order. */
const AUTHOR_BY_SLUG = groupByAuthor(allRecipeEntries);

/** Every built-in recipe author, in data file order. */
export function builtInAuthors(): BuiltInAuthor[] {
  return [...AUTHOR_BY_SLUG.values()];
}

/** Every built-in recipe author page's params, to prerender each. */
export function builtInAuthorParams(): BuiltInAuthorParams[] {
  return [...AUTHOR_BY_SLUG.keys()].map((author) => ({ author }));
}

/** The built-in recipe author whose page has `params`, or the 404. */
export function builtInAuthorAt({ author }: BuiltInAuthorParams): BuiltInAuthor {
  const found = AUTHOR_BY_SLUG.get(author);
  if (found === undefined) notFound();
  return found;
}

/** A built-in recipe author page's metadata, its description counting their recipes. */
export function builtInAuthorMetadata({ name, path, recipes }: BuiltInAuthor): Metadata {
  return pageMetadata({
    title: `Recipes by ${name}`,
    description:
      `The ${recipes.length} recipes by ${name}, with notes on them all. ` +
      "Open any to see its ingredients and mix properties, and load it into the calculator.",
    path,
  });
}
