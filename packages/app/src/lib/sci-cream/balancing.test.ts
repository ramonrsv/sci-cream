import { describe, it, expect } from "vitest";

import {
  TARGET_STATUS_LEGEND,
  summarizeTargets,
  targetStatus,
  type TargetStatus,
} from "@/lib/sci-cream/balancing";
import { Color, getTargetColor } from "@/lib/styles/colors";

describe("targetStatus", () => {
  it("is undefined without a target or a value to grade", () => {
    expect(targetStatus(10, undefined)).toBeUndefined();
    expect(targetStatus(undefined, 10)).toBeUndefined();
    expect(targetStatus(NaN, 10)).toBeUndefined();
  });

  it("grades by how far off the value is, as a fraction of the target", () => {
    expect(targetStatus(10.4, 10)).toMatchObject({
      color: Color.GraphGreen,
      word: "Good",
      met: false,
    });
    expect(targetStatus(9.2, 10)).toMatchObject({ color: Color.GraphYellow, word: "Close" });
    expect(targetStatus(11.4, 10)).toMatchObject({ color: Color.GraphOrange, word: "Off" });
    expect(targetStatus(8, 10)).toMatchObject({ color: Color.GraphRedDull, word: "Far off" });
  });

  it("grades in the same steps as the target colors", () => {
    for (const value of [9.4, 9.6, 10, 10.6, 11.2, 11.6, 13, 5, -3]) {
      expect(targetStatus(value, 10)?.color).toBe(getTargetColor(value, 10));
    }
  });

  it("is met only when the value matches the target as shown, rounded", () => {
    expect(targetStatus(10, 10)).toMatchObject({ color: Color.GraphGreen, word: "Met", met: true });
    expect(targetStatus(9.996, 10.004)).toMatchObject({ word: "Met", met: true });
    expect(targetStatus(9.01, 9)).toMatchObject({ word: "Good", met: false });
    expect(targetStatus(10.04, 10)).toMatchObject({ word: "Met", met: true });
    expect(targetStatus(250.04, 250)).toMatchObject({ word: "Met", met: true });
    expect(targetStatus(250.1, 250)).toMatchObject({ word: "Good", met: false });
  });

  it("signs how far off it is, positive when over, against the target's size", () => {
    expect(targetStatus(11, 10)?.offFrac).toBeCloseTo(0.1);
    expect(targetStatus(9, 10)?.offFrac).toBeCloseTo(-0.1);
    expect(targetStatus(-11, -10)?.offFrac).toBeCloseTo(-0.1);
  });

  it("meets a target of zero only with zero, with no fraction to measure by", () => {
    expect(targetStatus(0, 0)).toEqual({
      color: Color.GraphGreen,
      word: "Met",
      met: true,
      offFrac: undefined,
    });
    expect(targetStatus(0.1, 0)).toEqual({
      color: Color.GraphRedDull,
      word: "Far off",
      met: false,
      offFrac: undefined,
    });
  });
});

describe("summarizeTargets", () => {
  const status = (color: Color): TargetStatus => ({ color, word: "", met: false, offFrac: 0 });

  it("counts the good targets, and lists the rest by status in order", () => {
    const statuses = [
      status(Color.GraphRedDull),
      status(Color.GraphGreen),
      status(Color.GraphYellow),
      status(Color.GraphRedDull),
    ];
    expect(summarizeTargets(statuses)).toEqual({ total: 4, good: 1, rest: "1 close, 2 far off" });
  });

  it("lists no rest when every target is good", () => {
    expect(summarizeTargets([status(Color.GraphGreen)])).toEqual({ total: 1, good: 1, rest: "" });
  });
});

describe("TARGET_STATUS_LEGEND", () => {
  it("names the four status colors in order, with their steps of 5%", () => {
    expect(TARGET_STATUS_LEGEND.map(([color]) => color)).toEqual([
      Color.GraphGreen,
      Color.GraphYellow,
      Color.GraphOrange,
      Color.GraphRedDull,
    ]);
    expect(TARGET_STATUS_LEGEND.map(([, words]) => words)).toEqual([
      "Good, within 5%",
      "Close, within 10%",
      "Off, within 15%",
      "Far off",
    ]);
  });
});
