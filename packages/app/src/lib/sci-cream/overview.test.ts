import { describe, it, expect } from "vitest";

import type { PropRange } from "@workspace/sci-cream";

import {
  STATUS_COUNT_WORDS,
  countStatuses,
  isGradableRange,
  rangeStatus,
} from "@/lib/sci-cream/overview";
import { Color } from "@/lib/styles/colors";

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
