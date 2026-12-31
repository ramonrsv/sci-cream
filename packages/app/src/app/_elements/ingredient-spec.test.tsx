import "@testing-library/jest-dom/vitest";

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { type SpecEntryJson, allSpecEntries, specEntryName } from "@workspace/sci-cream";

import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { STORAGE_KEYS } from "@/lib/storage-keys";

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

/** Spec types that have no list yet, and show only their JSON */
const JSON_ONLY_KINDS = ["SweetenerSpec", "CompositeSpec", "MicroSpec", "AliasSpec"];

/** How many values `value` holds at any depth, an empty object in it counting as one */
function countValues(value: unknown): number {
  if (typeof value !== "object" || value === null) return 1;
  return Object.values(value).reduce<number>((sum, inner) => sum + (countValues(inner) || 1), 0);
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

  it("lists every built-in spec but those of a type with only its JSON", () => {
    for (const entry of allSpecEntries) {
      const kind = specKindOf(entry)!;
      render(<IngredientSpec entry={entry} />);
      const list = screen.queryByTestId("spec-list");
      if (JSON_ONLY_KINDS.includes(kind)) {
        expect(list, specEntryName(entry)).toBeNull();
        expect(screen.queryByRole("radiogroup")).toBeNull();
        expect(screen.getByRole("tree")).toBeInTheDocument();
      } else {
        // A row per value, named by its label: a name of the JSON's would have an underscore
        const values = countValues((entry as unknown as Record<string, unknown>)[kind]);
        expect(list!.querySelectorAll("dd:not(:has(dl))"), specEntryName(entry)).toHaveLength(
          values,
        );
        expect(list!.textContent, specEntryName(entry)).not.toMatch(/_|\{|undefined/);
      }
      cleanup();
    }
  });

  it("shows the JSON in place of the list, and remembers the choice", () => {
    const entry = builtIn("30% Milk Chocolate");
    render(<IngredientSpec entry={entry} />);
    const toggle = screen.getByRole("radiogroup", { name: "Show spec as" });
    expect(within(toggle).getByRole("radio", { name: "Spec" })).toBeChecked();
    expect(screen.queryByRole("tree")).not.toBeInTheDocument();

    fireEvent.click(within(toggle).getByRole("radio", { name: "JSON" }));
    expect(screen.queryByTestId("spec-list")).not.toBeInTheDocument();
    expect(screen.queryByTestId("panel-caption")).not.toBeInTheDocument();
    expect(screen.getByRole("tree")).toHaveTextContent('"split_fats"');

    cleanup();
    render(<IngredientSpec entry={entry} />);
    expect(screen.getByRole("tree")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Spec" }));
    expect(screen.getByTestId("spec-list")).toBeInTheDocument();
  });

  it("opens as the list if the remembered choice isn't one of the two", () => {
    localStorage.setItem(STORAGE_KEYS.ingredientSpecShownAs, JSON.stringify("table"));
    render(<IngredientSpec entry={builtIn("30% Milk Chocolate")} />);
    expect(screen.getByTestId("spec-list")).toBeInTheDocument();
  });
});
