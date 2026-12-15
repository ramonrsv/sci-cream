import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen, within } from "@testing-library/react";

import { HardnessZones } from "@/app/_elements/hardness-zones";

describe("HardnessZones", () => {
  afterEach(cleanup);

  it("says the hardness, then the temperature it's read at, and its zone at the right end", () => {
    render(<HardnessZones temp={-14} hardness={77.4} />);
    expect(screen.getByTestId("overview-hardness-label")).toHaveTextContent("Hardness at -14°C");
    expect(screen.getByTestId("overview-hardness-zone")).toHaveTextContent("Standard");
    expect(screen.getByTestId("overview-hardness-figure")).toHaveTextContent("77.4%");
    const line = screen.getByTestId("overview-hardness-line").children;
    expect(Array.from(line, (part) => part.getAttribute("data-testid"))).toEqual([
      "overview-hardness-figure",
      "overview-hardness-label",
      "overview-hardness-zone",
    ]);
  });

  it("colors the zones in one blue, fainter for a softer zone, and the zone's dot to match", () => {
    render(<HardnessZones temp={-14} hardness={90} />);
    const track = screen.getByTestId("overview-hardness-marker").parentElement!;
    const tints = Array.from(track.querySelectorAll("div"), (zone) => zone.style.backgroundColor);
    expect(tints.every((tint) => tint.includes("var(--color-graph-blue)"))).toBe(true);
    const strengths = tints.map((tint) => Number(/(\d+)%/.exec(tint)![1]));
    expect(strengths.every((strength, i) => i === 0 || strength > strengths[i - 1])).toBe(true);
    const dot = screen.getByTestId("overview-hardness-zone").firstElementChild as HTMLElement;
    expect(dot.style.backgroundColor).toBe(tints[2]);
  });

  it("prints a reading temperature between whole degrees to a tenth", () => {
    render(<HardnessZones temp={-11.5} hardness={77} />);
    expect(screen.getByTestId("overview-hardness-label")).toHaveTextContent("Hardness at -11.5°C");
  });

  it("names the zone once, at the right end, and prints the bounds under where zones meet", () => {
    render(<HardnessZones temp={-14} hardness={67} />);
    expect(screen.getAllByText("Soft")).toEqual([screen.getByTestId("overview-hardness-zone")]);
    const bounds = screen.getAllByTestId("overview-hardness-bound");
    expect(bounds.map((bound) => bound.textContent)).toEqual(["72", "82"]);
    expect(bounds.map((bound) => parseFloat(bound.style.left))).toEqual([
      expect.closeTo(41.18, 2),
      expect.closeTo(70.59, 2),
    ]);
  });

  it("prints a value near each end of the track, for scale, ticked to tell it from a bound", () => {
    render(<HardnessZones temp={-14} hardness={77} />);
    const marks = screen.getAllByTestId("overview-hardness-mark");
    expect(marks.map((mark) => mark.textContent)).toEqual(["60", "90"]);
    expect(marks.map((mark) => parseFloat(mark.style.left))).toEqual([
      expect.closeTo(5.88, 2),
      expect.closeTo(94.12, 2),
    ]);
    for (const mark of marks) {
      expect(within(mark).getByTestId("overview-hardness-mark-tick")).toBeInTheDocument();
    }
    for (const bound of screen.getAllByTestId("overview-hardness-bound")) {
      expect(within(bound).queryByTestId("overview-hardness-mark-tick")).not.toBeInTheDocument();
    }
  });

  it("marks the hardness along the track, held at its ends", () => {
    render(<HardnessZones temp={-14} hardness={75} />);
    expect(screen.getByTestId("overview-hardness-marker").style.left).toBe("50%");
    cleanup();
    render(<HardnessZones temp={-14} hardness={40} />);
    expect(screen.getByTestId("overview-hardness-marker").style.left).toBe("0%");
    expect(screen.getByTestId("overview-hardness-zone")).toHaveTextContent("Soft");
  });

  it("gives the marker no status color", () => {
    render(<HardnessZones temp={-14} hardness={90} />);
    const marker = screen.getByTestId("overview-hardness-marker");
    expect(marker).toHaveClass("bg-txt-prim");
    expect(marker.style.backgroundColor).toBe("");
  });
});
