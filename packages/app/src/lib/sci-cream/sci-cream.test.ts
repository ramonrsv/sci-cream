import { describe, it, expect } from "vitest";

import { CompKey, PropKey } from "@workspace/sci-cream";

import { groupEnabledCompKeys, filterActiveKeys, UNCONDITIONAL_AUTO_PROPERTIES } from "./sci-cream";

import { makeMockRecipe } from "@/__tests__/unit/util";
import { RecipeID } from "@/__tests__/assets";
import { makeEmptyRecipe } from "@/lib/recipe/recipe";

// ---------------------------------------------------------------------------
// groupEnabledCompKeys
// ---------------------------------------------------------------------------

describe("groupEnabledCompKeys", () => {
  it("returns CompKeys and preserves the input key set (no duplicates)", () => {
    const input = [CompKey.MilkFat, CompKey.TotalFats, CompKey.MSNF];
    const ordered = groupEnabledCompKeys(input);

    // Every result key is one of the inputs, and the set is preserved exactly.
    for (const { key } of ordered) expect(input).toContain(key);
    expect(new Set(ordered.map((row) => row.key))).toEqual(new Set(input));
    expect(ordered).toHaveLength(input.length);
  });

  it("orders a roll-up before its enabled parts and marks it as a roll-up", () => {
    const ordered = groupEnabledCompKeys([CompKey.MilkFat, CompKey.MilkSolids]);

    const rollupIdx = ordered.findIndex((row) => row.key === CompKey.MilkSolids);
    const partIdx = ordered.findIndex((row) => row.key === CompKey.MilkFat);

    expect(rollupIdx).toBeGreaterThanOrEqual(0);
    expect(partIdx).toBeGreaterThan(rollupIdx);
    expect(ordered[rollupIdx].isRollup).toBe(true);
    expect(ordered[partIdx].isRollup).toBe(false);
    expect(ordered[partIdx].depth).toBe(ordered[rollupIdx].depth + 1);
  });
});

// ---------------------------------------------------------------------------
// filterActiveKeys
// ---------------------------------------------------------------------------

describe("filterActiveKeys", () => {
  const TOTAL_FATS = PropKey.TotalFats; // active in every test recipe
  const NUT_SNF = PropKey.NutSNF; // inactive (no nuts in the recipes)
  const STAB_PER_WATER = PropKey.StabilizersPerWater; // ratio key
  const EMULS_PER_FAT = PropKey.EmulsifiersPerFat; // ratio key
  const WATER = PropKey.Water; // active, but not one of KEYS

  /** The keys to filter, not in the property order */
  const KEYS = [
    STAB_PER_WATER,
    TOTAL_FATS,
    NUT_SNF,
    EMULS_PER_FAT,
    ...UNCONDITIONAL_AUTO_PROPERTIES,
  ];

  it("returns only keys it was given, in their order", () => {
    const keys = filterActiveKeys(KEYS, makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(WATER)).toBe(false);
    expect([...keys]).toEqual(KEYS.filter((key) => key !== NUT_SNF));
  });

  it("includes a comp key active in a main-recipe ingredient", () => {
    const keys = filterActiveKeys(KEYS, makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(TOTAL_FATS)).toBe(true);
  });

  it("includes a ratio key when both of its part keys are active", () => {
    const keys = filterActiveKeys(KEYS, makeMockRecipe(RecipeID.Main), []);
    // Stab./Water's parts come from different ingredients in the main recipe, both active
    expect(keys.has(STAB_PER_WATER)).toBe(true);
    // "Egg Yolk" has both emulsifiers and fat
    expect(keys.has(EMULS_PER_FAT)).toBe(true);
  });

  it("excludes a ratio key when one of its part keys is inactive", () => {
    // Drop the only stabilizer source: water stays active, but the stabilizer num goes to zero
    const noStabilizer = makeMockRecipe(RecipeID.Main);
    noStabilizer.ingredientRows = noStabilizer.ingredientRows.filter(
      (row) => row.name !== "Stabilizer Blend",
    );
    const keys = filterActiveKeys(KEYS, noStabilizer, []);
    expect(keys.has(STAB_PER_WATER)).toBe(false);

    // Drop the only emulsifier source: fat stays active, but the emulsifier num goes to zero
    const noEmulsifier = makeMockRecipe(RecipeID.Main);
    noEmulsifier.ingredientRows = noEmulsifier.ingredientRows.filter(
      (row) => row.name !== "Egg Yolk",
    );
    const keys2 = filterActiveKeys(KEYS, noEmulsifier, []);
    expect(keys2.has(EMULS_PER_FAT)).toBe(false);
  });

  it("excludes a ratio key if both its part keys are inactive", () => {
    const emptyMain = makeEmptyRecipe(0);
    const keys = filterActiveKeys(KEYS, emptyMain, []);
    expect(keys.has(STAB_PER_WATER)).toBe(false);
    expect(keys.has(EMULS_PER_FAT)).toBe(false);
  });

  it("treats empty reference slots as inactive (zero/NaN ref values are not active)", () => {
    const refs = [makeEmptyRecipe(1), makeEmptyRecipe(2)];
    const keys = filterActiveKeys(KEYS, makeEmptyRecipe(0), refs);
    expect(keys.has(STAB_PER_WATER)).toBe(false);
    expect(keys.has(EMULS_PER_FAT)).toBe(false);
    expect(keys.has(TOTAL_FATS)).toBe(false);
  });

  it("excludes a key that is inactive across the main recipe and refs", () => {
    const keys = filterActiveKeys(KEYS, makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(NUT_SNF)).toBe(false);
  });

  it("includes a key active only in a reference recipe", () => {
    const emptyMain = makeEmptyRecipe(0);
    expect(filterActiveKeys(KEYS, emptyMain, []).has(TOTAL_FATS)).toBe(false);
    const refs = [makeMockRecipe(RecipeID.RefA)];
    expect(filterActiveKeys(KEYS, emptyMain, refs).has(TOTAL_FATS)).toBe(true);
  });

  it("includes UNCONDITIONAL_AUTO_PROPERTIES keys for an empty main and no refs", () => {
    const keys = filterActiveKeys(KEYS, makeEmptyRecipe(0), []);
    for (const key of UNCONDITIONAL_AUTO_PROPERTIES) {
      expect(keys.has(key)).toBe(true);
    }
  });
});
