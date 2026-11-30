import { describe, it, expect } from "vitest";

import { formatTemp } from "./temperature";

describe("formatTemp", () => {
  it("prints a temperature below zero with a minus sign, one decimal, and the unit", () => {
    expect(formatTemp(-19.8)).toBe("-19.8°C");
  });

  it("rounds to the decimals asked for", () => {
    expect(formatTemp(-14.04)).toBe("-14.0°C");
    expect(formatTemp(-30, 0)).toBe("-30°C");
  });

  it("prints zero and temperatures above it without a sign", () => {
    expect(formatTemp(0, 0)).toBe("0°C");
    expect(formatTemp(4)).toBe("4.0°C");
  });

  it("prints a temperature that rounds to zero without a sign", () => {
    expect(formatTemp(-0.04)).toBe("0.0°C");
  });
});
