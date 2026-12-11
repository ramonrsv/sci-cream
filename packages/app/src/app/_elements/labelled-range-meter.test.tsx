import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import {
  LabelledRangeMeter,
  LABELLED_PAD_FRAC,
  placeMeterLabels,
} from "@/app/_elements/labelled-range-meter";
import { valueToMeterPct } from "@/app/_elements/range-meter";

afterEach(cleanup);

const range = { min: 10, max: 20 };
const format = (v: number) => v.toFixed(1);
const kinds = (labels: ReturnType<typeof placeMeterLabels>) =>
  labels.map((l) => `${l.kind}-${l.edge}:${l.text}`);

describe("placeMeterLabels", () => {
  it("puts each acceptable value right below the edge it marks", () => {
    const labels = placeMeterLabels(range, undefined, format, 200);
    expect(kinds(labels)).toEqual(["acceptable-min:10.0", "acceptable-max:20.0"]);
    expect(labels[0].pct).toBeCloseTo(valueToMeterPct(10, range, LABELLED_PAD_FRAC));
    expect(labels[1].pct).toBeCloseTo(valueToMeterPct(20, range, LABELLED_PAD_FRAC));
  });

  it("adds the ideal values where they fit", () => {
    const labels = placeMeterLabels(range, { min: 13, max: 17 }, format, 200);
    expect(kinds(labels)).toEqual([
      "acceptable-min:10.0",
      "acceptable-max:20.0",
      "ideal-min:13.0",
      "ideal-max:17.0",
    ]);
  });

  it("drops an ideal value that would overlap, keeping the acceptable ones", () => {
    const labels = placeMeterLabels(range, { min: 10.5, max: 17 }, format, 200);
    expect(kinds(labels)).toEqual(["acceptable-min:10.0", "acceptable-max:20.0", "ideal-max:17.0"]);
  });

  it("drops ideal values that crowd each other on a narrow meter", () => {
    const labels = placeMeterLabels(range, { min: 14.5, max: 15.5 }, format, 200);
    expect(kinds(labels)).toEqual(["acceptable-min:10.0", "acceptable-max:20.0", "ideal-min:14.5"]);
  });

  it("shows only the acceptable values until the meter's width is known", () => {
    const labels = placeMeterLabels(range, { min: 13, max: 17 }, format, undefined);
    expect(kinds(labels)).toEqual(["acceptable-min:10.0", "acceptable-max:20.0"]);
  });
});

describe("LabelledRangeMeter", () => {
  it("draws the meter with a short overshoot and its values below", () => {
    const { container } = render(
      <LabelledRangeMeter
        range={range}
        ideal={{ min: 13, max: 17 }}
        value={15}
        valueColor="red"
        format={format}
        testIdPrefix="m"
      />,
    );
    const band = container.querySelector<HTMLElement>(".range-meter-band")!;
    expect(parseFloat(band.style.left)).toBeCloseTo(valueToMeterPct(10, range, LABELLED_PAD_FRAC));
    const min = screen.getByTestId("m-label-acceptable-min");
    expect(min).toHaveTextContent("10.0");
    expect(parseFloat(min.style.left)).toBeCloseTo(parseFloat(band.style.left));
    expect(screen.getByTestId("m-label-acceptable-max")).toHaveTextContent("20.0");
  });
});
