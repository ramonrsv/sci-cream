import { describe, it, expect } from "vitest";

import {
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  MixProperties,
  PropKey,
  Style,
  allRecipeEntries,
  detectProfile,
  type LightRecipe,
  type Profile,
} from "@workspace/sci-cream";

import {
  DEFAULT_PROFILE_SETTING,
  getComposedRanges,
  isValidProfileSetting,
  makeProfileSetting,
  profileSettingFor,
  profileSummary,
  resolveProfile,
  setCalculatorProfileToStorage,
  toggleFlavor,
  type ProfileSetting,
} from "./profile";

import { WASM_BRIDGE } from "@/__tests__/util";
import { getLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";

const mix = (recipe: LightRecipe) => WASM_BRIDGE.calculate_recipe_mix_properties(recipe);

// About 6% yolk solids, over the custard line, and no flavor
const CUSTARD = mix([
  ["Whole Milk", 500],
  ["Whipping Cream", 250],
  ["Egg Yolk", 120],
  ["Sucrose", 150],
]);

// About 1.5% egg solids, under the custard line, and 3.4% cocoa solids non-fat
const CHOCOLATE = mix([
  ["Whole Milk", 245],
  ["Whipping Cream", 215],
  ["Cocoa Powder, 22/24% Fat", 28],
  ["Skimmed Milk Powder", 21],
  ["Egg Yolk", 18],
  ["Dextrose", 45],
  ["Fructose", 32],
]);

/** `setting` resolved against what `properties` read as for its style */
const resolve = (setting: ProfileSetting, properties: MixProperties) =>
  resolveProfile(setting, detectProfile(setting.style, properties));

const ICE_CREAM_NORMAL: Profile = { style: Style.IceCream, base: IceCreamBase.Normal, flavors: [] };

// ---------------------------------------------------------------------------
// resolveProfile
// ---------------------------------------------------------------------------

describe("resolveProfile", () => {
  it("reads the default setting's base and flavors from the mix", () => {
    expect(resolve(DEFAULT_PROFILE_SETTING, CUSTARD)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Custard,
      flavors: [],
    });
    expect(resolve(DEFAULT_PROFILE_SETTING, CHOCOLATE)).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.Normal,
      flavors: [Flavor.Chocolate],
    });
  });

  it("reads an empty mix as egg-free and unflavored", () => {
    expect(resolve(DEFAULT_PROFILE_SETTING, new MixProperties())).toEqual({
      style: Style.IceCream,
      base: IceCreamBase.EggFree,
      flavors: [],
    });
  });

  it("keeps a chosen tier, base, and flavors over what the mix reads as", () => {
    const setting: ProfileSetting = {
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.EggFree,
      flavors: [Flavor.Nut],
    };
    expect(resolve(setting, CHOCOLATE)).toEqual({
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.EggFree,
      flavors: [Flavor.Nut],
    });
  });

  it("reads a gelato's base as gelato's own", () => {
    const setting: ProfileSetting = { style: Style.Gelato, base: "auto", flavors: [] };
    expect(resolve(setting, CUSTARD)).toEqual({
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
    expect(resolve(frozenYogurt, CHOCOLATE)).toEqual({
      style: Style.FrozenYogurt,
      tier: FrozenYogurtTier.NonFat,
      flavors: [Flavor.Chocolate],
    });

    const sorbet: ProfileSetting = { style: Style.Sorbet, flavors: "auto" };
    expect(resolve(sorbet, CHOCOLATE)).toEqual({
      style: Style.Sorbet,
      flavors: [Flavor.Chocolate],
    });
  });

  it("refuses a profile detected for another style", () => {
    const gelato = detectProfile(Style.Gelato, CUSTARD);
    expect(() => resolveProfile(DEFAULT_PROFILE_SETTING, gelato)).toThrow();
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

describe("profileSummary", () => {
  it("joins the style, tier, base and flavors", () => {
    const profile: Profile = {
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.Custard,
      flavors: [Flavor.Chocolate, Flavor.Nut],
    };
    expect(profileSummary(profile)).toBe("Ice Cream · Premium · Custard · Chocolate, Nut");
  });

  it("leaves out what the profile doesn't have", () => {
    expect(profileSummary({ style: Style.Sorbet, flavors: [] })).toBe("Sorbet");
    expect(profileSummary({ style: Style.Gelato, base: GelatoBase.White, flavors: [] })).toBe(
      "Gelato · White",
    );
  });
});

describe("profileSettingFor", () => {
  it("keeps a profile's style, its base and flavors on auto", () => {
    const profile: Profile = {
      style: Style.Gelato,
      base: GelatoBase.Yellow,
      flavors: [Flavor.Nut],
    };
    expect(profileSettingFor(profile)).toEqual({
      style: Style.Gelato,
      base: "auto",
      flavors: "auto",
    });
  });

  it("keeps a profile's tier", () => {
    const profile: Profile = {
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: IceCreamBase.Custard,
      flavors: [],
    };
    expect(profileSettingFor(profile)).toEqual({
      style: Style.IceCream,
      tier: IceCreamTier.Premium,
      base: "auto",
      flavors: "auto",
    });
  });

  it("gives a setting that resolves back to each built-in recipe's profile, read from its mix", () => {
    for (const entry of allRecipeEntries) {
      const mixProperties = mix(entry.recipe);
      expect(resolve(profileSettingFor(entry.profile!), mixProperties), entry.name).toEqual(
        entry.profile,
      );
      mixProperties.free();
    }
  });
});

describe("setCalculatorProfileToStorage", () => {
  it("stores the profile's setting under the calculator's key", () => {
    const profile: Profile = { style: Style.Sorbet, flavors: [] };
    setCalculatorProfileToStorage(profile);
    expect(getLocalStorage(STORAGE_KEYS.calculatorProfile)).toEqual({
      style: Style.Sorbet,
      flavors: "auto",
    });
    localStorage.removeItem(STORAGE_KEYS.calculatorProfile);
  });
});
