import { expect, test } from "vitest";

import {
  CATEGORY_COLORS,
  CategoryColor,
  Color,
  addOrUpdateAlpha,
  categoryColorFromName,
  categoryColorInk,
  categoryColorName,
  getRangeColor,
  getTargetColor,
  isSolidCategoryColor,
  worseStatusColor,
} from "./colors";

import { PropKey } from "@workspace/sci-cream";

import { ICE_CREAM_RANGES } from "@/__tests__/unit/util";

test("addOrUpdateAlpha correctly replaces alpha value", () => {
  expect(addOrUpdateAlpha("rgba(100, 150, 200, 0.8)", 0.5)).toBe("rgba(100, 150, 200, 0.5)");
});

test("addOrUpdateAlpha correctly converts rgb to rgba", () => {
  expect(addOrUpdateAlpha("rgb(100, 150, 200)", 0.5)).toBe("rgba(100, 150, 200, 0.5)");
});

test("addOrUpdateAlpha supports optional commas", () => {
  expect(addOrUpdateAlpha("rgb(100 150 200)", 0.5)).toBe("rgba(100, 150, 200, 0.5)");
});

test("addOrUpdateAlpha supports hex colors", () => {
  expect(addOrUpdateAlpha("#6496c8", 0.5)).toBe("rgba(100, 150, 200, 0.5)");
});

test("worseStatusColor returns the color with higher severity", () => {
  expect(worseStatusColor(Color.GraphGreen, Color.GraphYellow)).toBe(Color.GraphYellow);
  expect(worseStatusColor(Color.GraphOrange, Color.GraphYellow)).toBe(Color.GraphOrange);
  expect(worseStatusColor(Color.GraphRedDull, Color.GraphGreen)).toBe(Color.GraphRedDull);
});

test("worseStatusColor throws for non-status colors", () => {
  expect(() => worseStatusColor(Color.GraphBlue, Color.GraphGray)).toThrow("Invalid status color");
  expect(() => worseStatusColor(Color.GraphBlue, Color.GraphYellow)).toThrow(
    "Invalid status color",
  );
});

test("getTargetColor returns correct colors based on value's position relative to target", () => {
  expect(getTargetColor(95, 100)).toBe(Color.GraphGreen);
  expect(getTargetColor(105, 100)).toBe(Color.GraphGreen);
  expect(getTargetColor(90, 100)).toBe(Color.GraphYellow);
  expect(getTargetColor(110, 100)).toBe(Color.GraphYellow);
  expect(getTargetColor(85, 100)).toBe(Color.GraphOrange);
  expect(getTargetColor(115, 100)).toBe(Color.GraphOrange);
  expect(getTargetColor(80, 100)).toBe(Color.GraphRedDull);
  expect(getTargetColor(120, 100)).toBe(Color.GraphRedDull);
});

test("getTargetColor handles negative targets (e.g. FPD) symmetrically with positive ones", () => {
  expect(getTargetColor(-95, -100)).toBe(Color.GraphGreen);
  expect(getTargetColor(-105, -100)).toBe(Color.GraphGreen);
  expect(getTargetColor(-90, -100)).toBe(Color.GraphYellow);
  expect(getTargetColor(-110, -100)).toBe(Color.GraphYellow);
  expect(getTargetColor(-85, -100)).toBe(Color.GraphOrange);
  expect(getTargetColor(-115, -100)).toBe(Color.GraphOrange);
  expect(getTargetColor(-80, -100)).toBe(Color.GraphRedDull);
  expect(getTargetColor(-120, -100)).toBe(Color.GraphRedDull);
});

test("getTargetColor with custom stepPercent", () => {
  expect(getTargetColor(90, 100, 0.1)).toBe(Color.GraphGreen);
  expect(getTargetColor(110, 100, 0.1)).toBe(Color.GraphGreen);
  expect(getTargetColor(80, 100, 0.1)).toBe(Color.GraphYellow);
  expect(getTargetColor(120, 100, 0.1)).toBe(Color.GraphYellow);
  expect(getTargetColor(70, 100, 0.1)).toBe(Color.GraphOrange);
  expect(getTargetColor(130, 100, 0.1)).toBe(Color.GraphOrange);
  expect(getTargetColor(60, 100, 0.1)).toBe(Color.GraphRedDull);
  expect(getTargetColor(140, 100, 0.1)).toBe(Color.GraphRedDull);
});

test("getRangeColor returns correct colors based on value's position in range", () => {
  const range = { acceptable: { min: 0, max: 100 }, ideal: { min: 15, max: 85 } };
  expect(getRangeColor(15, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(50, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(75, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(0, range)).toBe(Color.GraphYellow);
  expect(getRangeColor(100, range)).toBe(Color.GraphYellow);
  expect(getRangeColor(-15, range)).toBe(Color.GraphOrange);
  expect(getRangeColor(115, range)).toBe(Color.GraphOrange);
  expect(getRangeColor(-30, range)).toBe(Color.GraphRedDull);
  expect(getRangeColor(130, range)).toBe(Color.GraphRedDull);
});

test("getRangeColor is green across the acceptable range where there is no ideal band", () => {
  const range = { acceptable: { min: 0, max: 100 }, ideal: null };
  expect(getRangeColor(0, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(50, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(100, range)).toBe(Color.GraphGreen);
  expect(getRangeColor(-15, range)).toBe(Color.GraphOrange);
  expect(getRangeColor(115, range)).toBe(Color.GraphOrange);
  expect(getRangeColor(-30, range)).toBe(Color.GraphRedDull);
  expect(getRangeColor(130, range)).toBe(Color.GraphRedDull);
});

test("getRangeColor grades against a profile's ranges", () => {
  // A salt-free mix is green on Salt 0-0.2, which has no ideal band.
  const salt = ICE_CREAM_RANGES.get(PropKey.Salt)!;
  expect(salt).toEqual({ acceptable: { min: 0, max: 0.2 }, ideal: null });
  expect(getRangeColor(0, salt)).toBe(Color.GraphGreen);

  // TotalFats 10 is acceptable, 0-30, but short of its ideal band, 12-20.
  const totalFats = ICE_CREAM_RANGES.get(PropKey.TotalFats)!;
  expect(totalFats).toEqual({ acceptable: { min: 0, max: 30 }, ideal: { min: 12, max: 20 } });
  expect(getRangeColor(10, totalFats)).toBe(Color.GraphYellow);
  expect(getRangeColor(16, totalFats)).toBe(Color.GraphGreen);
});

test("getRangeColor with custom stepPercent", () => {
  const range = { acceptable: { min: 0, max: 100 }, ideal: { min: 20, max: 80 } };
  expect(getRangeColor(20, range, 0.2)).toBe(Color.GraphGreen);
  expect(getRangeColor(50, range, 0.2)).toBe(Color.GraphGreen);
  expect(getRangeColor(80, range, 0.2)).toBe(Color.GraphGreen);
  expect(getRangeColor(0, range, 0.2)).toBe(Color.GraphYellow);
  expect(getRangeColor(100, range, 0.2)).toBe(Color.GraphYellow);
  expect(getRangeColor(-20, range, 0.2)).toBe(Color.GraphOrange);
  expect(getRangeColor(120, range, 0.2)).toBe(Color.GraphOrange);
  expect(getRangeColor(-40, range, 0.2)).toBe(Color.GraphRedDull);
  expect(getRangeColor(140, range, 0.2)).toBe(Color.GraphRedDull);
});

test("every category color has a distinct name", () => {
  const names = CATEGORY_COLORS.map(categoryColorName);
  expect(new Set(names).size).toBe(CATEGORY_COLORS.length);
});

test("category color names round-trip back to their color", () => {
  for (const color of CATEGORY_COLORS) {
    expect(categoryColorFromName(categoryColorName(color))).toBe(color);
  }
});

test("categoryColorFromName rejects anything that is not a name", () => {
  // The CSS token is the enum's value, not its name; a link must not be able to carry it.
  expect(categoryColorFromName(CategoryColor.Blue)).toBeUndefined();
  expect(categoryColorFromName("blue")).toBeUndefined();
  expect(categoryColorFromName("Chartreuse")).toBeUndefined();
  expect(categoryColorFromName(undefined)).toBeUndefined();
  expect(categoryColorFromName(7)).toBeUndefined();
});

test("exactly the achromatic colors are solid, and only they carry ink", () => {
  const solid = CATEGORY_COLORS.filter(isSolidCategoryColor);
  expect(solid).toEqual([CategoryColor.White, CategoryColor.Black]);

  for (const color of CATEGORY_COLORS) {
    // The ink is a token name, not a `var()` call: the caller wraps it.
    expect(categoryColorInk(color)).toBe(isSolidCategoryColor(color) ? `${color}-ink` : undefined);
  }
});
