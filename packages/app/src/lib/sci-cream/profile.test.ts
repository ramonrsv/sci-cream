import { describe, it, expect } from "vitest";

import {
  Composition,
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  PropKey,
  Style,
  type LightRecipe,
  type Profile,
} from "@workspace/sci-cream";

import {
  DEFAULT_PROFILE_SETTING,
  detectProfile,
  getComposedRanges,
  isValidProfileSetting,
  makeProfileSetting,
  resolveProfile,
  toggleFlavor,
  type ProfileSetting,
} from "./profile";

import { WASM_BRIDGE } from "@/__tests__/util";

const composition = (recipe: LightRecipe) => WASM_BRIDGE.calculate_recipe_composition(recipe);

// About 6% yolk solids, over the custard line, and no flavor
const CUSTARD = composition([
  ["Whole Milk", 500],
  ["Whipping Cream", 250],
  ["Egg Yolk", 120],
  ["Sucrose", 150],
]);

// About 1.5% egg solids, under the custard line, and 3.4% cocoa solids non-fat
const CHOCOLATE = composition([
  ["Whole Milk", 245],
  ["Whipping Cream", 215],
  ["Cocoa Powder, 22/24% Fat", 28],
  ["Skimmed Milk Powder", 21],
  ["Egg Yolk", 18],
  ["Dextrose", 45],
  ["Fructose", 32],
]);

const ICE_CREAM_NORMAL: Profile = { style: Style.IceCream, base: IceCreamBase.Normal, flavors: [] };

// ---------------------------------------------------------------------------
// resolveProfile
// ---------------------------------------------------------------------------

describe("resolveProfile", () => {
  it("reads the default setting's base and flavors from the composition", () => {
    expect(resolveProfile(DEFAULT_PROFILE_SETTING, CUSTARD)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Custard,
      flavors: [],
    });
    expect(resolveProfile(DEFAULT_PROFILE_SETTING, CHOCOLATE)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Normal,
      flavors: [Flavor.Chocolate],
    });
  });

  it("reads an empty mix as egg-free and unflavored", () => {
    expect(resolveProfile(DEFAULT_PROFILE_SETTING, new Composition())).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.EggFree,
      flavors: [],
    });
  });

  it("keeps a chosen tier, base, and flavors over what the composition reads as", () => {
    const setting: ProfileSetting = {
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.EggFree,
      flavors: [Flavor.Nut],
    };
    expect(resolveProfile(setting, CHOCOLATE)).toEqual({
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.EggFree,
      flavors: [Flavor.Nut],
    });
  });

  it("reads a gelato's base as gelato's own", () => {
    const setting: ProfileSetting = { style: Style.Gelato, base: "auto", flavors: [] };
    expect(resolveProfile(setting, CUSTARD)).toEqual({
      style: Style.Gelato,
      base: GelatoBase.Yellow,
      flavors: [],
    });
  });

  it("gives no base to a style that takes none, and reads its flavors", () => {
    const frozenYogurt: ProfileSetting = {
      style: Style.FrozenYogurt,
      tier: FrozenYogurtTier.NonFat,
      flavors: "auto",
    };
    expect(resolveProfile(frozenYogurt, CHOCOLATE)).toEqual({
      style: Style.FrozenYogurt,
      tier: FrozenYogurtTier.NonFat,
      flavors: [Flavor.Chocolate],
    });

    const sorbet: ProfileSetting = { style: Style.Sorbet, flavors: "auto" };
    expect(resolveProfile(sorbet, CHOCOLATE)).toEqual({
      style: Style.Sorbet,
      flavors: [Flavor.Chocolate],
    });
  });
});

// ---------------------------------------------------------------------------
// detectProfile
// ---------------------------------------------------------------------------

describe("detectProfile", () => {
  it("reads the base the style takes, and the flavors", () => {
    expect(detectProfile(Style.IceCream, CUSTARD)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Custard,
      flavors: [],
    });
    expect(detectProfile(Style.Gelato, CUSTARD)).toEqual({
      style: Style.Gelato,
      base: GelatoBase.Yellow,
      flavors: [],
    });
    expect(detectProfile(Style.IceCream, CHOCOLATE)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Normal,
      flavors: [Flavor.Chocolate],
    });
  });

  it("reads no base for a style that takes none", () => {
    expect(detectProfile(Style.Sorbet, CHOCOLATE)).toEqual({
      style: Style.Sorbet,
      flavors: [Flavor.Chocolate],
    });
  });
});

// ---------------------------------------------------------------------------
// makeProfileSetting
// ---------------------------------------------------------------------------

describe("makeProfileSetting", () => {
  it("reads the base from the mix for a style that takes one, with no tier", () => {
    expect(makeProfileSetting(Style.IceCream, "auto")).toEqual(DEFAULT_PROFILE_SETTING);
    expect(makeProfileSetting(Style.Gelato, [Flavor.Nut])).toEqual({
      style: Style.Gelato,
      base: "auto",
      flavors: [Flavor.Nut],
    });
  });

  it("gives no base to a style that takes none, keeping the flavors", () => {
    expect(makeProfileSetting(Style.FrozenYogurt, [Flavor.Chocolate])).toEqual({
      style: Style.FrozenYogurt,
      flavors: [Flavor.Chocolate],
    });
    expect(makeProfileSetting(Style.Sorbet, "auto")).toEqual({
      style: Style.Sorbet,
      flavors: "auto",
    });
  });
});

// ---------------------------------------------------------------------------
// toggleFlavor
// ---------------------------------------------------------------------------

describe("toggleFlavor", () => {
  it("adds a flavor not there, in Flavor's order", () => {
    expect(toggleFlavor([Flavor.Alcohol], Flavor.Chocolate)).toEqual([
      Flavor.Chocolate,
      Flavor.Alcohol,
    ]);
    expect(toggleFlavor([], Flavor.Nut)).toEqual([Flavor.Nut]);
  });

  it("removes a flavor there", () => {
    expect(toggleFlavor([Flavor.Chocolate, Flavor.Nut], Flavor.Chocolate)).toEqual([Flavor.Nut]);
    expect(toggleFlavor([Flavor.Nut], Flavor.Nut)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// isValidProfileSetting
// ---------------------------------------------------------------------------

describe("isValidProfileSetting", () => {
  it("accepts the default setting and chosen members", () => {
    expect(isValidProfileSetting(DEFAULT_PROFILE_SETTING)).toBe(true);
    expect(
      isValidProfileSetting({
        style: Style.IceCream,
        tier: IceCreamTier.SuperPremium,
        base: IceCreamBase.Custard,
        flavors: [Flavor.Chocolate, Flavor.Alcohol],
      }),
    ).toBe(true);
    expect(isValidProfileSetting({ style: Style.Sherbet, flavors: [] })).toBe(true);
  });

  it("rejects a stored setting naming a member the enums don't have", () => {
    const stale = (setting: object) => isValidProfileSetting(setting as ProfileSetting);
    expect(stale({ style: "Custard", flavors: "auto" })).toBe(false);
    expect(stale({ style: Style.IceCream, tier: "Deluxe", base: "auto", flavors: "auto" })).toBe(
      false,
    );
    expect(stale({ style: Style.IceCream, base: "Philadelphia", flavors: "auto" })).toBe(false);
    expect(stale({ style: Style.Gelato, base: IceCreamBase.Custard, flavors: "auto" })).toBe(false);
    expect(stale({ style: Style.FrozenYogurt, tier: IceCreamTier.Premium, flavors: [] })).toBe(
      false,
    );
    expect(stale({ style: Style.Sorbet, flavors: ["Vanilla"] })).toBe(false);
    expect(stale({ style: Style.IceCream, flavors: "auto" })).toBe(false);
  });

  it("rejects a flavor named twice", () => {
    expect(isValidProfileSetting({ style: Style.Sorbet, flavors: [Flavor.Nut, Flavor.Nut] })).toBe(
      false,
    );
  });
});

// ---------------------------------------------------------------------------
// getComposedRanges
// ---------------------------------------------------------------------------

describe("getComposedRanges", () => {
  it("composes a plain ice cream without issues", () => {
    expect(getComposedRanges(ICE_CREAM_NORMAL).issues).toEqual([]);
  });

  it("gives the acceptable range of a key the profile grades", () => {
    const { ranges } = getComposedRanges(ICE_CREAM_NORMAL);
    expect(ranges.get(PropKey.MSNF)?.acceptable).toEqual({ min: 5, max: 15 });
    expect(ranges.get(PropKey.MilkFat)?.acceptable).toEqual({ min: 0, max: 20 });
    expect(ranges.get(PropKey.ServingTemp)?.acceptable).toEqual({ min: -18, max: -10 });
  });

  it("gives no range for a key the profile doesn't grade", () => {
    const { ranges } = getComposedRanges(ICE_CREAM_NORMAL);
    expect(ranges.get(PropKey.Water)).toBeUndefined();
    expect(ranges.get(PropKey.CocoaSNF)).toBeUndefined();
    expect(ranges.get(PropKey.FPD)).toBeUndefined();
  });

  it("composes a profile once, its flavors in either order", () => {
    const profile: Profile = { style: Style.Sorbet, flavors: [Flavor.Nut, Flavor.Alcohol] };
    const reordered: Profile = { style: Style.Sorbet, flavors: [Flavor.Alcohol, Flavor.Nut] };
    expect(getComposedRanges(reordered)).toBe(getComposedRanges(profile));
  });
});
