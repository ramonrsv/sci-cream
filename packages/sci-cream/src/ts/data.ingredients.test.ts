import { expect, test } from "vitest";

import {
  into_ingredient_from_spec,
  TsCategory,
  Ingredient,
  Composition,
  get_all_spec_entries,
  get_spec_entry_by_name,
  get_all_independent_ingredient_specs,
  get_independent_ingredient_spec_by_name,
} from "../../dist/index";

import {
  type IngredientSpecJson,
  type AliasSpecJson,
  type SpecEntryJson,
  allSpecEntries,
  specEntryName,
  getSpecEntryByName,
  isSpecEntryIndependent,
  getIndependentIngredientSpecs,
  isSpecEntryAlias,
  getIndependentIngredientSpecByName,
  getNonAliasIngredientSpecs,
  specEntryIntro,
} from "./data.ingredients";
import { Category } from "./enums";

// Note: WASM functions like `get_all_spec_entries` may serialize missing optional fields as
// `null`, while the JSON source files omit them entirely. Both forms deserialize to equivalent
// `IngredientSpec` objects, so this is not a problem in practice.

// --- TS-side spec helpers ---

// Snapshots the full list of embedded spec entries with total / non-alias / independent counts in
// the header. Alias and composite entries carry a type prefix; plain independent ingredients are
// unprefixed. Replaces hand-maintained count constants: a data change shows exactly which entries
// were added, removed, or changed type.

/** Classifies a spec entry as an `alias`, a `composite`, or an independent `ingredient`. */
function specEntryKind(entry: SpecEntryJson): string {
  if (isSpecEntryAlias(entry)) return "alias";
  if (isSpecEntryIndependent(entry)) return "ingredient";
  return "composite";
}

/** Builds the count-headed report of embedded spec entries for snapshotting. */
function embeddedSpecEntriesReport(): string {
  const entries = allSpecEntries
    .map((entry) => ({ kind: specEntryKind(entry), name: specEntryName(entry) }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const total = entries.length;
  const nonAlias = entries.filter((e) => e.kind !== "alias").length;
  const independent = entries.filter((e) => e.kind === "ingredient").length;

  const header = `total: ${total}  (non-alias: ${nonAlias}, independent: ${independent})`;
  const lines = entries.map((e) => {
    const prefix = e.kind === "ingredient" ? "" : `[${e.kind}]`;
    return prefix.padEnd(11) + " " + e.name;
  });
  return [header, "", ...lines].join("\n");
}

test("Embedded spec entries", () => {
  expect(embeddedSpecEntriesReport()).toMatchSnapshot();
});

test("specEntryName returns name for ingredient/alias specs", () => {
  const ingredient: IngredientSpecJson = { name: "Test Ingredient", category: Category.Dairy };
  expect(specEntryName(ingredient)).toEqual("Test Ingredient");

  const alias: AliasSpecJson = { alias: "Whole Milk", for: "3.25% Milk" };
  expect(specEntryName(alias)).toEqual("Whole Milk");
});

test("specEntryName throws for invalid spec entry", () => {
  const invalidEntry = { invalid: "entry" } as unknown as SpecEntryJson;
  expect(() => specEntryName(invalidEntry)).toThrow();
});

test("specEntryIntro gives an entry its data file's intro, its links resolved", () => {
  const intro = specEntryIntro(getSpecEntryByName("70% Dark Chocolate"));
  expect(intro?.title).toBe("Chocolates");
  expect(intro?.text).toMatch(/\]\(\/rustdoc\//);
});

test("specEntryIntro is undefined for an entry whose file has only a title", () => {
  expect(specEntryIntro(getSpecEntryByName("Sucrose"))).toBeUndefined();
});

test("isSpecEntryAlias returns true for alias specs", () => {
  const alias: AliasSpecJson = { alias: "Whole Milk", for: "3.25% Milk" };
  expect(isSpecEntryAlias(alias)).toBe(true);
});

test("isSpecEntryAlias returns false for non-alias specs", () => {
  const ingredient: IngredientSpecJson = { name: "Test Ingredient", category: Category.Dairy };
  expect(isSpecEntryAlias(ingredient)).toBe(false);

  const composite: IngredientSpecJson = {
    name: "Composite Ingredient",
    category: Category.Dairy,
    CompositeSpec: { components: ["Part A", "Part B"] },
  };
  expect(isSpecEntryAlias(composite)).toBe(false);
});

test("isSpecEntryIndependent returns true for non-composite ingredient specs", () => {
  const ingredient: IngredientSpecJson = { name: "Test Ingredient", category: Category.Dairy };
  expect(isSpecEntryIndependent(ingredient)).toBe(true);
});

test("isSpecEntryIndependent returns false for alias and composite specs", () => {
  const alias: AliasSpecJson = { alias: "Whole Milk", for: "3.25% Milk" };
  expect(isSpecEntryIndependent(alias)).toBe(false);

  const composite: IngredientSpecJson = {
    name: "Composite Ingredient",
    category: Category.Dairy,
    CompositeSpec: { components: ["Part A", "Part B"] },
  };
  expect(isSpecEntryIndependent(composite)).toBe(false);
});

test("Every embedded spec's category is a Category name", () => {
  const categories: string[] = Object.values(Category);
  for (const spec of getNonAliasIngredientSpecs()) {
    expect(categories, spec.name).toContain(spec.category);
  }
});

test("getNonAliasIngredientSpecs excludes aliases", () => {
  const nonAlias = getNonAliasIngredientSpecs();
  expect(nonAlias.length).toBeGreaterThan(0);
  expect(nonAlias.length).toBeLessThan(allSpecEntries.length);
  expect(nonAlias.every((e) => !isSpecEntryAlias(e))).toBe(true);
});

test("getNonAliasIngredientSpecs all entries have name and category", () => {
  for (const spec of getNonAliasIngredientSpecs()) {
    expect(spec).toHaveProperty("name");
    expect(spec).toHaveProperty("category");
  }
});

test("getIndependentIngredientSpecs excludes aliases and composites", () => {
  const independent = getIndependentIngredientSpecs();
  expect(independent.length).toBeGreaterThan(0);
  expect(independent.length).toBeLessThan(allSpecEntries.length);
  expect(independent.every(isSpecEntryIndependent)).toBe(true);
});

test("getIndependentIngredientSpecs all entries have name and category", () => {
  for (const spec of getIndependentIngredientSpecs()) {
    expect(spec).toHaveProperty("name");
    expect(spec).toHaveProperty("category");
  }
});

test("getSpecEntryByName returns the matching entry", () => {
  for (const entry of allSpecEntries) {
    const name = specEntryName(entry);
    const found = getSpecEntryByName(name);
    expect(found).toBeDefined();
    expect(found).toEqual(entry);
  }
});

test("getSpecEntryByName throws for non-existent name", () => {
  expect(() => getSpecEntryByName("non_existent_ingredient")).toThrow();
});

test("getIndependentIngredientSpecByName returns the matching entry", () => {
  for (const entry of getIndependentIngredientSpecs()) {
    const name = specEntryName(entry);
    const found = getIndependentIngredientSpecByName(name);
    expect(found).toBeDefined();
    expect(found).toEqual(entry);
  }
});

test("getIndependentIngredientSpecByName, error cases", () => {
  expect(() => getIndependentIngredientSpecByName("non_existent_ingredient")).toThrow();
  expect(() => getIndependentIngredientSpecByName("Whole Milk")).toThrow(); // Alias entry
});

// --- WASM API ---

test("into_ingredient_from_spec creates Ingredient instances", () => {
  for (const ingSpec of getIndependentIngredientSpecs()) {
    const ingParsed = into_ingredient_from_spec(ingSpec);
    expect(ingParsed).toBeInstanceOf(Ingredient);
    expect(Object.values(TsCategory)).toContain(ingParsed.category);
    expect(ingParsed.composition).toBeInstanceOf(Composition);
  }
});

test("get_all_spec_entries", () => {
  const entries = get_all_spec_entries() as SpecEntryJson[];
  expect(entries.length).toBeGreaterThan(0);
  expect(entries.length).toBe(allSpecEntries.length);

  // Just check that names match, since the WASM entries may have `null` for empty optional fields
  const entryNames = entries.map((e) => specEntryName(e));
  const expectedNames = allSpecEntries.map((e) => specEntryName(e));
  expect(entryNames.sort()).toEqual(expectedNames.sort());
});

test("get_all_independent_ingredient_specs", () => {
  const independent = get_all_independent_ingredient_specs() as IngredientSpecJson[];
  expect(independent.length).toBeGreaterThan(0);
  expect(independent.length).toBeLessThan(allSpecEntries.length);
  expect(independent.length).toBe(getIndependentIngredientSpecs().length);
  expect(independent.every(isSpecEntryIndependent)).toBe(true);

  // Just check that names match, since the WASM entries may have `null` for empty optional fields
  const independentNames = independent.map((e) => e.name ?? e.alias);
  const expectedNames = getIndependentIngredientSpecs().map((e) => e.name);
  expect(independentNames.sort()).toEqual(expectedNames.sort());
});

test("get_spec_entry_by_name", () => {
  for (const entry of allSpecEntries) {
    const name = specEntryName(entry);
    const spec = get_spec_entry_by_name(name) as IngredientSpecJson | AliasSpecJson;
    if ("name" in entry) {
      expect((spec as IngredientSpecJson).name).toBe(entry.name);
      expect((spec as IngredientSpecJson).category).toBe(entry.category);
    } else {
      expect((spec as AliasSpecJson).alias).toBe(entry.alias);
      expect((spec as AliasSpecJson).for).toBe(entry.for);
    }
  }
});

test("get_spec_entry_by_name, error cases", () => {
  expect(() => {
    get_spec_entry_by_name("Nonexistent Ingredient");
  }).toThrow();
});

test("get_independent_ingredient_spec_by_name", () => {
  for (const spec of getIndependentIngredientSpecs()) {
    const found = get_independent_ingredient_spec_by_name(spec.name) as IngredientSpecJson;
    expect(found).toBeDefined();
    expect(isSpecEntryIndependent(found)).toBe(true);
    expect(found.name).toBe(spec.name);
    expect(found.category).toBe(spec.category);
  }
});

test("get_independent_ingredient_spec_by_name, error cases", () => {
  expect(() => {
    get_independent_ingredient_spec_by_name("Nonexistent Ingredient");
  }).toThrow();
  // Alias entries should also be rejected
  expect(() => {
    get_independent_ingredient_spec_by_name("Whole Milk");
  }).toThrow();
});
