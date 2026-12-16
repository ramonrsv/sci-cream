import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { CategoryColor, getCssColor } from "@/lib/styles/colors";
import { type ChartDomain, FULL_DOMAIN } from "@/lib/sci-cream/freezing-curves";

import { type CurveSeries, FreezingCurvesChart } from "./freezing-curves-chart";

import { straightCurves } from "@/__tests__/freezing-curves";

/** Serves at -17°C, scoopable -16 to -18°C, draws at -12°C and starts freezing at -2°C */
const CURVES = straightCurves({ slope: 0.2, start: -2 }, { slope: 0.25, start: -2 }, 60);
/** Serves at -14.5°C and draws at -10.5°C */
const SOFTER = straightCurves({ slope: 0.16, start: -2.5 }, { slope: 0.2, start: -2.25 }, 65);

const SERIES: CurveSeries[] = [
  { id: "Recipe", name: "Chocolate", color: CategoryColor.Blue, curves: CURVES },
  { id: "Ref A", name: "Vanilla", color: CategoryColor.Green, curves: SOFTER },
];

/** The focus framing for SERIES: draw down to -22°C, past -17°C serving and the -18°C freezer */
const FOCUS: ChartDomain = { x0: 40, x1: 100, y0: -10, y1: -22, xStep: 10, yStep: 2 };

const chart = () => screen.getByTestId("freezing-curves-chart");
const marks = (mark: string) => chart().querySelectorAll(`[data-mark="${mark}"]`);

afterEach(cleanup);

describe("FreezingCurvesChart", () => {
  describe("lines", () => {
    it("draws a solid hardness line and a dashed frozen water line per recipe, in its color", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      for (const { id, color } of SERIES) {
        const group = chart().querySelector(`[data-series="${id}"]`)!;
        expect(group).toHaveAttribute("stroke", getCssColor(color));
        expect(group.querySelector('[data-line="hardness"]')).not.toHaveAttribute(
          "stroke-dasharray",
        );
        expect(group.querySelector('[data-line="frozen-water"]')).toHaveAttribute(
          "stroke-dasharray",
        );
      }
    });

    it("draws the first recipe last, so it sits on top", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      const order = [...chart().querySelectorAll("[data-series]")].map((g) =>
        g.getAttribute("data-series"),
      );
      expect(order).toEqual(["Ref A", "Recipe"]);
    });

    it("draws nothing for a curve that never freezes, like an empty recipe's", () => {
      const empty = straightCurves({ slope: 0, start: 0 }, { slope: 0, start: 0 }, 100);
      const series = [{ ...SERIES[0], curves: empty }];
      render(<FreezingCurvesChart series={series} domain={FULL_DOMAIN} />);
      for (const path of chart().querySelectorAll("[data-line]"))
        expect(path).toHaveAttribute("d", "");
      expect(marks("serve")).toHaveLength(0);
      expect(marks("serve-labels")).toHaveLength(0);
    });
  });

  describe("bands", () => {
    const bands = () =>
      [...chart().querySelectorAll("[data-band]")].map((b) => b.getAttribute("data-band"));

    it("shows soft, scoopable and hard where the range reaches them", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(bands()).toEqual(["Soft", "Scoopable", "Hard"]);
    });

    it("leaves out a band the range doesn't reach", () => {
      render(<FreezingCurvesChart series={SERIES} domain={{ ...FOCUS, x0: 70 }} />);
      expect(bands()).toEqual(["Scoopable", "Hard"]);
    });
  });

  describe("points", () => {
    it("rings each recipe's serving and draw points", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(marks("serve")).toHaveLength(2);
      expect(marks("draw")).toHaveLength(2);
    });

    it("lists the serving temperatures in the corner, warmest first", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      const labels = marks("serve-labels")[0];
      expect(labels).toHaveTextContent("Serve, 75% hard");
      const order = [...labels.querySelectorAll('[data-mark="serve-label"]')].map(
        (l) => l.textContent,
      );
      expect(order).toEqual(["-14.5°C", "-17.0°C"]);
      const recipes = [...labels.querySelectorAll('[data-mark="serve-label"]')].map((l) =>
        l.getAttribute("data-recipe"),
      );
      expect(recipes).toEqual(["Ref A", "Recipe"]);
    });

    it("labels the first recipe's draw, and its first freezing point only with the full range", () => {
      const { rerender } = render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(chart()).toHaveTextContent("Draw -12.0°C");
      expect(chart()).not.toHaveTextContent("Starts freezing");
      expect(marks("freezing")).toHaveLength(0);

      rerender(<FreezingCurvesChart series={SERIES} domain={FULL_DOMAIN} />);
      expect(chart()).toHaveTextContent("Starts freezing -2.0°C");
      expect(marks("freezing")).toHaveLength(2);
    });

    it("ties the draw and first freezing labels to the main recipe, in its color", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FULL_DOMAIN} />);
      const main = getCssColor(SERIES[0].color);
      for (const mark of ["draw-label", "freezing-label"]) {
        const [label] = marks(mark);
        expect(label).toHaveAttribute("data-recipe", SERIES[0].id);
        expect(label.querySelector("path")).toHaveAttribute("stroke", main);
        expect(label.querySelector("circle")).toHaveAttribute("fill", main);
      }
      expect(marks("draw-label")[0]).toHaveTextContent("Draw -12.0°C");
      expect(marks("freezing-label")[0]).toHaveTextContent("Starts freezing -2.0°C");
    });

    it("sets the draw label below every line across its width, not just below the points", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FULL_DOMAIN} />);
      const label = marks("draw-label")[0].querySelector("text")!;
      // At the fallback 480×300 the label spans about 53-75%, from its dot to its text's end,
      // where the lowest line is the first recipe's frozen water, at -20.75°C by 75%:
      // y = 24 + (20.75 / 30) × 242 ≈ 191, well below its draw point's 141
      expect(Number(label.getAttribute("y"))).toBeGreaterThan(191);
    });

    it("marks the home freezer only when its -18°C is in range", () => {
      const { rerender } = render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(marks("freezer")[0]).toHaveTextContent("Home freezer -18°C");

      rerender(<FreezingCurvesChart series={SERIES} domain={{ ...FOCUS, y1: -16 }} />);
      expect(marks("freezer")).toHaveLength(0);
    });

    it("marks the storage freezer's -25°C only with the full range", () => {
      const { rerender } = render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(marks("storage-freezer")).toHaveLength(0);

      rerender(<FreezingCurvesChart series={SERIES} domain={FULL_DOMAIN} />);
      expect(marks("storage-freezer")[0]).toHaveTextContent("Storage freezer -25°C");
      expect(marks("freezer")[0]).toHaveTextContent("Home freezer -18°C");

      rerender(<FreezingCurvesChart series={SERIES} domain={{ ...FULL_DOMAIN, y1: -20 }} />);
      expect(marks("storage-freezer")).toHaveLength(0);
    });
  });

  describe("readout", () => {
    it("is hidden until there is a temperature to read", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      expect(marks("readout")).toHaveLength(0);
    });

    it("draws a line at the temperature, its value, and where each recipe's hardness crosses it", () => {
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} readout={-14} />);
      const readout = marks("readout")[0];
      expect(readout).toHaveTextContent("-14.0");
      expect(readout.querySelectorAll("circle")).toHaveLength(2);
    });

    it("is a slider for that temperature, at the freezer's -18°C until one is chosen", () => {
      const { rerender } = render(<FreezingCurvesChart series={SERIES} domain={FOCUS} />);
      const slider = screen.getByRole("slider");
      expect(slider).toHaveAttribute("aria-valuenow", "-18");
      expect(slider).toHaveAttribute("aria-valuetext", "-18.0°C");
      expect(slider).toHaveAttribute("aria-valuemin", "-22");
      expect(slider).toHaveAttribute("aria-valuemax", "-10");

      rerender(<FreezingCurvesChart series={SERIES} domain={FOCUS} readout={-12.5} />);
      expect(slider).toHaveAttribute("aria-valuetext", "-12.5°C");
    });

    it("moves by half a degree with the arrow keys, from the freezer and within the range", () => {
      const onChange = vi.fn();
      const { rerender } = render(
        <FreezingCurvesChart series={SERIES} domain={FOCUS} onReadoutChange={onChange} />,
      );
      fireEvent.keyDown(chart(), { key: "ArrowUp" });
      expect(onChange).toHaveBeenLastCalledWith(-17.5);
      fireEvent.keyDown(chart(), { key: "ArrowDown" });
      expect(onChange).toHaveBeenLastCalledWith(-18.5);

      rerender(
        <FreezingCurvesChart
          series={SERIES}
          domain={FOCUS}
          readout={-10}
          onReadoutChange={onChange}
        />,
      );
      fireEvent.keyDown(chart(), { key: "ArrowUp" });
      expect(onChange).toHaveBeenLastCalledWith(-10);

      onChange.mockClear();
      fireEvent.keyDown(chart(), { key: "ArrowLeft" });
      expect(onChange).not.toHaveBeenCalled();
    });

    it("follows the pointer to a tenth of a degree, and clears when it leaves or focus moves", () => {
      const onChange = vi.fn();
      render(<FreezingCurvesChart series={SERIES} domain={FOCUS} onReadoutChange={onChange} />);
      // At the fallback 480x300 size the plot runs from y=24 at -10°C to y=266 at -22°C
      vi.spyOn(chart(), "getBoundingClientRect").mockReturnValue({
        top: 100,
        height: 300,
      } as DOMRect);

      fireEvent.pointerMove(chart(), { clientY: 100 + 24 + 121 });
      expect(onChange).toHaveBeenLastCalledWith(-16);
      fireEvent.pointerMove(chart(), { clientY: 100 });
      expect(onChange).toHaveBeenLastCalledWith(-10);

      fireEvent.pointerLeave(chart());
      expect(onChange).toHaveBeenLastCalledWith(undefined);
      fireEvent.keyDown(chart(), { key: "ArrowUp" });
      fireEvent.blur(chart());
      expect(onChange).toHaveBeenLastCalledWith(undefined);
    });
  });
});
