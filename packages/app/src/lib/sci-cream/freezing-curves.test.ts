import { describe, it, expect } from "vitest";

import { CompKey, CurveKey, FpdKey, type LightRecipe } from "@workspace/sci-cream";

import {
  DRAW_HARDNESS,
  FULL_DOMAIN,
  HOME_FREEZER_TEMP,
  HardnessZone,
  SERVING_HARDNESS,
  STANDARD_END_HARDNESS,
  STANDARD_START_HARDNESS,
  STORAGE_FREEZER_TEMP,
  drawTemp,
  focusDomain,
  hardnessAt,
  hardnessZone,
  iceShareOfMix,
  initialFreezingPoint,
  readFreezingCurves,
  scoopableRange,
  servingTemp,
} from "./freezing-curves";

import { straightCurves } from "@/__tests__/freezing-curves";
import { WASM_BRIDGE } from "@/__tests__/util";

/** A recipe whose hardness falls 0.2°C per percent and frozen water 0.25°C, from -2°C */
const RECIPE = straightCurves({ slope: 0.2, start: -2 }, { slope: 0.25, start: -2 }, 60);

describe("hardnessAt", () => {
  it("reads the hardness curve at a temperature", () => {
    expect(hardnessAt(RECIPE, -17)).toBeCloseTo(75);
    expect(hardnessAt(RECIPE, -16.9)).toBeCloseTo(74.5);
  });

  it("gives 0 at or above the first freezing point", () => {
    expect(hardnessAt(RECIPE, -2)).toBeCloseTo(0);
    expect(hardnessAt(RECIPE, 3)).toBe(0);
  });

  it("gives NaN for a curve that never falls, like an empty recipe's", () => {
    const empty = straightCurves({ slope: 0, start: 0 }, { slope: 0, start: 0 }, 100);
    expect(hardnessAt(empty, -18)).toBeNaN();
  });
});

describe("freezer temperatures", () => {
  it("takes the home and storage freezers from the crate, storage the colder", () => {
    expect([HOME_FREEZER_TEMP, STORAGE_FREEZER_TEMP]).toEqual([-18, -25]);
  });
});

describe("hardnessZone", () => {
  it("splits soft, scoopable and hard at 70% and 80%, each zone starting at its edge", () => {
    expect(hardnessZone(69.9)).toBe(HardnessZone.Soft);
    expect(hardnessZone(70)).toBe(HardnessZone.Scoopable);
    expect(hardnessZone(79.9)).toBe(HardnessZone.Scoopable);
    expect(hardnessZone(80)).toBe(HardnessZone.Hard);
  });

  it("takes its edges from the crate, 5 points either side of serving", () => {
    expect([STANDARD_START_HARDNESS, SERVING_HARDNESS, STANDARD_END_HARDNESS]).toEqual([
      70, 75, 80,
    ]);
    expect(DRAW_HARDNESS).toBe(50);
  });
});

describe("curve readings", () => {
  it("reads the scoopable range off the hardness curve", () => {
    const { warm, cold } = scoopableRange(RECIPE);
    expect(warm).toBeCloseTo(-16);
    expect(cold).toBeCloseTo(-18);
  });

  it("reads serving at 75% and draw at 50% hardness, and freezing at 0% frozen water", () => {
    expect(servingTemp(RECIPE)).toBeCloseTo(-17);
    expect(drawTemp(RECIPE)).toBeCloseTo(-12);
    expect(initialFreezingPoint(RECIPE)).toBeCloseTo(-2);
  });

  it("scales frozen water by the mix's water for ice as a share of the mix", () => {
    // -14.5°C is 50% frozen water, and the mix is 60% water
    expect(iceShareOfMix(RECIPE, -14.5)).toBeCloseTo(30);
    expect(iceShareOfMix(RECIPE, 0)).toBe(0);
  });
});

describe("focusDomain", () => {
  it("frames the warmest draw and the coldest of serving and the freezer, snapped to 2°C", () => {
    // Draws at -12 and -7.25, serving at -17 and -9.75: the freezer is colder than both servings
    const softer = straightCurves({ slope: 0.1, start: -2.25 }, { slope: 0.1, start: -2.25 }, 60);
    const domain = focusDomain([RECIPE, softer]);
    expect(domain).toEqual({ x0: 40, x1: 100, y0: -6, y1: -22, xStep: 10, yStep: 2 });
  });

  it("reaches below a serving temperature colder than the freezer", () => {
    const hard = straightCurves({ slope: 0.3, start: -2 }, { slope: 0.3, start: -2 }, 60);
    expect(servingTemp(hard)).toBeCloseTo(-24.5);
    expect(focusDomain([hard]).y1).toBe(-28);
    expect(HOME_FREEZER_TEMP).toBeGreaterThan(-24.5);
  });

  it("falls back to the full chart when no recipe has readings", () => {
    // Curves of NaN, as the crate gives under a method that computes none
    const none = straightCurves({ slope: 0, start: NaN }, { slope: 0, start: NaN }, 60);
    expect(focusDomain([])).toBe(FULL_DOMAIN);
    expect(focusDomain([none])).toBe(FULL_DOMAIN);
  });
});

describe("readFreezingCurves", () => {
  const mix = (recipe: LightRecipe) => WASM_BRIDGE.calculate_recipe_mix_properties(recipe);

  const SWEET_CREAM = mix([
    ["Whole Milk", 600],
    ["Whipping Cream", 250],
    ["Skimmed Milk Powder", 40],
    ["Sucrose", 160],
  ]);

  const CHOCOLATE = mix([
    ["Whole Milk", 600],
    ["Whipping Cream", 200],
    ["Cocoa Powder, 22/24% Fat", 50],
    ["Sucrose", 160],
  ]);

  it("reads the mix's water and both curves", () => {
    const curves = readFreezingCurves(SWEET_CREAM);
    expect(curves.water).toBe(SWEET_CREAM.get_comp(CompKey.Water));
    expect(curves.hardness).toEqual(SWEET_CREAM.get_fpd_curve(CurveKey.Hardness));
    expect(curves.frozenWater).toEqual(SWEET_CREAM.get_fpd_curve(CurveKey.FrozenWater));
  });

  it("agrees with the crate's freezing point, draw and serving temperatures", () => {
    for (const properties of [SWEET_CREAM, CHOCOLATE]) {
      const curves = readFreezingCurves(properties);
      expect(initialFreezingPoint(curves)).toBe(properties.get_fpd(FpdKey.FPD));
      expect(drawTemp(curves)).toBe(properties.get_fpd(FpdKey.DrawTemp));
      expect(servingTemp(curves)).toBe(properties.get_fpd(FpdKey.ServingTemp));
      expect(hardnessAt(curves, servingTemp(curves))).toBeCloseTo(75);
    }
  });

  it("reads hardness at any chart temperature, and NaN only past the curve's cold end", () => {
    const curves = readFreezingCurves(SWEET_CREAM);
    expect(hardnessAt(curves, FULL_DOMAIN.y1)).toBeGreaterThan(80);
    expect(hardnessAt(curves, FULL_DOMAIN.y1)).toBeLessThan(100);
    expect(hardnessAt(curves, curves.hardness.at(-1)! - 1)).toBeNaN();
  });

  it("gives the same hardness and frozen water without a hardness factor, and not with cocoa", () => {
    const plain = readFreezingCurves(SWEET_CREAM);
    expect(plain.hardness).toEqual(plain.frozenWater);

    const chocolate = readFreezingCurves(CHOCOLATE);
    const frozenAtServing = chocolate.read.tempAtXAxis(CurveKey.FrozenWater, 75);
    expect(servingTemp(chocolate)).toBeGreaterThan(frozenAtServing);
  });
});
