import { expect, test } from "vitest";

import {
  Bridge,
  CompKey,
  Composition,
  FpdKey,
  get_all_spec_entries,
  new_ingredient_database_seeded_from_specs,
} from "../../wasm/index";

import { LightRecipe } from "./light-recipe";
import { PropKey, compToPropKey, fpdToPropKey } from "./prop-key";
import { Profile, PropRange, composeRanges, detectBase, detectFlavors } from "./ranges";

const ICE_CREAM: Profile = { style: "IceCream", flavors: [] };

test("composeRanges gives ice cream's own ranges for an ice cream profile", () => {
  const testCases: [PropKey, PropRange][] = [
    [compToPropKey(CompKey.MSNF), { acceptable: { min: 5, max: 15 }, ideal: { min: 10, max: 12 } }],
    [
      compToPropKey(CompKey.TotalSolids),
      { acceptable: { min: 28, max: 45 }, ideal: { min: 37, max: 42 } },
    ],
    [fpdToPropKey(FpdKey.ServingTemp), { acceptable: { min: -18, max: -10 }, ideal: null }],
  ];

  const { ranges, issues } = composeRanges(ICE_CREAM);
  for (const [key, expected] of testCases) {
    expect(ranges.get(key)).toEqual(expected);
  }
  expect(issues).toEqual([]);
});

test("composeRanges leaves out keys the profile doesn't grade", () => {
  const { ranges } = composeRanges(ICE_CREAM);
  expect(ranges.get(compToPropKey(CompKey.CocoaSNF))).toBeUndefined(); // graded with Chocolate only
  expect(ranges.get(compToPropKey(CompKey.Water))).toBeUndefined();
  expect(ranges.get(fpdToPropKey(FpdKey.FPD))).toBeUndefined();
});

test("composeRanges applies the profile's tier, base, and flavors", () => {
  const premiumChocolate = composeRanges({
    style: "IceCream",
    tier: "Premium",
    flavors: ["Chocolate"],
  }).ranges;
  expect(premiumChocolate.get(compToPropKey(CompKey.TotalFats))?.acceptable).toEqual({
    min: 12,
    max: 14,
  });
  expect(premiumChocolate.get(compToPropKey(CompKey.POD))?.acceptable).toEqual({
    min: 13,
    max: 29,
  });
  expect(premiumChocolate.get(compToPropKey(CompKey.CocoaSNF))?.acceptable).toEqual({
    min: 2,
    max: 10,
  });

  const eggFree = composeRanges({ style: "IceCream", base: "EggFree", flavors: [] }).ranges;
  expect(eggFree.get(compToPropKey(CompKey.EggSolids))?.acceptable).toEqual({ min: 0, max: 0.5 });
});

test("composeRanges treats an undefined tier or base as omitted", () => {
  const undefinedParts: Profile = {
    style: "IceCream",
    tier: undefined,
    base: undefined,
    flavors: [],
  };
  expect(composeRanges(undefinedParts)).toEqual(composeRanges(ICE_CREAM));
});

test("composeRanges reports what doesn't reconcile as issues", () => {
  const { ranges, issues } = composeRanges({ style: "Sherbet", flavors: ["Alcohol"] });
  expect(issues).toEqual([
    {
      severity: "warning",
      keys: [compToPropKey(CompKey.POD)],
      message:
        "The rules of Sherbet, Alcohol push the ideal band of 'POD' outside its acceptable range",
    },
  ]);
  expect(ranges.get(compToPropKey(CompKey.POD))?.ideal).toBeNull();
});

test("composeRanges throws on a flavor named twice", () => {
  expect(() => composeRanges({ style: "IceCream", flavors: ["Nut", "Nut"] })).toThrow();
});

test("detectBase and detectFlavors read an all-water mix as egg-free and unflavored", () => {
  const water = new Composition();
  expect(detectBase("IceCream", water)).toBe("EggFree");
  expect(detectBase("Gelato", water)).toBe("White");
  expect(detectBase("Sorbet", water)).toBeUndefined();
  expect(detectFlavors(water)).toEqual([]);
});

test("detectBase and detectFlavors read a recipe's base and flavors", () => {
  const bridge = new Bridge(new_ingredient_database_seeded_from_specs(get_all_spec_entries()));
  const composition = (recipe: LightRecipe) => bridge.calculate_recipe_composition(recipe);

  // About 1.5% egg solids, under the custard line, and 3.4% cocoa solids non-fat
  const chocolate = composition([
    ["Whole Milk", 245],
    ["Whipping Cream", 215],
    ["Cocoa Powder, 22/24% Fat", 28],
    ["Skimmed Milk Powder", 21],
    ["Egg Yolk", 18],
    ["Dextrose", 45],
    ["Fructose", 32],
  ]);
  expect(detectBase("IceCream", chocolate)).toBe("Normal");
  expect(detectFlavors(chocolate)).toEqual(["Chocolate"]);

  // About 6% yolk solids, over the custard line
  const custard = composition([
    ["Whole Milk", 500],
    ["Whipping Cream", 250],
    ["Egg Yolk", 120],
    ["Sucrose", 150],
  ]);
  expect(detectBase("IceCream", custard)).toBe("Custard");
  expect(detectBase("Gelato", custard)).toBe("Yellow");
  expect(detectFlavors(custard)).toEqual([]);
});
