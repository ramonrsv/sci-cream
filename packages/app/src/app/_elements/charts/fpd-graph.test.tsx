"use client";

import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";
import { render, screen, cleanup, act, waitFor } from "@testing-library/react";

import {
  Color,
  ThemeColor,
  getColor,
  flattenAlphaOnto,
  REFERENCE_TICK_ALPHA,
} from "@/lib/styles/colors";
import { FpdGraph } from "@/app/_elements/charts/fpd-graph";
import { filterActiveSlots } from "@/lib/recipe/recipe";

import { RecipeID } from "@/__tests__/assets";
import { makeMockRecipe, makeMockRecipeContext } from "@/__tests__/unit/util";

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
  data: number[];
  borderWidth: number;
  borderColor: string;
  backgroundColor: unknown;
  borderDash?: number[];
  fill: string | false;
  pointRadius: number[];
  pointBackgroundColor: (string | undefined)[];
  pointBorderColor: string;
  pointBorderWidth: number;
  pointHitRadius: number;
}

interface CapturedLineProps {
  data: { labels: number[]; datasets: LineDataset[] };
  options: {
    responsive: boolean;
    maintainAspectRatio: boolean;
    color: string;
    plugins: {
      legend: { display: boolean; position: string; align: string };
      title?: { display: boolean; text: string; color: string };
      tooltip: {
        callbacks: {
          title: (items: { datasetIndex: number }[]) => string;
          label: (context: {
            datasetIndex: number;
            dataIndex: number;
            parsed: { x: number; y: number };
          }) => string;
        };
      };
    };
    scales: {
      x: { ticks: unknown; grid: unknown };
      y: {
        min: number;
        max: number;
        ticks: unknown;
        title: { display: boolean; text: string; color: string };
      };
    };
  };
}

let capturedLineProps: CapturedLineProps | null = null;

vi.mock("react-chartjs-2", () => ({
  Line: ({ data, options }: CapturedLineProps) => {
    capturedLineProps = { data, options };
    return <div data-testid="line-chart">Mocked Line Chart</div>;
  },
}));

/** Convenience: render FpdGraph with the active recipes from a mock context (main + non-empty refs) */
function renderFromContext(recipeIds: RecipeID[]) {
  const recipeCtx = makeMockRecipeContext(recipeIds);
  const active = filterActiveSlots(recipeCtx.recipes);
  return render(<FpdGraph main={active[0]} refs={active.slice(1)} />);
}

describe("FpdGraph", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedLineProps = null;
    setupVitestCanvasMock();
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  // ---- Component Rendering --------------------------------------------------------------------

  describe("Component Rendering", () => {
    it("should render without crashing", () => {
      renderFromContext([RecipeID.Main]);
      expect(screen.getByTestId("line-chart")).toBeInTheDocument();
    });
  });

  // ---- Dataset Count --------------------------------------------------------------------------

  describe("Dataset Count", () => {
    it("should produce 2 datasets when only the main recipe is provided", () => {
      renderFromContext([RecipeID.Main]);
      expect(capturedLineProps).not.toBeNull();
      expect(capturedLineProps!.data.datasets).toHaveLength(2);
    });

    it("should produce 4 datasets when main and one reference are provided", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);
      expect(capturedLineProps!.data.datasets).toHaveLength(4);
    });

    it("should produce 6 datasets when main and two references are provided", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
      expect(capturedLineProps!.data.datasets).toHaveLength(6);
    });
  });

  // ---- Dataset Labels -------------------------------------------------------------------------

  describe("Dataset Labels", () => {
    it("should label main recipe datasets without a name suffix", () => {
      renderFromContext([RecipeID.Main]);
      const labels = capturedLineProps!.data.datasets.map((d) => d.label);
      expect(labels).toContain("Hardness");
      expect(labels).toContain("Frozen Water");
    });

    it("should label reference recipe datasets with a recipe name suffix", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);
      const labels = capturedLineProps!.data.datasets.map((d) => d.label);
      expect(labels).toContain("Hardness (Ref A)");
      expect(labels).toContain("Frozen Water (Ref A)");
    });
  });

  // ---- Dataset Colors -------------------------------------------------------------------------

  describe("Dataset Colors", () => {
    it("should use GraphBlue for main recipe datasets", () => {
      renderFromContext([RecipeID.Main]);
      const expectedColor = getColor(Color.GraphBlue);
      capturedLineProps!.data.datasets.forEach((dataset) => {
        expect(dataset.borderColor).toBe(expectedColor);
      });
    });

    it("should use an opaque muted GraphGray for reference recipe datasets", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);

      const refDatasets = capturedLineProps!.data.datasets.filter((d) =>
        d.label.includes("(Ref A)"),
      );
      const expectedColor = flattenAlphaOnto(
        getColor(Color.GraphGray),
        getColor(ThemeColor.Surface),
        REFERENCE_TICK_ALPHA,
      );
      expect(refDatasets).toHaveLength(2);
      refDatasets.forEach((dataset) => {
        expect(dataset.borderColor).toBe(expectedColor);
      });
    });
  });

  // ---- Border Styles --------------------------------------------------------------------------

  describe("Border Styles", () => {
    it("should apply a dashed border to the Frozen Water dataset", () => {
      renderFromContext([RecipeID.Main]);
      const frozenWaterDataset = capturedLineProps!.data.datasets.find((d) =>
        d.label.startsWith("Frozen Water"),
      );
      expect(frozenWaterDataset).toBeDefined();
      expect(frozenWaterDataset!.borderDash).toEqual([3, 3]);
    });

    it("should not apply a dashed border to the Hardness dataset", () => {
      renderFromContext([RecipeID.Main]);
      const hardnessDataset = capturedLineProps!.data.datasets.find((d) =>
        d.label.startsWith("Hardness"),
      );
      expect(hardnessDataset).toBeDefined();
      expect(hardnessDataset!.borderDash).toBeUndefined();
    });

    it("should use a wider border for the main recipe than for references", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);

      const mainDatasets = capturedLineProps!.data.datasets.filter((d) => !d.label.includes("("));
      const refDatasets = capturedLineProps!.data.datasets.filter((d) =>
        d.label.includes("(Ref A)"),
      );

      mainDatasets.forEach((d) => expect(d.borderWidth).toBe(4));
      refDatasets.forEach((d) => expect(d.borderWidth).toBe(3));
    });

    it("should not dash any reference recipe's Hardness curve", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
      const refHardness = capturedLineProps!.data.datasets.filter((d) =>
        d.label.startsWith("Hardness ("),
      );
      expect(refHardness).toHaveLength(2);
      refHardness.forEach((d) => expect(d.borderDash).toBeUndefined());
    });
  });

  // ---- Fill Configuration ---------------------------------------------------------------------

  describe("Fill Configuration", () => {
    it("should fill the main recipe Hardness dataset from the start", () => {
      renderFromContext([RecipeID.Main]);
      const hardnessDataset = capturedLineProps!.data.datasets.find((d) => d.label === "Hardness");
      expect(hardnessDataset!.fill).toBe("start");
    });

    it("should not fill the main recipe Frozen Water dataset", () => {
      renderFromContext([RecipeID.Main]);
      const frozenWaterDataset = capturedLineProps!.data.datasets.find(
        (d) => d.label === "Frozen Water",
      );
      expect(frozenWaterDataset!.fill).toBe(false);
    });

    it("should not fill reference recipe datasets", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);
      const refDatasets = capturedLineProps!.data.datasets.filter((d) =>
        d.label.includes("(Ref A)"),
      );
      refDatasets.forEach((d) => expect(d.fill).toBe(false));
    });
  });

  // ---- Curve Data -----------------------------------------------------------------------------

  describe("Curve Data", () => {
    it("should produce 100 data points per dataset", () => {
      renderFromContext([RecipeID.Main]);
      capturedLineProps!.data.datasets.forEach((dataset) => {
        expect(dataset.data).toHaveLength(100);
      });
    });

    it("should map non-negative temperatures to NaN", () => {
      renderFromContext([RecipeID.Main]);
      capturedLineProps!.data.datasets.forEach((dataset) => {
        dataset.data.forEach((value) => {
          if (!Number.isNaN(value)) {
            expect(value).toBeLessThan(0);
          }
        });
      });
    });

    it("should have negative temperature values for a real recipe", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      render(<FpdGraph main={recipe} />);

      const hardnessDataset = capturedLineProps!.data.datasets.find((d) => d.label === "Hardness")!;
      const negativeValues = hardnessDataset.data.filter((v) => !Number.isNaN(v));
      expect(negativeValues.length).toBeGreaterThan(0);
      negativeValues.forEach((v) => expect(v).toBeLessThan(0));
    });
  });

  // ---- Point Highlighting ---------------------------------------------------------------------

  describe("Point Highlighting", () => {
    it("should highlight index 75 on the main recipe Hardness dataset", () => {
      renderFromContext([RecipeID.Main]);
      const hardnessDataset = capturedLineProps!.data.datasets.find((d) => d.label === "Hardness")!;
      expect(hardnessDataset.pointRadius[75]).toBe(6);
    });

    it("should not highlight index 75 on the Frozen Water dataset", () => {
      renderFromContext([RecipeID.Main]);
      const frozenWaterDataset = capturedLineProps!.data.datasets.find(
        (d) => d.label === "Frozen Water",
      )!;
      expect(frozenWaterDataset.pointRadius[75]).toBe(0);
    });

    it("should set pointRadius to 0 for all non-highlighted indices on the Hardness dataset", () => {
      renderFromContext([RecipeID.Main]);
      const hardnessDataset = capturedLineProps!.data.datasets.find((d) => d.label === "Hardness")!;
      hardnessDataset.pointRadius.forEach((r, i) => {
        if (i !== 75) expect(r).toBe(0);
      });
    });
  });

  // ---- X-Axis Labels --------------------------------------------------------------------------

  describe("X-Axis Labels", () => {
    it("should produce 101 x-axis labels covering 0 to 100", () => {
      renderFromContext([RecipeID.Main]);
      const labels = capturedLineProps!.data.labels;
      expect(labels).toHaveLength(101);
      expect(labels[0]).toBe(0);
      expect(labels[100]).toBe(100);
    });
  });

  // ---- Chart Options --------------------------------------------------------------------------

  describe("Chart Options", () => {
    it("should not render an in-chart title (the panel names the chart)", () => {
      renderFromContext([RecipeID.Main]);
      expect(capturedLineProps!.options.plugins.title).toBeUndefined();
    });

    it("should configure the chart as responsive without fixed aspect ratio", () => {
      renderFromContext([RecipeID.Main]);
      expect(capturedLineProps!.options.responsive).toBe(true);
      expect(capturedLineProps!.options.maintainAspectRatio).toBe(false);
    });

    it("should enlarge each point's hover hit area so non-highlighted points are easy to hover", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);
      capturedLineProps!.data.datasets.forEach((dataset) => {
        expect(dataset.pointHitRadius).toBeGreaterThan(0);
      });
    });

    it("should configure the y-axis with min -30 and max 0", () => {
      renderFromContext([RecipeID.Main]);
      expect(capturedLineProps!.options.scales.y.min).toBe(-30);
      expect(capturedLineProps!.options.scales.y.max).toBe(0);
    });

    it("should configure the y-axis title as 'Temperature (°C)'", () => {
      renderFromContext([RecipeID.Main]);
      expect(capturedLineProps!.options.scales.y.title.display).toBe(true);
      expect(capturedLineProps!.options.scales.y.title.text).toBe("Temperature (°C)");
    });
  });

  // ---- Tooltip --------------------------------------------------------------------------------

  describe("Tooltip", () => {
    it("should title the tooltip with the recipe name (datasets are two lines per recipe)", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
      const active = filterActiveSlots(recipeCtx.recipes);
      render(<FpdGraph main={active[0]} refs={active.slice(1)} />);

      const { title } = capturedLineProps!.options.plugins.tooltip.callbacks;
      // datasetIndex 0/1 = main Hardness/Frozen Water; 2/3 = the first reference's two lines.
      expect(title([{ datasetIndex: 0 }])).toBe(active[0].name || active[0].id);
      expect(title([{ datasetIndex: 2 }])).toBe(active[1].name || active[1].id);
    });

    it("should label tooltip rows with the line type and temperature", () => {
      renderFromContext([RecipeID.Main]);
      const { label } = capturedLineProps!.options.plugins.tooltip.callbacks;

      const text = label({ datasetIndex: 0, dataIndex: 10, parsed: { x: 10, y: -5 } });
      expect(text).toBe("Hardness: 10% at -5.0°C");
    });

    it("should annotate the main recipe's ideal serving point at index 75", () => {
      renderFromContext([RecipeID.Main]);
      const { label } = capturedLineProps!.options.plugins.tooltip.callbacks;

      const text = label({ datasetIndex: 0, dataIndex: 75, parsed: { x: 75, y: -12 } });
      expect(text).toContain("(Ideal Serving Temp)");
    });

    it("should not annotate a reference recipe's point at index 75", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA]);
      const { label } = capturedLineProps!.options.plugins.tooltip.callbacks;

      // datasetIndex 2 = the first reference's Hardness line.
      const text = label({ datasetIndex: 2, dataIndex: 75, parsed: { x: 75, y: -12 } });
      expect(text).not.toContain("(Ideal Serving Temp)");
    });
  });
});

// ---------------------------------------------------------------------------
// Theme repaint (regression: chart must re-read cascaded colors on theme flip)
// ---------------------------------------------------------------------------

describe("FpdGraph theme repaint", () => {
  const LIGHT_TEXT = "rgb(20, 20, 20)";
  const DARK_TEXT = "rgb(235, 235, 235)";

  let getComputedStyleSpy: MockInstance<typeof window.getComputedStyle>;

  beforeEach(() => {
    capturedLineProps = null;
    // Resolve --color-text-primary to a value that depends on the root theme class, mimicking the
    // CSS cascade's `.dark` override so getColor reads a different value once the class flips.
    getComputedStyleSpy = vi
      .spyOn(window, "getComputedStyle")
      .mockImplementation(
        () =>
          ({
            getPropertyValue: (name: string) =>
              name === (ThemeColor.TextPrimary as string)
                ? document.documentElement.classList.contains("dark")
                  ? DARK_TEXT
                  : LIGHT_TEXT
                : "",
          }) as unknown as CSSStyleDeclaration,
      );
  });

  afterEach(() => {
    getComputedStyleSpy.mockRestore();
    document.documentElement.classList.remove("dark");
    cleanup();
  });

  // next-themes applies the `.dark` class in a post-commit effect, so the chart cannot rely on a
  // resolvedTheme subscription (it re-renders before the class lands). It must re-render off the
  // class mutation itself; here we flip the class directly and assert the legend color updates.
  it("re-reads cascaded colors when the root theme class changes", async () => {
    renderFromContext([RecipeID.Main]);
    expect(capturedLineProps!.options.color).toBe(LIGHT_TEXT);

    act(() => {
      document.documentElement.classList.add("dark");
    });

    await waitFor(() => {
      expect(capturedLineProps!.options.color).toBe(DARK_TEXT);
    });
  });
});
