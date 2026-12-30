/**
 * The pages of built-in recipes, their authors, and built-in ingredients, each at its path from
 * `entry-paths.ts`: the params to prerender it, the entry it shows, and its metadata.
 *
 * Reads every entry, so only routes import it. Client code takes the paths it links to from
 * `entry-paths.ts`.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import {
  allRecipeEntries,
  allSpecEntries,
  entrySlug,
  recipeEntryIntro,
  specEntryName,
  type DataFileIntro,
  type RecipeEntryJson,
  type SpecEntryJson,
} from "@workspace/sci-cream";

import type { BuiltInRecipeRef } from "@/lib/built-in-link";
import {
  authorPathOf,
  builtInIngredientPath,
  builtInRecipePath,
  recipeAuthor,
  recipeParams,
  recipePathOf,
  type BuiltInAuthorParams,
  type BuiltInIngredientParams,
  type BuiltInRecipeParams,
} from "@/lib/entry-paths";
import { pageMetadata } from "@/lib/metadata";
import { verifyDefined } from "@/lib/util";

/**
 * A built-in recipe author: their name, their page's path, data file intro, and recipes.
 * The intro is their page's body, so every author's data file has one.
 */
export interface BuiltInAuthor {
  name: string;
  path: string;
  intro: DataFileIntro;
  recipes: RecipeEntryJson[];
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

/**
 * The authors of `recipes`, by their pages' slugs, each with their recipes in the order given.
 * Throws for an author whose data file has no intro.
 */
function groupByAuthor(recipes: RecipeEntryJson[]): Map<string, BuiltInAuthor> {
  const authors = new Map<string, BuiltInAuthor>();
  for (const recipe of recipes) {
    const { author: slug } = recipeParams(recipe);
    let author = authors.get(slug);
    if (author === undefined) {
      const name = recipeAuthor(recipe);
      const intro = recipeEntryIntro(recipe);
      verifyDefined(intro, `Built-in recipe author "${name}" has no data file intro`);
      author = { name, path: authorPathOf({ author: slug }), intro, recipes: [] };
      authors.set(slug, author);
    }
    author.recipes.push(recipe);
  }
  return authors;
}

/** The authors {@link authorsBySlug} grouped, once it has run. */
let groupedAuthors: Map<string, BuiltInAuthor> | undefined;

/**
 * Each built-in recipe author, by their page's slug, with their recipes in data file order.
 * Grouped on first use, not on import, so importing this module for other pages checks no intro.
 */
function authorsBySlug(): Map<string, BuiltInAuthor> {
  groupedAuthors ??= groupByAuthor(allRecipeEntries);
  return groupedAuthors;
}

/** Every built-in recipe author, in data file order. */
export function builtInAuthors(): BuiltInAuthor[] {
  return [...authorsBySlug().values()];
}

/** Every built-in recipe author page's params, to prerender each. */
export function builtInAuthorParams(): BuiltInAuthorParams[] {
  return [...authorsBySlug().keys()].map((author) => ({ author }));
}

/** The built-in recipe author whose page has `params`, or the 404. */
export function builtInAuthorAt({ author }: BuiltInAuthorParams): BuiltInAuthor {
  const found = authorsBySlug().get(author);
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

/** Every built-in ingredient page's params, aliases included, to prerender each. */
export function builtInIngredientParams(): BuiltInIngredientParams[] {
  return allSpecEntries.map((entry) => ({ slug: entrySlug(specEntryName(entry)) }));
}

/** Each built-in ingredient, by its page's slug. */
const INGREDIENT_BY_SLUG = new Map(
  allSpecEntries.map((entry) => [entrySlug(specEntryName(entry)), entry]),
);

/** The built-in ingredient whose page has `params`, or the 404. */
export function builtInIngredientAt({ slug }: BuiltInIngredientParams): SpecEntryJson {
  const entry = INGREDIENT_BY_SLUG.get(slug);
  if (entry === undefined) notFound();
  return entry;
}

/** A built-in ingredient page's metadata, its description templated as a recipe page's is. */
export function builtInIngredientMetadata(entry: SpecEntryJson): Metadata {
  const name = specEntryName(entry);
  return pageMetadata({
    title: name,
    description: `${name}, a built-in ingredient: its composition and the spec defining it, for the calculator.`,
    path: builtInIngredientPath(name),
  });
}
