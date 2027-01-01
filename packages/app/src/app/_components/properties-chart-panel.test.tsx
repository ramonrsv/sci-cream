import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { PropertiesChartPanel } from "@/app/_components/properties-chart-panel";

import { PropKey } from "@workspace/sci-cream";

import { RecipeID } from "@/__tests__/assets";
import { ICE_CREAM_RANGES, makeMockRecipeContext } from "@/__tests__/unit/util";

// Measure the chart's container, as a browser would, so it draws its plot.
vi.mock("@/lib/hooks/use-element-size", () => ({
  useElementSize: () => ({ ref: { current: null }, size: { width: 800, height: 300 } }),
}));

/** The series named in the chart's readout, in order. */
function legendLabels(): string[] {
  return screen
    .getAllByTestId("properties-chart-readout-entry")
    .map((entry) => entry.querySelector("[title]")!.textContent);
}

describe("PropertiesChartPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  // ---- Panel Chrome ---------------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector("#properties-chart-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });
  });

  // ---- Slot Filtering -------------------------------------------------------------------------

  describe("Slot Filtering", () => {
    it("should display only the main recipe when all recipes are empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      expect(legendLabels()).toEqual(["Recipe"]);
      expect(document.querySelectorAll('[data-part="ref"]')).toHaveLength(0);
    });

    it("should display main recipe and non-empty reference recipes", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefB]);
      render(<PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      // The main recipe is the bar; each reference is a line beside it.
      expect(legendLabels()).toEqual(["Recipe", "Ref B"]);
      expect(document.querySelectorAll('[data-part="ref"][data-ref="1"]')).toHaveLength(0);
    });

    it("should exclude empty reference recipes", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefB]);
      render(<PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      expect(legendLabels()).not.toContain("Ref A");
      expect(legendLabels()).toEqual(["Recipe", "Ref B"]);
    });
  });

  // ---- Target Threading -----------------------------------------------------------------------

  describe("Target Threading", () => {
    it("should thread targets through to the chart as target ticks", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const targets = { [PropKey.TotalFats]: 10 };
      render(
        <PropertiesChartPanel
          recipes={recipeCtx.recipes}
          ranges={ICE_CREAM_RANGES}
          targets={targets}
        />,
      );
      expect(legendLabels()).toContain("Target");
      const totalFats = document.querySelector(`[data-key="${PropKey.TotalFats}"]`)!;
      expect(totalFats.querySelector('[data-part="target"]')).toBeInTheDocument();
    });

    it("should draw no target ticks when no targets are given", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<PropertiesChartPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      expect(legendLabels()).not.toContain("Target");
      expect(document.querySelectorAll('[data-part="target"]')).toHaveLength(0);
    });
  });
});
