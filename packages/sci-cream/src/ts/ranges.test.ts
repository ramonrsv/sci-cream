import { expect, test } from "vitest";

import {
  Bridge,
  MixProperties,
  get_all_spec_entries,
  new_ingredient_database_seeded_from_specs,
} from "../../wasm/index";

import { Flavor, GelatoBase, IceCreamBase, IceCreamTier, PropKey, Severity, Style } from "./enums";
import { LightRecipe } from "./light-recipe";
import { Profile, PropRange, composeRanges, detectProfile } from "./ranges";

const ICE_CREAM: Profile = { style: Style.IceCream, flavors: [] };

test("composeRanges gives ice cream's own ranges for an ice cream profile", () => {
  const testCases: [PropKey, PropRange][] = [
    [PropKey.MSNF, { acceptable: { min: 5, max: 15 }, ideal: { min: 10, max: 12 } }],
    [PropKey.TotalSolids, { acceptable: { min: 28, max: 45 }, ideal: { min: 37, max: 42 } }],
    [PropKey.ServingTemp, { acceptable: { min: -18, max: -10 }, ideal: null }],
  ];

  const { ranges, issues } = composeRanges(ICE_CREAM);
  for (const [key, expected] of testCases) {
    expect(ranges.get(key)).toEqual(expected);
  }
  expect(issues).toEqual([]);
});

test("composeRanges leaves out keys the profile doesn't grade", () => {
  const { ranges } = composeRanges(ICE_CREAM);
  expect(ranges.get(PropKey.CocoaSNF)).toBeUndefined(); // graded with Chocolate only
  expect(ranges.get(PropKey.Water)).toBeUndefined();
  expect(ranges.get(PropKey.FPD)).toBeUndefined();
});

test("composeRanges applies the profile's tier, base, and flavors", () => {
  const premiumChocolate = composeRanges({
    style: Style.IceCream,
    tier: IceCreamTier.Premium,
    flavors: [Flavor.Chocolate],
  }).ranges;
  expect(premiumChocolate.get(PropKey.TotalFats)?.acceptable).toEqual({ min: 12, max: 14 });
  expect(premiumChocolate.get(PropKey.POD)?.acceptable).toEqual({ min: 13, max: 29 });
  expect(premiumChocolate.get(PropKey.CocoaSNF)?.acceptable).toEqual({ min: 2, max: 10 });

  const eggFree = composeRanges({
    style: Style.IceCream,
    base: IceCreamBase.EggFree,
    flavors: [],
  }).ranges;
  expect(eggFree.get(PropKey.EggSolids)?.acceptable).toEqual({ min: 0, max: 0.5 });
});

test("composeRanges treats an undefined tier or base as omitted", () => {
  const undefinedParts: Profile = {
    style: Style.IceCream,
    tier: undefined,
    base: undefined,
    flavors: [],
  };
  expect(composeRanges(undefinedParts)).toEqual(composeRanges(ICE_CREAM));
});

test("composeRanges reports what doesn't reconcile as issues", () => {
  const { ranges, issues } = composeRanges({ style: Style.Sherbet, flavors: [Flavor.Alcohol] });
  expect(issues).toEqual([
    {
      severity: Severity.Warning,
      keys: [PropKey.POD],
      message:
        "The rules of Sherbet, Alcohol push the ideal band of 'POD' outside its acceptable range",
    },
  ]);
  expect(ranges.get(PropKey.POD)?.ideal).toBeNull();
});

test("composeRanges throws on a flavor named twice", () => {
  expect(() =>
    composeRanges({ style: Style.IceCream, flavors: [Flavor.Nut, Flavor.Nut] }),
  ).toThrow();
});

test("detectProfile reads an all-water mix as egg-free and unflavored", () => {
  const water = new MixProperties();
  expect(detectProfile(Style.IceCream, water)).toEqual({
    style: Style.IceCream,
    base: IceCreamBase.EggFree,
    flavors: [],
  });
  expect(detectProfile(Style.Gelato, water)).toEqual({
    style: Style.Gelato,
    base: GelatoBase.White,
    flavors: [],
  });
  expect(detectProfile(Style.Sorbet, water)).toEqual({ style: Style.Sorbet, flavors: [] });
});

test("detectProfile reads a recipe's base, where its style takes one, and flavors", () => {
  const bridge = new Bridge(new_ingredient_database_seeded_from_specs(get_all_spec_entries()));
  const mix = (recipe: LightRecipe) => bridge.calculate_recipe_mix_properties(recipe);

  // About 1.5% egg solids, under the custard line, and 3.4% cocoa solids non-fat
  const chocolate = mix([
    ["Whole Milk", 245],
    ["Whipping Cream", 215],
    ["Cocoa Powder, 22/24% Fat", 28],
    ["Skimmed Milk Powder", 21],
    ["Egg Yolk", 18],
    ["Dextrose", 45],
    ["Fructose", 32],
  ]);
  expect(detectProfile(Style.IceCream, chocolate)).toEqual({
    style: Style.IceCream,
    base: IceCreamBase.Normal,
    flavors: [Flavor.Chocolate],
  });
  expect(detectProfile(Style.Sorbet, chocolate)).toEqual({
    style: Style.Sorbet,
    flavors: [Flavor.Chocolate],
  });

  // About 6% yolk solids, over the custard line
  const custard = mix([
    ["Whole Milk", 500],
    ["Whipping Cream", 250],
    ["Egg Yolk", 120],
    ["Sucrose", 150],
  ]);
  expect(detectProfile(Style.IceCream, custard)).toEqual({
    style: Style.IceCream,
    base: IceCreamBase.Custard,
    flavors: [],
  });
  expect(detectProfile(Style.Gelato, custard)).toEqual({
    style: Style.Gelato,
    base: GelatoBase.Yellow,
    flavors: [],
  });
});
