import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { COLUMN_CHART_HEIGHT_PX } from "@/lib/styles/sizes";

import { ColumnChart, type ChartColumn } from "./column-chart";

const COLUMNS: ChartColumn[] = [
  { name: "Oct 5", value: 5 },
  { name: "Oct 12", value: 1206 },
  { name: "Oct 19", value: 0 },
  { name: "Oct 26", value: 603 },
];

afterEach(() => cleanup());

const chart = () => screen.getByRole("img");
const bars = () => [...chart().querySelectorAll('[data-part="bar"]')];
const shownValue = () => chart().querySelector('[data-part="value"]')!.textContent;
const tops = () => bars().map((bar) => Number(bar.getAttribute("y")));

describe("ColumnChart", () => {
  it("names every column and its value to a screen reader", () => {
    render(<ColumnChart label="Recipes per week" columns={COLUMNS} />);
    expect(chart()).toHaveAccessibleName(
      "Recipes per week: Oct 5 5, Oct 12 1,206, Oct 19 0, Oct 26 603",
    );
  });

  it("scales the columns to the largest, on a shared baseline", () => {
    render(<ColumnChart label="Recipes per week" columns={COLUMNS} />);
    const heights = tops().map((top) => COLUMN_CHART_HEIGHT_PX - top);
    expect(heights[2]).toBe(0);
    expect(heights[3]).toBeCloseTo(heights[1] / 2);
    expect(Math.max(...heights)).toBe(heights[1]);
  });

  it("draws nothing over the baseline when every value is zero", () => {
    const empty = COLUMNS.map(({ name }) => ({ name, value: 0 }));
    render(<ColumnChart label="Recipes per week" columns={empty} />);
    expect(new Set(tops())).toEqual(new Set([COLUMN_CHART_HEIGHT_PX]));
    expect(shownValue()).toBe("0");
  });

  it("shows the latest value, and names the first and last columns", () => {
    render(<ColumnChart label="Recipes per week" columns={COLUMNS} />);
    expect(shownValue()).toBe("603");
    expect(chart()).toHaveTextContent(/Oct 5Oct 26$/);
  });

  it("shows the value and name of the column pointed at, until the pointer leaves", () => {
    render(<ColumnChart label="Recipes per week" columns={COLUMNS} />);

    fireEvent.pointerEnter(screen.getAllByTestId("chart-column")[1]);
    expect(shownValue()).toBe("1,206");
    expect(chart()).toHaveTextContent(/Oct 5Oct 12Oct 26$/);
    expect(bars().map((bar) => bar.getAttribute("opacity"))).toEqual(["0.5", "1", "0.5", "0.5"]);

    fireEvent.pointerLeave(chart().querySelector("svg")!, { pointerType: "mouse" });
    expect(shownValue()).toBe("603");
  });

  it("keeps a tapped column's value once the finger lifts", () => {
    render(<ColumnChart label="Recipes per week" columns={COLUMNS} />);
    fireEvent.pointerDown(screen.getAllByTestId("chart-column")[0]);
    fireEvent.pointerLeave(chart().querySelector("svg")!, { pointerType: "touch" });
    expect(shownValue()).toBe("5");
  });

  it("renders nothing without columns", () => {
    const { container } = render(<ColumnChart label="Recipes per week" columns={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
