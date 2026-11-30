import { describe, it, expect } from "vitest";

import { formatTemp } from "./temperature";

/** The typographic minus, and the space that keeps a value on the line of its unit. */
const MINUS = "\u2212";
const NBSP = "\u00a0";

describe("formatTemp", () => {
  it("prints a temperature below zero with a minus sign, one decimal, and the unit", () => {
    expect(formatTemp(-19.8)).toBe(`${MINUS}19.8${NBSP}°C`);
  });

  it("rounds to the decimals asked for", () => {
    expect(formatTemp(-14.04)).toBe(`${MINUS}14.0${NBSP}°C`);
    expect(formatTemp(-30, 0)).toBe(`${MINUS}30${NBSP}°C`);
  });

  it("prints zero and temperatures above it without a sign", () => {
    expect(formatTemp(0, 0)).toBe(`0${NBSP}°C`);
    expect(formatTemp(4)).toBe(`4.0${NBSP}°C`);
  });
});
