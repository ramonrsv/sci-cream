import { expect, test } from "vitest";

import {
  Bridge,
  CurveKey,
  FpdKey,
  MixProperties,
  getMixProperty,
  new_ingredient_database_seeded_from_embedded_data,
  PropKey,
} from "../../dist/index";

test("MixProperties NaN values", () => {
  {
    const mixProperties = new MixProperties();

    expect(getMixProperty(mixProperties, PropKey.Water)).toBe(100);
    expect(getMixProperty(mixProperties, PropKey.TotalSolids)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.TotalFats)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.EmulsifiersPerFat)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.StabilizersPerWater)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.AbsPAC)).toBe(0);
  }

  {
    const db = new_ingredient_database_seeded_from_embedded_data();
    const mixProperties = new MixProperties();
    mixProperties.composition = db.get_ingredient_by_name("Sucrose").composition;

    expect(getMixProperty(mixProperties, PropKey.Water)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.TotalSolids)).toBe(100);
    expect(getMixProperty(mixProperties, PropKey.TotalFats)).toBe(0);
    expect(getMixProperty(mixProperties, PropKey.EmulsifiersPerFat)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.StabilizersPerWater)).toBe(NaN);
    expect(getMixProperty(mixProperties, PropKey.AbsPAC)).toBe(NaN);
  }
});

test("get_fpd_curve reads a curve's 100 temperatures, the one at index i at x value i", () => {
  const bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
  // Cocoa's hardness factor parts the hardness curve from the frozen water one
  const mix = bridge.calculate_recipe_mix_properties([
    ["Whole Milk", 245],
    ["Whipping Cream", 215],
    ["Cocoa Powder, 22/24% Fat", 28],
    ["Skimmed Milk Powder", 21],
    ["Egg Yolk", 18],
    ["Dextrose", 45],
    ["Fructose", 32],
  ]);

  const frozenWater = mix.get_fpd_curve(CurveKey.FrozenWater);
  const hardness = mix.get_fpd_curve(CurveKey.Hardness);

  for (const curve of [frozenWater, hardness]) {
    expect(curve).toBeInstanceOf(Float64Array);
    expect(curve).toHaveLength(100);
  }
  // The FPD is the frozen water curve at 0%, and the serving temperature the hardness curve at 75%
  expect(frozenWater[0]).toBe(mix.get_fpd(FpdKey.FPD));
  expect(hardness[75]).toBe(mix.get_fpd(FpdKey.ServingTemp));
  expect(hardness).not.toEqual(frozenWater);
});
