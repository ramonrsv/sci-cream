import { describe, it, expect } from "vitest";

import { DEFAULT_GRID_LAYOUTS } from "@/lib/calculator-grid";
import { CALCULATOR_TAB_PANELS } from "@/lib/calculator-tab";

describe("CALCULATOR_TAB_PANELS", () => {
  it("puts each of the grid's panels in exactly one tab", () => {
    const inTabs = Object.values(CALCULATOR_TAB_PANELS)
      .flat()
      .map(({ value }) => value);
    const inGrid = DEFAULT_GRID_LAYOUTS.xs!.map(({ i }) => i);

    expect(inTabs.toSorted()).toEqual(inGrid.toSorted());
  });
});
