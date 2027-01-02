import { describe, it, expect } from "vitest";

import { CompKey, PropKey } from "@workspace/sci-cream";

import {
  groupEnabledCompKeys,
  getDefaultAutoKeys,
  DEFAULT_SELECTED_PROPERTIES,
  UNCONDITIONAL_AUTO_PROPERTIES,
} from "./sci-cream";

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
// getDefaultAutoKeys
// ---------------------------------------------------------------------------

describe("getDefaultAutoKeys", () => {
  const TOTAL_FATS = PropKey.TotalFats; // default key, active in every test recipe
  const NUT_SNF = PropKey.NutSNF; // default key, inactive (no nuts in the recipes)
  const STAB_PER_WATER = PropKey.StabilizersPerWater; // default ratio key
  const EMULS_PER_FAT = PropKey.EmulsifiersPerFat; // default ratio key
  const WATER = PropKey.Water; // active, but not a default key
  const ABS_PAC = PropKey.AbsPAC; // not a default key (default has AbsNetPAC)

  it("fixtures encode the default-set membership the cases below rely on", () => {
    expect(DEFAULT_SELECTED_PROPERTIES.has(TOTAL_FATS)).toBe(true);
    expect(DEFAULT_SELECTED_PROPERTIES.has(NUT_SNF)).toBe(true);
    expect(DEFAULT_SELECTED_PROPERTIES.has(STAB_PER_WATER)).toBe(true);
    expect(DEFAULT_SELECTED_PROPERTIES.has(EMULS_PER_FAT)).toBe(true);
    expect(DEFAULT_SELECTED_PROPERTIES.has(WATER)).toBe(false);
    expect(DEFAULT_SELECTED_PROPERTIES.has(ABS_PAC)).toBe(false);
  });

  it("excludes keys outside DEFAULT_SELECTED_PROPERTIES even when active", () => {
    const keys = getDefaultAutoKeys(makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(WATER)).toBe(false);
    expect(keys.has(ABS_PAC)).toBe(false);
  });

  it("includes a default comp key active in a main-recipe ingredient", () => {
    const keys = getDefaultAutoKeys(makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(TOTAL_FATS)).toBe(true);
  });

  it("includes a default ratio key when both of its part keys are active", () => {
    const keys = getDefaultAutoKeys(makeMockRecipe(RecipeID.Main), []);
    // Stab./Water's parts come from different ingredients in the main recipe, both active
    expect(keys.has(STAB_PER_WATER)).toBe(true);
    // "Egg Yolk" has both emulsifiers and fat
    expect(keys.has(EMULS_PER_FAT)).toBe(true);
  });

  it("excludes a default ratio key when one of its part keys is inactive", () => {
    // Drop the only stabilizer source: water stays active, but the stabilizer num goes to zero
    const noStabilizer = makeMockRecipe(RecipeID.Main);
    noStabilizer.ingredientRows = noStabilizer.ingredientRows.filter(
      (row) => row.name !== "Stabilizer Blend",
    );
    const keys = getDefaultAutoKeys(noStabilizer, []);
    expect(keys.has(STAB_PER_WATER)).toBe(false);

    // Drop the only emulsifier source: fat stays active, but the emulsifier num goes to zero
    const noEmulsifier = makeMockRecipe(RecipeID.Main);
    noEmulsifier.ingredientRows = noEmulsifier.ingredientRows.filter(
      (row) => row.name !== "Egg Yolk",
    );
    const keys2 = getDefaultAutoKeys(noEmulsifier, []);
    expect(keys2.has(EMULS_PER_FAT)).toBe(false);
  });

  it("excludes a default ratio key if both its part keys are inactive", () => {
    const emptyMain = makeEmptyRecipe(0);
    const keys = getDefaultAutoKeys(emptyMain, []);
    expect(keys.has(STAB_PER_WATER)).toBe(false);
    expect(keys.has(EMULS_PER_FAT)).toBe(false);
  });

  it("treats empty reference slots as inactive (zero/NaN ref values are not active)", () => {
    const keys = getDefaultAutoKeys(makeEmptyRecipe(0), [makeEmptyRecipe(1), makeEmptyRecipe(2)]);
    expect(keys.has(STAB_PER_WATER)).toBe(false);
    expect(keys.has(EMULS_PER_FAT)).toBe(false);
    expect(keys.has(TOTAL_FATS)).toBe(false);
  });

  it("excludes a default key that is inactive across the main recipe and refs", () => {
    const keys = getDefaultAutoKeys(makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(NUT_SNF)).toBe(false);
  });

  it("includes a default key active only in a reference recipe", () => {
    const emptyMain = makeEmptyRecipe(0);
    expect(getDefaultAutoKeys(emptyMain, []).has(TOTAL_FATS)).toBe(false);
    expect(getDefaultAutoKeys(emptyMain, [makeMockRecipe(RecipeID.RefA)]).has(TOTAL_FATS)).toBe(
      true,
    );
  });

  it("includes UNCONDITIONAL_AUTO_PROPERTIES keys for an empty main and no refs", () => {
    const keys = getDefaultAutoKeys(makeEmptyRecipe(0), []);
    for (const key of UNCONDITIONAL_AUTO_PROPERTIES) {
      expect(keys.has(key)).toBe(true);
    }
  });
});
