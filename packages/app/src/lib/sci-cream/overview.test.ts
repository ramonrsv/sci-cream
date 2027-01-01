import { describe, it, expect } from "vitest";

import {
  CurveKey,
  PropKey,
  allRecipeEntries,
  getMixProperty,
  type PropRange,
} from "@workspace/sci-cream";

import {
  HARDNESS_SCALE_MARKS,
  HARDNESS_TRACK,
  HARDNESS_ZONES,
  OVERVIEW_CORE_PROPERTIES,
  STATUS_COUNT_WORDS,
  countStatuses,
  getHardnessZone,
  getOverviewAutoKeys,
  gradeProperty,
  hardnessReadingTemp,
  isGradableRange,
  rangeStatus,
} from "@/lib/sci-cream/overview";
import { roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { makeEmptyRecipe } from "@/lib/recipe/recipe";
import { getComposedRanges } from "@/lib/sci-cream/profile";
import { Color } from "@/lib/styles/colors";
import { verifyDefined } from "@/lib/util";

import { RecipeID } from "@/__tests__/assets";
import { ICE_CREAM_RANGES, makeMockRecipe } from "@/__tests__/unit/util";
import { WASM_BRIDGE } from "@/__tests__/util";

const WITH_IDEAL: PropRange = { acceptable: { min: 10, max: 20 }, ideal: { min: 13, max: 17 } };
const NO_IDEAL: PropRange = { acceptable: { min: 10, max: 20 }, ideal: null };
const EMPTY: PropRange = { acceptable: { min: 20, max: 10 }, ideal: null };

describe("isGradableRange", () => {
  it("is true for a range with width, false for an empty or zero-width one", () => {
    expect(isGradableRange(NO_IDEAL)).toBe(true);
    expect(isGradableRange(EMPTY)).toBe(false);
    expect(isGradableRange({ acceptable: { min: 5, max: 5 }, ideal: null })).toBe(false);
  });
});

describe("rangeStatus", () => {
  it("grades within the ideal band as Ideal, and within a range without one as In range", () => {
    expect(rangeStatus(15, WITH_IDEAL)).toEqual({
      color: Color.GraphGreen,
      word: "Ideal",
      short: "Ideal",
    });
    expect(rangeStatus(15, NO_IDEAL)).toEqual({
      color: Color.GraphGreen,
      word: "In range",
      short: "In range",
    });
  });

  it("names the side of the ideal band a value falls on", () => {
    expect(rangeStatus(11, WITH_IDEAL)).toEqual({
      color: Color.GraphYellow,
      word: "Below ideal",
      short: "Below ideal",
    });
    expect(rangeStatus(19, WITH_IDEAL)).toEqual({
      color: Color.GraphYellow,
      word: "Above ideal",
      short: "Above ideal",
    });
  });

  it("names the side of the range a value just outside it falls on", () => {
    expect(rangeStatus(9, WITH_IDEAL)).toEqual({
      color: Color.GraphOrange,
      word: "Just below range",
      short: "Slightly low",
    });
    expect(rangeStatus(21, NO_IDEAL)).toEqual({
      color: Color.GraphOrange,
      word: "Just above range",
      short: "Slightly high",
    });
  });

  it("names the side of the range a value well outside it falls on", () => {
    expect(rangeStatus(0, WITH_IDEAL)).toEqual({
      color: Color.GraphRedDull,
      word: "Below range",
      short: "Too low",
    });
    expect(rangeStatus(40, NO_IDEAL)).toEqual({
      color: Color.GraphRedDull,
      word: "Above range",
      short: "Too high",
    });
  });

  it("leaves a missing value, NaN or an empty range ungraded", () => {
    const ungraded = { color: Color.GraphGray, word: "Not graded", short: "Not graded" };
    expect(rangeStatus(undefined, NO_IDEAL)).toEqual(ungraded);
    expect(rangeStatus(Number.NaN, NO_IDEAL)).toEqual(ungraded);
    expect(rangeStatus(15, EMPTY)).toEqual(ungraded);
  });
});

describe("rangeStatus without a range", () => {
  it("leaves a property the profile gives no range ungraded", () => {
    expect(rangeStatus(12, undefined)).toEqual({
      color: Color.GraphGray,
      word: "No range",
      short: "No range",
    });
  });
});

describe("gradeProperty", () => {
  it("grades a property's value, rounded as displayed, against its range", () => {
    const { mixProperties } = makeMockRecipe(RecipeID.Main);
    const value = roundToCompositionValueFormat(getMixProperty(mixProperties, PropKey.POD));
    const range = ICE_CREAM_RANGES.get(PropKey.POD);
    expect(gradeProperty(mixProperties, PropKey.POD, ICE_CREAM_RANGES)).toEqual({
      propKey: PropKey.POD,
      range,
      value,
      status: rangeStatus(value, range),
    });
  });

  it("leaves a property without a range ungraded", () => {
    const { mixProperties } = makeMockRecipe(RecipeID.Main);
    const { range, status } = gradeProperty(mixProperties, PropKey.Water, ICE_CREAM_RANGES);
    expect(range).toBeUndefined();
    expect(status.color).toBe(Color.GraphGray);
  });
});

describe("getOverviewAutoKeys", () => {
  const main = makeMockRecipe(RecipeID.Main);

  /** A range `key`'s value in the main recipe falls within, `offset` moving it off the value */
  const rangeAround = (key: PropKey, offset = 0): [PropKey, PropRange] => {
    const value = getMixProperty(main.mixProperties, key) + offset;
    return [key, { acceptable: { min: value - 1, max: value + 1 }, ideal: null }];
  };

  const autoKeys = (...ranges: [PropKey, PropRange][]) => [
    ...getOverviewAutoKeys(main, new Map(ranges)),
  ];

  it("shows a core property in range, and leaves out any other", () => {
    expect(
      autoKeys(
        rangeAround(PropKey.Lactose),
        rangeAround(PropKey.MSNF),
        rangeAround(PropKey.TotalSNF),
        rangeAround(PropKey.TotalFats),
      ),
    ).toEqual([PropKey.MSNF, PropKey.TotalFats]);
  });

  it("shows any property off its range, in the ranges' order", () => {
    expect(
      autoKeys(
        rangeAround(PropKey.Lactose, 10),
        rangeAround(PropKey.MSNF),
        rangeAround(PropKey.TotalSNF, -10),
        rangeAround(PropKey.TotalFats, 10),
      ),
    ).toEqual([PropKey.Lactose, PropKey.MSNF, PropKey.TotalSNF, PropKey.TotalFats]);
  });

  it("shows a property in range but off its ideal band", () => {
    const [key, { acceptable }] = rangeAround(PropKey.Lactose);
    const ideal = { min: acceptable.min, max: acceptable.min + 0.5 };
    expect(autoKeys([key, { acceptable, ideal }])).toEqual([key]);
  });

  it("leaves out a core property the recipe has none of, unless that is off", () => {
    expect(getMixProperty(main.mixProperties, PropKey.NutSNF)).toBe(0);
    const from = (min: number): PropRange => ({ acceptable: { min, max: 8 }, ideal: null });
    expect(autoKeys([PropKey.NutSNF, from(0)])).toEqual([]);
    expect(autoKeys([PropKey.NutSNF, from(2)])).toEqual([PropKey.NutSNF]);
  });

  it("leaves out an off Egg Fat beside an off Yolk Solids, and shows it alone", () => {
    const eggFat = rangeAround(PropKey.EggFat, 10);
    expect(autoKeys(rangeAround(PropKey.YolkSolids, 10), eggFat)).toEqual([PropKey.YolkSolids]);
    expect(autoKeys(rangeAround(PropKey.YolkSolids), eggFat)).toContain(PropKey.EggFat);
  });

  it("shows the core properties with a range for an empty recipe", () => {
    const empty = makeEmptyRecipe(0);
    expect([...getOverviewAutoKeys(empty, ICE_CREAM_RANGES)]).toEqual(
      [...ICE_CREAM_RANGES.keys()].filter((key) => OVERVIEW_CORE_PROPERTIES.has(key)),
    );
  });
});

describe("STATUS_COUNT_WORDS", () => {
  it("names a count of each status, in order of severity", () => {
    expect(STATUS_COUNT_WORDS.map(([, word]) => word)).toEqual(["good", "fair", "marginal", "out"]);
  });

  it("spells out what each short word means", () => {
    expect(STATUS_COUNT_WORDS.map(([, , meaning]) => meaning)).toEqual([
      "in the ideal band, or in range where there is none",
      "in range, outside the ideal band",
      "just out of range",
      "out of range",
    ]);
  });
});

describe("countStatuses", () => {
  it("counts each status color in order of severity, zeros included, and skips ungraded", () => {
    const statuses = [15, 16, 11, 40, undefined].map((v) => rangeStatus(v, WITH_IDEAL));
    expect(countStatuses(statuses)).toEqual([
      { color: Color.GraphGreen, count: 2 },
      { color: Color.GraphYellow, count: 1 },
      { color: Color.GraphOrange, count: 0 },
      { color: Color.GraphRedDull, count: 1 },
    ]);
  });
});

describe("hardnessReadingTemp", () => {
  it("reads at the middle of the acceptable range", () => {
    expect(hardnessReadingTemp({ acceptable: { min: -18, max: -10 }, ideal: null })).toBe(-14);
    expect(hardnessReadingTemp({ acceptable: { min: -14, max: -8 }, ideal: null })).toBe(-11);
  });
});

describe("getHardnessZone", () => {
  it("names the zone a hardness falls in, each zone starting at its lower bound", () => {
    expect(getHardnessZone(60).label).toBe("Soft");
    expect(getHardnessZone(70).label).toBe("Standard");
    expect(getHardnessZone(79.9).label).toBe("Standard");
    expect(getHardnessZone(80).label).toBe("Hard");
  });

  it("gives a hardness past the track to the zone at its end", () => {
    expect(getHardnessZone(0).label).toBe("Soft");
    expect(getHardnessZone(100).label).toBe("Hard");
  });

  it("covers the track with zones in order, each starting where the last ends", () => {
    expect(HARDNESS_ZONES[0].min).toBe(HARDNESS_TRACK.min);
    expect(HARDNESS_ZONES[HARDNESS_ZONES.length - 1].max).toBe(HARDNESS_TRACK.max);
    for (let i = 1; i < HARDNESS_ZONES.length; i++) {
      expect(HARDNESS_ZONES[i].min).toBe(HARDNESS_ZONES[i - 1].max);
    }
  });
});

describe("HARDNESS_SCALE_MARKS", () => {
  it("puts one mark toward each end of the track, past the bounds between zones", () => {
    const [soft, hard] = HARDNESS_SCALE_MARKS;
    expect(HARDNESS_SCALE_MARKS).toHaveLength(2);
    expect(soft).toBeGreaterThan(HARDNESS_TRACK.min);
    expect(soft).toBeLessThan(HARDNESS_ZONES[0].max);
    expect(hard).toBeGreaterThan(HARDNESS_ZONES[HARDNESS_ZONES.length - 1].min);
    expect(hard).toBeLessThan(HARDNESS_TRACK.max);
  });

  it("brackets every built-in recipe's hardness at -14°C", () => {
    const [soft, hard] = HARDNESS_SCALE_MARKS;
    for (const entry of allRecipeEntries) {
      const mixProperties = WASM_BRIDGE.calculate_recipe_mix_properties(
        entry.recipe,
        entry.evaporation,
      );
      const hardness = mixProperties.get_fpd_curve_x_axis_at_temp(CurveKey.Hardness, -14);
      expect(hardness, entry.name).toBeGreaterThan(soft);
      expect(hardness, entry.name).toBeLessThan(hard);
      mixProperties.free();
    }
  });
});

describe("hardness zones of the built-in recipes", () => {
  /** The built-in recipes the zones' bounds are estimated from, with the zone each exemplifies */
  const EXAMPLES = [
    ["Grand Marnier Ice Cream", "Soft"],
    ["Standard Base", "Standard"],
    ["Single Origin Cocoa Ice Cream", "Hard"],
    ['"Double Origin" Chocolate Ice Cream', "Hard"],
  ] as const;

  /** An Underbelly recipe's mix properties, and its Serving Temp range in its own profile */
  const example = (name: string) => {
    const entry = allRecipeEntries.find((e) => e.author === "Underbelly" && e.name === name);
    verifyDefined(entry, `No built-in Underbelly recipe "${name}"`);
    verifyDefined(entry.profile, `No profile for "${name}"`);
    const serving = getComposedRanges(entry.profile).ranges.get(PropKey.ServingTemp);
    verifyDefined(serving, `No Serving Temp range for "${name}"`);
    const mixProperties = WASM_BRIDGE.calculate_recipe_mix_properties(
      entry.recipe,
      entry.evaporation,
    );
    return { mixProperties, serving };
  };

  it.each(EXAMPLES)("places %s, read in its own profile, in %s", (name, zone) => {
    const { mixProperties, serving } = example(name);
    const hardness = mixProperties.get_fpd_curve_x_axis_at_temp(
      CurveKey.Hardness,
      hardnessReadingTemp(serving),
    );
    expect(getHardnessZone(hardness).label).toBe(zone);
    mixProperties.free();
  });

  it.each(EXAMPLES)("reads %s's Draw Temp off its hardness curve at 50%", (name) => {
    const { mixProperties } = example(name);
    expect(mixProperties.get_fpd_curve_temp_at_x_axis(CurveKey.Hardness, 50)).toBeCloseTo(
      getMixProperty(mixProperties, PropKey.DrawTemp),
      12,
    );
    mixProperties.free();
  });
});
