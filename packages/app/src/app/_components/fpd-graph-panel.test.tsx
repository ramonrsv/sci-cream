"use client";

import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { FpdGraphPanel } from "@/app/_components/fpd-graph-panel";

import { RecipeID } from "@/__tests__/assets";
import { makeMockRecipeContext } from "@/__tests__/unit/util";

vi.mock("chart.js", () => ({
  Chart: { register: vi.fn() },
  CategoryScale: vi.fn(),
  LinearScale: vi.fn(),
  BarElement: vi.fn(),
  PointElement: vi.fn(),
  LineElement: vi.fn(),
  Title: vi.fn(),
  Tooltip: vi.fn(),
  Legend: vi.fn(),
  Filler: vi.fn(),
}));

interface LineDataset {
  label: string;
}

interface CapturedLineProps {
  data: { labels: number[]; datasets: LineDataset[] };
  options: { plugins: { legend: { display: boolean } } };
}

let capturedLineProps: CapturedLineProps | null = null;

vi.mock("react-chartjs-2", () => ({
  Line: ({ data, options }: CapturedLineProps) => {
    capturedLineProps = { data, options };
    return <div data-testid="line-chart">Mocked Line Chart</div>;
  },
}));

describe("FpdGraphPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedLineProps = null;
    setupVitestCanvasMock();
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  // ---- Panel Chrome ---------------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector("#fpd-graph-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });

    it("should name the panel Freezing Curves in the shared header, with no gear", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const header = container.querySelector('[data-testid="panel-header"]');
      expect(header).toBeInTheDocument();
      expect(header).toContainElement(container.querySelector(".drag-handle") as HTMLElement);
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Freezing Curves");
      expect(screen.queryByTestId("panel-settings-button")).not.toBeInTheDocument();
    });

    it("should show the legend as a strip at the foot, not on the canvas", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(capturedLineProps!.options.plugins.legend.display).toBe(false);

      // The two line styles, then each shown recipe by its color
      const entries = Array.from(screen.getByTestId("fpd-graph-legend").children);
      expect(entries.map((entry) => entry.textContent).slice(0, 2)).toEqual([
        "Hardness",
        "Frozen Water",
      ]);
      expect(entries.map((entry) => entry.getAttribute("data-swatch"))).toEqual([
        "line",
        "line",
        "dot",
        "dot",
      ]);
    });
  });

  // ---- Slot Filtering -------------------------------------------------------------------------

  describe("Slot Filtering", () => {
    it("should exclude empty reference recipes from the graph", () => {
      // Only Main is populated; RefA and RefB remain empty
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const labels = capturedLineProps!.data.datasets.map((d) => d.label);
      expect(labels.some((l) => l.includes("Ref"))).toBe(false);
    });

    it("should include only the non-empty reference when one reference is empty", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefB]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(capturedLineProps!.data.datasets).toHaveLength(4);
      const labels = capturedLineProps!.data.datasets.map((d) => d.label);
      expect(labels.some((l) => l.includes("Ref A"))).toBe(false);
      expect(labels.some((l) => l.includes("Ref B"))).toBe(true);
    });
  });
});
