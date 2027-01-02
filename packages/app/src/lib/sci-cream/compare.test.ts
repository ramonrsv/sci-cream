import { describe, it, expect } from "vitest";

import { PropKey } from "@workspace/sci-cream";

import { BALANCING_DEFAULT_PROPERTIES } from "@/lib/sci-cream/balancing";
import { COMPARE_DEFAULT_PROPERTIES, getCompareAutoKeys } from "@/lib/sci-cream/compare";
import { makeEmptyRecipe } from "@/lib/recipe/recipe";
import { makeMockRecipe } from "@/__tests__/unit/util";
import { RecipeID } from "@/__tests__/assets";

describe("getCompareAutoKeys", () => {
  it("draws on Balancing's default keys, in their order, with Milk Fat after Total Fats", () => {
    const keys = [...COMPARE_DEFAULT_PROPERTIES];
    expect(keys.slice(0, 2)).toEqual([PropKey.TotalFats, PropKey.MilkFat]);
    expect(keys.filter((key) => key !== PropKey.MilkFat)).toEqual([
      ...BALANCING_DEFAULT_PROPERTIES,
    ]);
  });

  it("gives the default keys the recipe has, in their order", () => {
    const keys = getCompareAutoKeys(makeMockRecipe(RecipeID.Main), []);
    expect([...keys]).toEqual([...COMPARE_DEFAULT_PROPERTIES].filter((key) => keys.has(key)));
    expect(keys.has(PropKey.MilkFat)).toBe(true);
    // No nuts in the recipe
    expect(COMPARE_DEFAULT_PROPERTIES.has(PropKey.NutSNF)).toBe(true);
    expect(keys.has(PropKey.NutSNF)).toBe(false);
  });

  it("leaves out keys that are not default, even when active", () => {
    const keys = getCompareAutoKeys(makeMockRecipe(RecipeID.Main), []);
    expect(keys.has(PropKey.Water)).toBe(false);
    expect(keys.has(PropKey.AbsPAC)).toBe(false);
  });

  it("includes a default key that only a reference has", () => {
    const emptyMain = makeEmptyRecipe(0);
    const refs = [makeMockRecipe(RecipeID.RefA)];
    expect(getCompareAutoKeys(emptyMain, []).has(PropKey.MilkFat)).toBe(false);
    expect(getCompareAutoKeys(emptyMain, refs).has(PropKey.MilkFat)).toBe(true);
  });
});
