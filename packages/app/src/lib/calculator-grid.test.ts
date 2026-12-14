import { describe, it, expect } from "vitest";
import type { LayoutItem } from "react-grid-layout";

import { GRID_COLS, formatLayoutItems } from "@/lib/calculator-grid";
import { REACT_GRID_COMPONENT_HEIGHT as H } from "@/lib/styles/sizes";

/** Build a `LayoutItem` of the base height unless `h` is given */
function item(i: string, x: number, y: number, w: number, h = H): LayoutItem {
  return { i, x, y, w, h };
}

describe("formatLayoutItems", () => {
  it("prints aligned `update(…)` lines, ordered by row then column", () => {
    const layout = [
      item("properties", 4, 0, 4),
      item("fpd-graph", 0, 3, 4),
      item("recipe", 0, 0, 4),
    ];
    expect(formatLayoutItems(layout, "lg")).toBe(
      [
        `    update("recipe",     { x:  0, y:     0, w:   4 }),`,
        `    update("properties", { x:  4, y:     0, w:   4 }),`,
        `    update("fpd-graph",  { x:  0, y:     3, w:   4 }),`,
      ].join("\n"),
    );
  });

  it("gives `h` only where it differs from the base height", () => {
    const layout = [item("recipe", 0, 0, 4), item("balancing", 4, 0, 4, 7)];
    expect(formatLayoutItems(layout, "lg")).toBe(
      [
        `    update("recipe",    { x:  0, y:     0, w:   4 }),`,
        `    update("balancing", { x:  4, y:     0, w:   4, h: 7 }),`,
      ].join("\n"),
    );
  });

  it("gives a nonzero `y` that is a multiple of the base height as `h` or `h * n`", () => {
    const layout = [
      item("a", 0, 0, 4),
      item("b", 0, H, 4),
      item("c", 0, H * 2, 4),
      item("d", 0, H * 2 + 3, 4),
    ];
    expect(formatLayoutItems(layout, "lg")).toBe(
      [
        `    update("a", { x:  0, y:     0, w:   4 }),`,
        `    update("b", { x:  0, y:     h, w:   4 }),`,
        `    update("c", { x:  0, y: h * 2, w:   4 }),`,
        `    update("d", { x:  0, y:    ${H * 2 + 3}, w:   4 }),`,
      ].join("\n"),
    );
  });

  it("gives a `w` of the breakpoint's full width as `FW`", () => {
    const layout = [item("a", 0, 0, GRID_COLS.md), item("b", 0, H, GRID_COLS.lg)];
    expect(formatLayoutItems(layout, "md")).toBe(
      [
        `    update("a", { x:  0, y:     0, w:  FW }),`,
        `    update("b", { x:  0, y:     h, w:  ${GRID_COLS.lg} }),`,
      ].join("\n"),
    );
  });
});
