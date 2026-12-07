import { expect, test } from "vitest";

import { allSpecEntries, specEntryName } from "./data.ingredients";
import { type RecipeEntryJson, allRecipeEntries } from "./data.recipes";
import { entrySlug } from "./slug";

// --- The rules ---

test("entrySlug lowercases and joins words with a dash", () => {
  expect(entrySlug("Dana Cree")).toBe("dana-cree");
});

test("entrySlug turns each run of other characters into one dash", () => {
  expect(entrySlug("Cocoa Powder, 10/12% Fat")).toBe("cocoa-powder-10-12-fat");
  expect(entrySlug("White Cream, -11°C")).toBe("white-cream-11-c");
});

test("entrySlug trims dashes from the ends", () => {
  expect(entrySlug('"Double Origin" Chocolate Ice Cream')).toBe(
    "double-origin-chocolate-ice-cream",
  );
  expect(entrySlug("Cadbury Dairy Milk Chocolate (UK)")).toBe("cadbury-dairy-milk-chocolate-uk");
});

test("entrySlug drops apostrophes, straight or curly", () => {
  expect(entrySlug("Green & Black's Organic Milk Chocolate")).toBe(
    "green-blacks-organic-milk-chocolate",
  );
  expect(entrySlug("Baker’s Chocolate")).toBe("bakers-chocolate");
});

test("entrySlug drops accents", () => {
  expect(entrySlug("Crème Fraîche")).toBe("creme-fraiche");
});

// --- The built-in entries ---

/** Each slug of `names` that is empty or shared by more than one of them, with its names. */
function slugClashes(names: string[]): [string, string[]][] {
  const bySlug = new Map<string, string[]>();
  for (const name of names) {
    const slug = entrySlug(name);
    bySlug.set(slug, [...(bySlug.get(slug) ?? []), name]);
  }
  return [...bySlug].filter(([slug, group]) => slug === "" || group.length > 1);
}

test("Every built-in recipe has an author", () => {
  expect(allRecipeEntries.filter((entry) => !entry.author).map((entry) => entry.name)).toEqual([]);
});

test("Built-in ingredient slugs are unique and not empty", () => {
  expect(slugClashes(allSpecEntries.map(specEntryName))).toEqual([]);
});

test("Built-in recipe author slugs are unique and not empty", () => {
  const authors = new Set(allRecipeEntries.map((entry) => entry.author ?? ""));
  expect(slugClashes([...authors])).toEqual([]);
});

test("Built-in recipe name slugs are unique within their author and not empty", () => {
  const byAuthor = new Map<string, RecipeEntryJson[]>();
  for (const entry of allRecipeEntries) {
    const author = entry.author ?? "";
    byAuthor.set(author, [...(byAuthor.get(author) ?? []), entry]);
  }
  for (const [author, entries] of byAuthor) {
    expect(slugClashes(entries.map((entry) => entry.name)), author).toEqual([]);
  }
});
