import "@testing-library/jest-dom/vitest";

import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import {
  type Bridge,
  Category,
  type IngredientSpecJson,
  type SpecEntryJson,
  allSpecEntries,
  isSpecEntryAlias,
  specEntryName,
} from "@workspace/sci-cream";

import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

import { IngredientSpec } from "./ingredient-spec";

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

/** The built-in entry named `name` */
function builtIn(name: string): SpecEntryJson {
  const entry = allSpecEntries.find((e) => specEntryName(e) === name);
  if (entry === undefined) throw new Error(`No built-in ingredient "${name}"`);
  return entry;
}

/** An entry of the user's own, of a spec type `kind`, whatever its shape */
function saved(kind: string, spec: unknown): SpecEntryJson {
  return { name: "Mine", category: "Dairy", [kind]: spec } as unknown as SpecEntryJson;
}

/** The list's rows and group names in order, each as its text, e.g. "Fat 3.25 %" */
function rows(entry: SpecEntryJson): string[] {
  render(<IngredientSpec entry={entry} />);
  return [...screen.getByTestId("spec-list").querySelectorAll("dt")].map((name) => {
    const value = name.nextElementSibling;
    const text = value?.querySelector("dl") ? "" : (value?.textContent ?? "");
    return `${name.textContent} ${text}`.trim();
  });
}

/**
 * How many values `value` holds at any depth, an empty object in it counting as one, and so does a
 * blend's name of an ingredient with its weight
 */
function countValues(value: unknown): number {
  if (typeof value !== "object" || value === null) return 1;
  if (Array.isArray(value) && typeof value[0] === "string") return 1;
  return Object.values(value).reduce<number>((sum, inner) => sum + (countValues(inner) || 1), 0);
}

/** The spec that `entry` shows, its own or its target's, with its type */
function shownSpec(entry: SpecEntryJson): { kind: string; spec: unknown } {
  const shown = isSpecEntryAlias(entry) ? builtIn(entry.for) : entry;
  const kind = specKindOf(shown)!;
  return { kind, spec: (shown as unknown as Record<string, unknown>)[kind] };
}

/** Each section's name and what its numbers are of, e.g. "Its dry solids % of dry weight" */
function sections(): string[] {
  return screen
    .getAllByRole("heading", { level: 3 })
    .map((title) => [title.textContent, title.nextElementSibling?.textContent].join(" ").trim());
}

describe("IngredientSpec", () => {
  it("lists a spec's fields by name, with their units and what they are of", () => {
    expect(rows(saved("DairySimpleSpec", { fat: 3.25, solids_source: "MicellarCasein" }))).toEqual([
      "Fat 3.25 %",
      "Solids source Micellar casein",
    ]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("% of total weight");
  });

  it("lists a label's fields, per its serving, with its parts a step in", () => {
    const label = { serving_size: { ml: 250 }, energy: 160, total_fat: { grams: 8 } };
    const more = { saturated_fat: 5, sugars: 13, protein: 9, lactose_free: true };
    expect(rows(saved("DairyLabelSpec", { ...label, ...more }))).toEqual([
      "Serving size 250 ml",
      "Energy 160 kcal",
      "Total fat 8 g",
      "Saturated fat 5 g",
      "Sugars 13 g",
      "Protein 9 g",
      "Lactose-free Yes",
    ]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("per serving of 250 ml");

    const row = (name: string) => screen.getByText(name).parentElement;
    expect(row("Saturated fat")).toHaveClass("pl-7");
    // With no carbohydrates given, the sugars are part of no row
    expect(row("Sugars")).toHaveClass("pl-3");
  });

  it("says what a number is of where it isn't what the header says", () => {
    expect(rows(builtIn("Lindt Classic Milk Chocolate"))).toEqual([
      "Kind Milk chocolate",
      "Serving size 100 g",
      "Total fat 32 g",
      "Carbohydrates",
      "Sugars 55 g",
      "Available carbohydrate 56 g",
      "Protein 7 g",
      "Cocoa solids minimum, of total weight 30 %",
      "Milk solids minimum, of total weight 20 %",
    ]);
  });

  it("lists fields of a group under its name", () => {
    expect(rows(builtIn("30% Milk Chocolate"))).toEqual([
      "Cocoa solids 30 %",
      "Milk solids 21 %",
      "Sugars 47 %",
      "Other solids 2 %",
      "Fats",
      "Cocoa butter 25 %",
      "Milk fat 5 %",
    ]);
  });

  it("splits a sweetener given by dry weight into the whole, its solids, and its strengths", () => {
    expect(rows(builtIn("High Fructose Corn Syrup 42"))).toEqual([
      "Solids 77 %",
      "Glucose 52 %",
      "Fructose 42 %",
      "Maltose 4 %",
      "Other carbohydrates 2 %",
      "Sweetening power (POD) 95",
      "Anti-freezing power (PAC) as molar mass 190 g/mol",
    ]);
    expect(sections()).toEqual([
      "The whole ingredient % of total weight",
      "Its dry solids % of dry weight",
      "Sweetness and freezing of the dry solids",
    ]);
    expect(screen.queryByTestId("panel-caption")).not.toBeInTheDocument();
  });

  it("lists a sweetener given by total weight in one run, water last", () => {
    expect(rows(builtIn("Honey"))).toEqual([
      "Glucose 36 %",
      "Fructose 41 %",
      "Galactose 1.5 %",
      "Sucrose 2 %",
      "Maltose 1.5 %",
      "Other solids 1 %",
      "Water 17 %",
    ]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("% of total weight");
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });

  it("says what each of a sweetener's strengths is of where they differ", () => {
    expect(rows(builtIn("Stevia In The Raw (Bakers Bag)")).slice(-2)).toEqual([
      "Sweetening power (POD) 775",
      "Anti-freezing power (PAC) of the dry solids, as molar mass 1800 g/mol",
    ]);
    expect(sections()).toEqual(["Sweetness and freezing of the whole"]);
    cleanup();
    expect(rows(builtIn("Splenda (Sucralose)"))).toContain("Anti-freezing power (PAC) 112.6 g");
  });

  it("lists salt by its name alone", () => {
    expect(rows(builtIn("Salt"))).toEqual(["Micro component Salt"]);
  });

  it("lists a blend's ingredients by their parts, each with its share and a link to its page", () => {
    expect(rows(builtIn("Underbelly General Purpose Stabilizer Blend"))).toEqual([
      "Locust Bean Gum 4 parts",
      "Guar Gum 2 parts",
      "Lambda Carrageenan 1 part",
    ]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("in parts, 7 in all");
    for (const share of ["57.1%", "28.6%", "14.3%"]) {
      expect(screen.getByText(share)).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Guar Gum" })).toHaveAttribute(
      "href",
      "/ingredients/guar-gum",
    );
  });

  it("lists a blend's ingredients by percentage, with one's own spec under it", () => {
    expect(rows(builtIn("Joyful Nut Pistachio Butter"))).toEqual([
      "Nut its own spec, % of total weight 99.99 %",
      "Water 3 %",
      "Protein 24.4 %",
      "Fat 55.3 %",
      "Saturated fat 6 %",
      "Carbohydrate 16.7 %",
      "Fiber 10 %",
      "Sugars 5 %",
      "Salt 0.01 %",
    ]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("% of total weight");
  });

  it("links an ingredient of a blend only to the one it's made of", () => {
    const parts = [
      ["Sucrose", 60],
      ["Fructose", 30],
      ["Honeycomb", 10],
    ];
    const own = saved("SweetenerSpec", {}) as IngredientSpecJson;
    const userSpecs = [
      { ...own, name: "Fructose" },
      { ...own, name: "Honeycomb", category: Category.Sweetener },
    ];
    const entry = saved("CompositeSpec", { ByPercentage: parts });
    render(<IngredientSpec entry={entry} userSpecs={userSpecs} />);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Sucrose"]);

    const lines = [...screen.getByTestId("spec-list").querySelectorAll<HTMLElement>(".share-line")];
    expect(lines.map(({ dataset }) => dataset.share)).toEqual(["0.6", "0.3", "0.1"]);
    // Each in the color of its category: the user's own fructose is in place of the built-in one
    const colors = [Category.Sweetener, Category.Dairy, Category.Sweetener].map((category) =>
      getCssColor(ingredientColor(category)),
    );
    expect(lines.map(({ style }) => style.backgroundColor)).toEqual(colors);
  });

  it("lists an alias as the ingredient it names, with a link to it", () => {
    expect(rows(builtIn("Whole Milk"))).toEqual(["Fat 3.25 %"]);
    expect(screen.getByTestId("panel-caption")).toHaveTextContent("% of total weight");
    expect(screen.getByText(/Another name for/)).toHaveTextContent(
      "Another name for 3.25% Milk, whose spec is:",
    );
    expect(screen.getByRole("link", { name: "3.25% Milk" })).toHaveAttribute(
      "href",
      "/ingredients/3-25-milk",
    );

    fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
    expect(screen.getByRole("tree")).toHaveTextContent('"alias"');
  });

  it("shows only the JSON of a spec that it can't read", () => {
    const odd = [
      { alias: "Mine", for: "Nothing" } as SpecEntryJson,
      saved("NewSpec", { fat: 1 }),
      saved("CompositeSpec", { ByParts: [["Sucrose"]] }),
      saved("CompositeSpec", { ByParts: [[{ NewSpec: { fat: 1 } }, 1]] }),
      saved("CompositeSpec", {}),
    ];
    for (const entry of odd) {
      render(<IngredientSpec entry={entry} />);
      expect(screen.queryByTestId("spec-list")).not.toBeInTheDocument();
      expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
      expect(screen.getByRole("tree")).toBeInTheDocument();
      cleanup();
    }
  });

  it("says so when a spec, or a group in it, gives no field", () => {
    expect(rows(builtIn("USDA Anhydrous Butter Oil"))).toContain("Sugars None");
    cleanup();
    expect(rows(builtIn("Water"))).toEqual([]);
    expect(screen.getByTestId("spec-list")).toHaveTextContent("No fields given");
  });

  it("shows a field it doesn't know as the JSON has it, last, and leaves out a null", () => {
    expect(rows(saved("DairySimpleSpec", { new_field: [1, 2], msnf: null, fat: 1 }))).toEqual([
      "Fat 1 %",
      "new_field [1,2]",
    ]);
  });

  it("lists every built-in spec, with a row for each of its values", () => {
    for (const entry of allSpecEntries) {
      const { spec } = shownSpec(entry);
      render(<IngredientSpec entry={entry} />);
      const list = screen.getByTestId("spec-list");
      // Each is named by its label: a name of the JSON's would have an underscore
      expect(list.querySelectorAll("dl > div:not(:has(dl))"), specEntryName(entry)).toHaveLength(
        countValues(spec),
      );
      expect(list.textContent, specEntryName(entry)).not.toMatch(/_|\{|undefined/);
      cleanup();
    }
    // Rendering every built-in entry can take longer than the default 5 s on a busy machine
  }, 20_000);

  describe("with the ingredient made from it", () => {
    let bridge: Bridge;

    beforeAll(async () => {
      const { Bridge, new_ingredient_database_seeded_from_embedded_data } =
        await import("@workspace/sci-cream");
      bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
    });

    /** The rows of what was filled in for the built-in `name`, each as its text */
    function filledIn(name: string): string[] {
      const ingredient = bridge.get_ingredient_by_name(name);
      render(<IngredientSpec entry={builtIn(name)} ingredient={ingredient} />);
      const filled = screen.queryByTestId("spec-filled-in");
      return [...(filled?.querySelectorAll("dl > div") ?? [])].map((row) => row.textContent.trim());
    }

    it("lists the values that the app filled in under those the spec gives", () => {
      expect(filledIn("3.25% Milk")).toEqual(["Milk solids non-fat8.71 %", "Protein3.27 %"]);
      expect(sections()).toEqual(["Filled in worked out by the app"]);
    });

    it("lists an alias's as its target's", () => {
      expect(filledIn("Whole Milk")).toEqual(["Milk solids non-fat8.71 %", "Protein3.27 %"]);
    });

    it("gives a label's per its serving, and says of what where the header doesn't", () => {
      expect(filledIn("Sealtest 3.25% Milk")).toEqual(["Carbohydrates13 g"]);
      cleanup();
      expect(filledIn("Lindt Classic White Chocolate")).toEqual([
        expect.stringMatching(/^Cocoa solids of total weight[\d.]+ %$/),
        expect.stringMatching(/^Milk solids of total weight[\d.]+ %$/),
      ]);
    });

    it("says what a sweetener's are of", () => {
      expect(filledIn("Dextrose")).toEqual([
        "Sweetening power (POD) of the whole73.6",
        "Anti-freezing power (PAC) of the whole174.8 g",
      ]);
    });

    it("adds nothing where the spec leaves out nothing that matters", () => {
      expect(filledIn("40% ABV Spirit")).toEqual([]);
      expect(screen.queryByText("Filled in")).not.toBeInTheDocument();
    });
  });

  it("shows the JSON in place of the list, and remembers the choice", () => {
    const entry = builtIn("30% Milk Chocolate");
    render(<IngredientSpec entry={entry} />);
    const toggle = screen.getByRole("radiogroup", { name: "Show spec as" });
    expect(within(toggle).getByRole("radio", { name: "List" })).toBeChecked();
    expect(screen.queryByRole("tree")).not.toBeInTheDocument();

    fireEvent.click(within(toggle).getByRole("radio", { name: "JSON" }));
    expect(screen.queryByTestId("spec-list")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-caption")).not.toBeInTheDocument();
    expect(screen.getByRole("tree")).toHaveTextContent('"split_fats"');

    cleanup();
    render(<IngredientSpec entry={entry} />);
    expect(screen.getByRole("tree")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "List" }));
    expect(screen.getByTestId("spec-list")).toBeInTheDocument();
  });

  it("opens as the list if the remembered choice isn't one of the two", () => {
    localStorage.setItem(STORAGE_KEYS.ingredientSpecShownAs, JSON.stringify("table"));
    render(<IngredientSpec entry={builtIn("30% Milk Chocolate")} />);
    expect(screen.getByTestId("spec-list")).toBeInTheDocument();
  });
});
