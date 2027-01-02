import { describe, expect, test } from "vitest";

import {
  CompKey,
  allSpecEntries,
  getSpecEntryByName,
  into_ingredient_from_spec,
  isSpecEntryAlias,
  type IngredientSpecJson,
} from "@workspace/sci-cream";
import { specTypes } from "@workspace/sci-cream/spec-fields";

import { specKindOf } from "@/lib/sci-cream/spec-docs";
import { filledInFields } from "@/lib/sci-cream/spec-filled-in";

type JsonObject = Record<string, unknown>;

/** A spec's type, its JSON, and what was filled in */
function fill(entry: IngredientSpecJson) {
  const kind = specKindOf(entry)!;
  const spec = (entry as unknown as JsonObject)[kind] as JsonObject;
  return { kind, spec, filled: filledInFields(kind, spec, into_ingredient_from_spec(entry)) };
}

/** What was filled in for the built-in ingredient `name` */
const filledFor = (name: string) => fill(getSpecEntryByName(name) as IngredientSpecJson).filled;

/** What was filled in for a spec of the type `kind`, whatever its shape */
const filledForSpec = (kind: string, spec: JsonObject) =>
  fill({ name: "Mine", category: "Dairy", [kind]: spec } as unknown as IngredientSpecJson).filled;

/** Every built-in spec but the blends, which leave out nothing, and need a database to resolve */
const ALL_SPECS = allSpecEntries.filter(
  (entry): entry is IngredientSpecJson =>
    !isSpecEntryAlias(entry) && specKindOf(entry) !== "CompositeSpec",
);

describe("filledInFields", () => {
  test("fills in the fields left out, rounded as the composition is", () => {
    expect(filledFor("3.25% Milk")).toEqual({ msnf: 8.71, protein: 3.27 });
    expect(filledFor("70% Dark Chocolate")).toEqual({ total_fat: 39.9 });
    expect(filledFor("Cocoa Powder, 22% Fat")).toEqual({ cocoa_solids: 97, water: 3 });
  });

  test("leaves out a field given, in either of its ways, and one that is zero", () => {
    expect(filledForSpec("DairySimpleSpec", { fat: 3.25, msnf: 9 })).toEqual({ protein: 3.38 });
    expect(filledForSpec("DairySimpleSpec", { fat: 0, msnf: 0, protein: null })).toEqual({});
    const chocolate = { cocoa_solids: 70, sugars: 30 };
    expect(
      filledForSpec("ChocolateSpec", { ...chocolate, split_fats: { cocoa_butter: 40 } }),
    ).toEqual({});
    expect(filledFor("40% ABV Spirit")).toEqual({});
  });

  test("gives a label's per serving, of grams or ml", () => {
    const label = { total_fat: { grams: 8 }, sugars: 12, protein: 8 };
    const expected = { saturated_fat: 5.2, trans_fat: 0.28, carbohydrates: 12 };
    for (const serving_size of [{ grams: 250 }, { ml: 250 }]) {
      expect(filledForSpec("DairyLabelSpec", { ...label, serving_size })).toEqual({
        ...expected,
        energy: 152,
      });
    }
  });

  test("gives a sweetener's strengths as its spec would, of the whole", () => {
    expect(filledFor("Dextrose")).toEqual({
      pod: { OfWhole: 73.6 },
      pac: { OfWhole: { grams: 174.8 } },
    });
  });

  test("every field worked out is filled in, but for a strength and a yes or no", () => {
    for (const [kind, { fields }] of Object.entries(specTypes)) {
      if (!kind.endsWith("Spec")) continue;
      for (const [name, { defaultText }] of Object.entries(fields ?? {})) {
        if (defaultText === undefined) continue;
        if (["strength", "split_fats", "dutch_processed"].includes(name)) continue;
        // Filled in from a stand-in whose every value is 1
        const ones = { get_comp: () => 1 } as unknown as Parameters<typeof filledInFields>[2];
        const spec = { serving_size: { grams: 100 } };
        expect(filledInFields(kind, spec, ones), `${kind}.${name}`).toHaveProperty(name);
      }
    }
  });

  test("giving every built-in spec what was filled in makes the same ingredient", () => {
    const keys = Object.values(CompKey).filter((key) => typeof key === "number");
    let count = 0;
    for (const entry of ALL_SPECS) {
      const { kind, spec, filled } = fill(entry);
      if (Object.keys(filled).length === 0) continue;
      count++;
      // A chocolate label can give its solids, but not as what the label was estimated to hold
      if (kind === "ChocolateLabelSpec") continue;

      const before = into_ingredient_from_spec(entry);
      const after = into_ingredient_from_spec({ ...entry, [kind]: { ...spec, ...filled } });
      for (const key of keys) {
        const [a, b] = [before.get_comp(key), after.get_comp(key)];
        // Within what rounding the filled-in values can move, as some are of a serving
        expect(Math.abs(a - b), `${entry.name} ${CompKey[key]}`).toBeLessThan(
          0.2 + Math.abs(a) * 0.01,
        );
      }
    }
    expect(count).toBeGreaterThan(100);
  });
});
