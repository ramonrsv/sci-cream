import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";

import type { CurvePoint, PropRange } from "@workspace/sci-cream";

import {
  ScoopabilityBand,
  hardnessAt,
  hardnessGradient,
  scoopBandDomain,
} from "@/app/_elements/scoopability-band";

/** A hardness curve: unfrozen above -3°C, then 10% harder for each 2°C colder, to 90% at -19°C */
const CURVE = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map(
  (x_axis, i) => ({ x_axis, temp: -1 - 2 * i }) as CurvePoint,
);

const SERVING: PropRange = { acceptable: { min: -18, max: -10 }, ideal: null };

describe("hardnessAt", () => {
  it("reads the hardness at a curve point, and between two points", () => {
    expect(hardnessAt(CURVE, -5)).toBe(20);
    expect(hardnessAt(CURVE, -6)).toBeCloseTo(25);
  });

  it("is 0 warmer than the curve starts, and the last hardness colder than it ends", () => {
    expect(hardnessAt(CURVE, 0)).toBe(0);
    expect(hardnessAt(CURVE, -40)).toBe(90);
    expect(hardnessAt([], -10)).toBe(0);
  });
});

describe("scoopBandDomain", () => {
  it("reaches half the window's width past each edge", () => {
    expect(scoopBandDomain({ min: -18, max: -10 })).toEqual({ min: -22, max: -6 });
  });

  it("stops at 0°C at the warm end", () => {
    expect(scoopBandDomain({ min: -8, max: -2 })).toEqual({ min: -11, max: 0 });
  });
});

describe("hardnessGradient", () => {
  it("shades deeper blue where the mix is harder, colder at the left", () => {
    const depths = Array.from(
      hardnessGradient(CURVE, { min: -22, max: -6 }).matchAll(/ (\d+)%, transparent/g),
      (m) => Number(m[1]),
    );
    expect(depths.length).toBeGreaterThan(2);
    expect(depths[0]).toBeGreaterThan(depths[depths.length - 1]);
  });
});

describe("ScoopabilityBand", () => {
  afterEach(cleanup);

  it("says where the recipe scoops, and outlines the window with its edges below", () => {
    render(<ScoopabilityBand curve={CURVE} servingTemp={-13.6} range={SERVING} />);
    expect(screen.getByTestId("overview-scoop-temp")).toHaveTextContent("Scoops at -13.6°C");
    const window = screen.getByTestId("overview-scoop-window");
    expect(window.style.left).toBe("25%");
    expect(window.style.right).toBe("25%");
    expect(screen.getByTestId("overview-scoop-edge-min")).toHaveTextContent("-18");
    expect(screen.getByTestId("overview-scoop-edge-max")).toHaveTextContent("-10");
  });

  it("marks the serving temperature along the band", () => {
    render(<ScoopabilityBand curve={CURVE} servingTemp={-14} range={SERVING} />);
    expect(screen.getByTestId("overview-scoop-marker").style.left).toBe("50%");
  });

  it("names the serving temperature's status in its tooltip", () => {
    render(<ScoopabilityBand curve={CURVE} servingTemp={-25} range={SERVING} />);
    expect(screen.getByTestId("overview-scoop-band")).toHaveAttribute("title", "Below range");
  });
});
