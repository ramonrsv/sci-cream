import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, act } from "@testing-library/react";

import {
  CompositionBreakdown,
  CompositionBreakdownView,
  getCompKeys,
} from "@/app/_elements/tables/composition-breakdown";
import { ingredientCategory } from "@/app/_elements/category-dot";
import {
  QtyToggle,
  QTY_TOGGLE_CAPTIONS,
  QTY_TOGGLE_SHORT_LABELS,
} from "@/app/_elements/selects/qty-toggle-select";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import {
  getSelectedOptionLabel,
  getSelectOptionLabels,
  openPanelSettings,
} from "@/__tests__/unit/select";
import { applyQtyToggleAndFormat } from "@/lib/comp-value-format";
import { RECIPE_TOTAL_ROWS, TABLE_BODY_ROW_H_PX, TABLE_COL_HEADER_H_PX } from "@/lib/styles/sizes";

import { CompKey, comp_key_as_med_str } from "@workspace/sci-cream";

import { STORAGE_KEYS } from "@/lib/storage-keys";

import { RecipeID, getLightRecipe } from "@/__tests__/assets";
import { renderWithRetainedState } from "@/__tests__/unit/retained-state";
import {
  makeMockRecipeContext,
  getCompColumnIdx,
  setRecipeSelect,
  setKeyFilterSelect,
  setQtyToggle,
} from "@/__tests__/unit/util";

// Drive how many rows the breakdown renders by controlling the measured pane size. `null` (the
// default) leaves it unmeasured, matching production's first paint and jsdom's missing
// `ResizeObserver`.
let mockSize: { width: number; height: number } | null = null;

vi.mock("@/lib/hooks/use-element-size", () => ({
  useElementSize: () => ({ ref: { current: null }, size: mockSize }),
}));

/** Pane height (px) that exactly fits `rows` body rows beneath the head + totals row. */
function paneFitting(rows: number): number {
  return TABLE_COL_HEADER_H_PX + TABLE_BODY_ROW_H_PX + rows * TABLE_BODY_ROW_H_PX;
}

describe("CompositionBreakdown", () => {
  beforeEach(() => {
    mockSize = null;
  });

  afterEach(() => {
    cleanup();
  });

  // ---- Structure --------------------------------------------------------------------------

  describe("Structure", () => {
    it("should render the pinned ingredient and quantity columns", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const table = container.querySelector<HTMLElement>("#composition-breakdown-table")!;
      expect(within(table).getByText("Ingredient")).toBeInTheDocument();
      expect(within(table).getByText("Qty (g)")).toBeInTheDocument();
    });

    it("should render the ingredient composition table", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      expect(container.querySelector("#composition-breakdown-table")).toBeInTheDocument();
    });
  });

  // ---- Ingredient Table ---------------------------------------------------------------------

  describe("Ingredient Table", () => {
    it('should show "Ingredient" as the first column header', () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const thead = container.querySelector<HTMLElement>("#composition-breakdown-table thead")!;
      expect(within(thead).getByText("Ingredient")).toBeInTheDocument();
    });

    it('should show "Qty (g)" header in Quantity mode', () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const thead = container.querySelector<HTMLElement>("#composition-breakdown-table thead")!;
      expect(within(thead).getByText("Qty (g)")).toBeInTheDocument();
    });

    it('should show "Qty (%)" header in Percentage mode', () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Percentage}
        />,
      );
      const thead = container.querySelector<HTMLElement>("#composition-breakdown-table thead")!;
      expect(within(thead).getByText("Qty (%)")).toBeInTheDocument();
    });

    it('should show "Total" in the totals row', () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      expect(screen.getByText("Total")).toBeInTheDocument();
    });

    it("should show the total qty in grams when the recipe has a mixTotal", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const expectedTotal = recipeCtx.recipes[0].mixTotal!.toFixed(0);
      expect(expectedTotal).toBe("612");
      const totalQtyCell = container.querySelector(
        "#composition-breakdown-table thead tr:nth-child(2) td.comp-val:not([data-comp-key])",
      )!;
      expect(totalQtyCell.textContent).toBe(expectedTotal);
    });

    it("should show an empty total qty cell when the recipe is empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const totalQtyCell = container.querySelector(
        "#composition-breakdown-table thead tr:nth-child(2) td.comp-val:not([data-comp-key])",
      )!;
      expect(totalQtyCell.textContent).toBe("");
    });

    it('should show "100" for the total qty cell in Percentage mode', () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Percentage}
        />,
      );
      const totalQtyCell = container.querySelector(
        "#composition-breakdown-table thead tr:nth-child(2) td.comp-val:not([data-comp-key])",
      )!;
      expect(totalQtyCell.textContent?.trim()).toBe("100");
    });

    it(`should render one row per ingredientRow in the tbody while the pane is unmeasured`, () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const tbody = container.querySelector("#composition-breakdown-table tbody")!;
      expect(tbody.querySelectorAll("tr")).toHaveLength(RECIPE_TOTAL_ROWS);
    });

    it("should render only the rows that fit once the pane is measured", () => {
      mockSize = { width: 600, height: paneFitting(6) };
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const tbody = container.querySelector("#composition-breakdown-table tbody")!;
      expect(tbody.querySelectorAll("tr")).toHaveLength(6);
    });

    it("should keep every filled row reachable in a pane too short to fit them", () => {
      // Main fills 10 rows; only 4 fit, so the pane scrolls rather than hiding the rest. Unlike the
      // editor there's no trailing blank row, since the breakdown isn't edited in place.
      mockSize = { width: 600, height: paneFitting(4) };
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const tbody = container.querySelector("#composition-breakdown-table tbody")!;
      expect(tbody.querySelectorAll("tr")).toHaveLength(getLightRecipe(RecipeID.Main).length);
    });

    it("should display ingredient names in the ingredient rows", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const ingTable = within(container.querySelector("#composition-breakdown-table tbody")!);
      const lightRecipe = getLightRecipe(RecipeID.Main);
      for (const [name] of lightRecipe) {
        expect(ingTable.getByText(name)).toBeInTheDocument();
      }
    });
  });

  // ---- Composition Table ---------------------------------------------------------------------

  describe("Composition Table", () => {
    it("should render one header column per provided compKey", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const compKeys = [CompKey.MilkFat, CompKey.TotalFats, CompKey.MSNF];
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={compKeys}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers).toHaveLength(compKeys.length);
    });

    it("should render no header columns when compKeys is empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={[]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers).toHaveLength(0);
    });
  });

  // ---- Cell lines ------------------------------------------------------------------------------

  describe("Cell lines", () => {
    /** The `data-share` of each cell line in the breakdown's body */
    const lineShares = (container: HTMLElement) =>
      Array.from(
        container.querySelectorAll<HTMLElement>("#composition-breakdown-table tbody .cell-line"),
      ).map((line) => Number(line.dataset.share));

    it("should line each value by its share of its column's total", () => {
      const recipe = makeMockRecipeContext([RecipeID.Main]).recipes[0];
      const { container } = render(
        <CompositionBreakdown
          recipe={recipe}
          compKeys={[CompKey.TotalSolids]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const shares = lineShares(container);

      expect(shares.length).toBeGreaterThan(1);
      expect(shares.every((share) => share > 0 && share < 1)).toBe(true);
      expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 6);
    });

    it("should keep the lines when the units change", () => {
      const recipe = makeMockRecipeContext([RecipeID.Main]).recipes[0];
      const sharesFor = (qtyToggle: QtyToggle) => {
        const { container, unmount } = render(
          <CompositionBreakdown
            recipe={recipe}
            compKeys={[CompKey.TotalSolids]}
            qtyToggle={qtyToggle}
          />,
        );
        const shares = lineShares(container);
        unmount();
        return shares;
      };

      const grams = sharesFor(QtyToggle.Quantity);
      expect(sharesFor(QtyToggle.Composition)).toEqual(grams);
      expect(sharesFor(QtyToggle.Percentage)).toEqual(grams);
    });

    it("should leave negative values without lines and share out the positive ones", () => {
      const recipe = makeMockRecipeContext([RecipeID.Main]).recipes[0];
      const netPac = recipe.ingredientRows
        .filter((row) => row.ingredient && row.quantity)
        .map((row) => row.ingredient!.get_comp(CompKey.NetPAC));
      const { container } = render(
        <CompositionBreakdown
          recipe={recipe}
          compKeys={[CompKey.NetPAC]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const shares = lineShares(container);

      expect(netPac.some((value) => value < 0)).toBe(true);
      expect(shares).toHaveLength(netPac.filter((value) => value > 0).length);
      expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 6);
    });

    it("should leave the totals row without lines", () => {
      const recipe = makeMockRecipeContext([RecipeID.Main]).recipes[0];
      const { container } = render(
        <CompositionBreakdown
          recipe={recipe}
          compKeys={[CompKey.TotalSolids]}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      expect(container.querySelector("#composition-breakdown-table thead .cell-line")).toBeNull();
    });
  });

  // ---- Composition Values --------------------------------------------------------------------

  describe("Composition Values", () => {
    it("should show empty comp cells for rows with no ingredient data", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const cells = container.querySelectorAll(
        "#composition-breakdown-table tbody td[data-comp-key]",
      );
      cells.forEach((cell) => expect(cell.textContent).toBe(""));
    });

    it("should show non-empty values for a populated recipe", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );
      const cells = container.querySelectorAll(
        "#composition-breakdown-table tbody td[data-comp-key]",
      );
      const nonEmptyCells = Array.from(cells).filter((c) => c.textContent?.trim() !== "");
      expect(nonEmptyCells.length).toBeGreaterThan(0);
    });

    it("should display the correct Quantity-mode value for MilkFat of the first ingredient", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );

      const colIdx = getCompColumnIdx(container, CompKey.MilkFat);
      expect(colIdx).toBeGreaterThanOrEqual(0);

      const firstIngRow = container.querySelector(
        "#composition-breakdown-table tbody tr:first-child",
      )!;
      const cell = firstIngRow.querySelectorAll("td[data-comp-key]")[colIdx];

      const firstRow = recipeCtx.recipes[0].ingredientRows[0];
      const expected = applyQtyToggleAndFormat(
        firstRow.ingredient!.get_comp(CompKey.MilkFat),
        firstRow.quantity,
        recipeCtx.recipes[0].mixTotal,
        QtyToggle.Quantity,
        true,
      );
      expect(cell.textContent).toBe(expected);
    });

    it("should display the correct Composition-mode value for MilkFat of the first ingredient", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Composition}
        />,
      );

      const colIdx = getCompColumnIdx(container, CompKey.MilkFat);
      const firstIngRow = container.querySelector(
        "#composition-breakdown-table tbody tr:first-child",
      )!;
      const cell = firstIngRow.querySelectorAll("td[data-comp-key]")[colIdx];

      const firstRow = recipeCtx.recipes[0].ingredientRows[0];
      const expected = applyQtyToggleAndFormat(
        firstRow.ingredient!.get_comp(CompKey.MilkFat),
        firstRow.quantity,
        recipeCtx.recipes[0].mixTotal,
        QtyToggle.Composition,
        true,
      );
      expect(cell.textContent).toBe(expected);
    });

    it("should display the correct total-row value for MilkFat in Quantity mode", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(
        <CompositionBreakdown
          recipe={recipeCtx.recipes[0]}
          compKeys={getCompKeys()}
          qtyToggle={QtyToggle.Quantity}
        />,
      );

      const colIdx = getCompColumnIdx(container, CompKey.MilkFat);
      const totalRow = container.querySelector(
        "#composition-breakdown-table thead tr:nth-child(2)",
      )!;
      const cell = totalRow.querySelectorAll("td[data-comp-key]")[colIdx];

      const mixProps = recipeCtx.recipes[0].mixProperties;
      const mixTotal = recipeCtx.recipes[0].mixTotal;
      const expected = applyQtyToggleAndFormat(
        mixProps.get_comp(CompKey.MilkFat),
        mixTotal,
        mixTotal,
        QtyToggle.Quantity,
        true,
      );
      expect(cell.textContent).toBe(expected);
    });
  });
});

// ---------------------------------------------------------------------------
// CompositionBreakdownView (toolbar + bare)
// ---------------------------------------------------------------------------

describe("CompositionBreakdownView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  describe("Header Rendering", () => {
    it("should render a header named Breakdown, captioned with the default units", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Breakdown");
      expect(screen.getByTestId("panel-caption")).toHaveTextContent("grams in the mix");
    });

    it("should keep the properties filter and units in the gear, not the header", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(container.querySelector("#key-filter-select")).not.toBeInTheDocument();
      expect(container.querySelector("#qty-toggle-select")).not.toBeInTheDocument();

      const settings = openPanelSettings(container)!;
      expect(settings).toHaveTextContent("Properties");
      expect(settings).toHaveTextContent("Units");
      expect(settings.querySelector("#key-filter-select")).toBeInTheDocument();
      expect(settings.querySelector("#qty-toggle-select")).toBeInTheDocument();
    });

    it("should caption each units choice and mark the gear changed off the default", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();

      for (const toggle of [QtyToggle.Composition, QtyToggle.Percentage]) {
        await setQtyToggle(container, toggle);
        expect(screen.getByTestId("panel-caption")).toHaveTextContent(QTY_TOGGLE_CAPTIONS[toggle]);
        expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
      }
    });

    it("should render the underlying breakdown table", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const table = container.querySelector<HTMLElement>("#composition-breakdown-table")!;
      expect(table).toBeInTheDocument();
      expect(within(table).getByText("Ingredient")).toBeInTheDocument();
    });

    it("should render the toolbarPrefix at the start of the header", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          toolbarPrefix={<span data-testid="prefix" />}
        />,
      );
      expect(container.querySelector('[data-testid="prefix"]')).toBeInTheDocument();
    });
  });

  describe("QtyToggle Integration", () => {
    it("should default to QtyToggle.Quantity", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(getSelectedOptionLabel(container, "#qty-toggle-select")).toBe(
        QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity],
      );
    });

    it("should offer Composition, Quantity, and Percentage options", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const labels = await getSelectOptionLabels(container, "#qty-toggle-select");
      expect(labels).toContain(QTY_TOGGLE_SHORT_LABELS[QtyToggle.Composition]);
      expect(labels).toContain(QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity]);
      expect(labels).toContain(QTY_TOGGLE_SHORT_LABELS[QtyToggle.Percentage]);
    });

    it("should update ingredient qty cells when toggled to Percentage", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);

      const getQtyCells = () =>
        Array.from(
          container.querySelectorAll(
            "#composition-breakdown-table tbody td.comp-val:not([data-comp-key])",
          ),
        ).map((td) => td.textContent);

      const quantityValues = getQtyCells();
      await setQtyToggle(container, QtyToggle.Percentage);
      expect(getQtyCells()).not.toEqual(quantityValues);
    });

    it("should update composition cells when toggled from Quantity to Composition", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      await setKeyFilterSelect(container, KeyFilter.All);

      const getCompCells = () =>
        Array.from(
          container.querySelectorAll("#composition-breakdown-table tbody td[data-comp-key]"),
        ).map((td) => td.textContent);

      const quantityValues = getCompCells();

      await setQtyToggle(container, QtyToggle.Composition);
      expect(getCompCells()).not.toEqual(quantityValues);
    });
  });

  describe("KeyFilter Integration", () => {
    it("should default to KeyFilter.Active", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.Active);
    });

    it("should support Active, All, and Custom but not Auto", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const labels = await getSelectOptionLabels(container, "#key-filter-select");
      expect(labels).toEqual([KeyFilter.Active, KeyFilter.All, KeyFilter.Custom]);
    });

    it("should show no composition columns by default when the recipe is empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers).toHaveLength(0);
    });

    it("should show non-zero composition columns by default for a populated recipe", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers.length).toBeGreaterThan(0);
      const headerTexts = Array.from(headers).map((th) => th.textContent);
      expect(headerTexts).toContain(comp_key_as_med_str(CompKey.MilkFat));
    });

    it("should show all comp key columns when KeyFilter is All", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      await setKeyFilterSelect(container, KeyFilter.All);
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers).toHaveLength(getCompKeys().length);
    });

    it("should show no columns with Active filter when the recipe is empty", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      await setKeyFilterSelect(container, KeyFilter.Active);
      const headers = container.querySelectorAll(
        "#composition-breakdown-table thead tr:first-child th[data-comp-key]",
      );
      expect(headers).toHaveLength(0);
    });
  });

  describe("Recipe Selection", () => {
    /** The `RecipeSelect` in the view's settings, opened with the gear, or `null` without one */
    const recipeSelectIn = (container: HTMLElement) =>
      openPanelSettings(container)!.querySelector("#recipe-selection");

    it("should not show RecipeSelect when only the main recipe is visible", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(recipeSelectIn(container)).not.toBeInTheDocument();
    });

    it("should show RecipeSelect first in the settings when a reference is present", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(container.querySelector("#recipe-selection")).not.toBeInTheDocument();

      const settings = openPanelSettings(container)!;
      expect(settings.firstElementChild!.firstElementChild).toHaveTextContent("Recipe");
      expect(settings.querySelector("#recipe-selection")).toBeInTheDocument();
    });

    it("should caption the reference shown and mark the gear changed", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();

      await setRecipeSelect(container, RecipeID.RefA);
      expect(screen.getByTestId("panel-caption")).toHaveTextContent("Ref A, grams in the mix");
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
    });

    it("should list non-empty recipe names in RecipeSelect", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefA]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const options = await getSelectOptionLabels(container, "#recipe-selection");
      expect(options).toContain("Recipe");
      expect(options).toContain("Ref A");
      expect(options).not.toContain("Ref B");
    });

    it("if shown, RecipeSelect should list the main recipe even if empty", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefB]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);
      const options = await getSelectOptionLabels(container, "#recipe-selection");
      expect(options).toContain("Recipe");
      expect(options).not.toContain("Ref A");
      expect(options).toContain("Ref B");
    });

    it("should update the displayed total when switching to a different recipe", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA]);
      const { container } = render(<CompositionBreakdownView recipes={recipeCtx.recipes} />);

      const totalQtyCell = () =>
        container.querySelector(
          "#composition-breakdown-table thead tr:nth-child(2) td.comp-val:not([data-comp-key])",
        )!;
      expect(totalQtyCell().textContent).toBe("");

      await setRecipeSelect(container, RecipeID.RefA);
      expect(totalQtyCell().textContent).toBe("603");
    });

    it("should keep RecipeSelect visible when the selected reference recipe is cleared", async () => {
      const populatedCtx = makeMockRecipeContext([RecipeID.RefA]);
      const { container, rerender } = render(
        <CompositionBreakdownView recipes={populatedCtx.recipes} />,
      );

      await setRecipeSelect(container, RecipeID.RefA);

      const clearedCtx = makeMockRecipeContext([]);
      act(() => rerender(<CompositionBreakdownView recipes={clearedCtx.recipes} />));

      expect(recipeSelectIn(container)).toBeInTheDocument();
    });

    it("should hide RecipeSelect after switching to main recipe when the reference is empty", async () => {
      const populatedCtx = makeMockRecipeContext([RecipeID.RefA]);
      const { container, rerender } = render(
        <CompositionBreakdownView recipes={populatedCtx.recipes} />,
      );

      await setRecipeSelect(container, RecipeID.RefA);

      const clearedCtx = makeMockRecipeContext([]);
      act(() => rerender(<CompositionBreakdownView recipes={clearedCtx.recipes} />));

      await setRecipeSelect(container, RecipeID.Main);

      expect(recipeSelectIn(container)).not.toBeInTheDocument();
    });
  });

  // ---- Recipe slot retention --------------------------------------------------------------

  describe("Recipe slot retention", () => {
    beforeEach(() => {
      localStorage.clear();
    });

    const view = (recipeCtx: ReturnType<typeof makeMockRecipeContext>) => (
      <CompositionBreakdownView
        recipes={recipeCtx.recipes}
        persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
      />
    );

    it("keeps the selected recipe when left and returned to", async () => {
      const { container, leaveAndReturn } = renderWithRetainedState(
        view(makeMockRecipeContext([RecipeID.RefA])),
      );
      await setRecipeSelect(container, RecipeID.RefA);

      leaveAndReturn();

      expect(getSelectedOptionLabel(container, "#recipe-selection")).toBe("Ref A");
    });

    it("starts on the main recipe again after a reload", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA]);
      const first = renderWithRetainedState(view(recipeCtx));
      await setRecipeSelect(first.container, RecipeID.RefA);
      first.unmount();

      const second = renderWithRetainedState(view(recipeCtx));

      expect(getSelectedOptionLabel(second.container, "#recipe-selection")).toBe("Recipe");
    });

    it("is held in memory only, never in localStorage", async () => {
      const { container } = renderWithRetainedState(view(makeMockRecipeContext([RecipeID.RefA])));
      await setRecipeSelect(container, RecipeID.RefA);

      expect(Object.keys(localStorage).some((key) => key.endsWith(":recipeIdx"))).toBe(false);
    });
  });

  // ---- Select persistence -----------------------------------------------------------------

  describe("Select persistence", () => {
    const QTY_KEY = `${STORAGE_KEYS.compositionBreakdownPanelView}:qty`;
    const FILTER_KEY = `${STORAGE_KEYS.compositionBreakdownPanelView}:filter`;

    beforeEach(() => {
      localStorage.clear();
    });

    it("writes the QtyToggle leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
        />,
      );
      await act(async () => {});

      await setQtyToggle(container, QtyToggle.Percentage);
      await act(async () => {});

      expect(localStorage.getItem(QTY_KEY)).toBe(JSON.stringify(QtyToggle.Percentage));
    });

    it("restores the QtyToggle value on remount", async () => {
      localStorage.setItem(QTY_KEY, JSON.stringify(QtyToggle.Percentage));
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
        />,
      );
      await act(async () => {});

      expect(localStorage.getItem(QTY_KEY)).toBe(JSON.stringify(QtyToggle.Percentage));
      expect(getSelectedOptionLabel(container, "#qty-toggle-select")).toBe(
        QTY_TOGGLE_SHORT_LABELS[QtyToggle.Percentage],
      );
    });

    it("writes the KeyFilter leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
        />,
      );
      await act(async () => {});

      await setKeyFilterSelect(container, KeyFilter.All);
      await act(async () => {});

      expect(localStorage.getItem(FILTER_KEY)).toBe(JSON.stringify(KeyFilter.All));
    });

    it("restores the KeyFilter value on remount", async () => {
      localStorage.setItem(FILTER_KEY, JSON.stringify(KeyFilter.All));
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
        />,
      );
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.All);
    });

    it("falls back to KeyFilter.Active when the stored filter is Auto", async () => {
      localStorage.setItem(FILTER_KEY, JSON.stringify(KeyFilter.Auto));
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <CompositionBreakdownView
          recipes={recipeCtx.recipes}
          persistKey={STORAGE_KEYS.compositionBreakdownPanelView}
        />,
      );
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.Active);
    });
  });
});

describe("CompositionBreakdown category dots", () => {
  afterEach(() => {
    cleanup();
  });

  it("should mark each ingredient row with its category, and leave empty rows unmarked", () => {
    const recipe = makeMockRecipeContext([RecipeID.Main]).recipes[0];
    const { container } = render(
      <CompositionBreakdown recipe={recipe} compKeys={[]} qtyToggle={QtyToggle.Quantity} />,
    );
    const rows = container.querySelectorAll("#composition-breakdown-table tbody tr");

    recipe.ingredientRows.slice(0, rows.length).forEach((row, idx) => {
      const dot = rows[idx].querySelector("td span[aria-hidden]")!;
      if (row.ingredient) {
        expect(dot).toHaveAttribute("data-category", ingredientCategory(row.ingredient));
      } else {
        expect(dot).toHaveClass("invisible");
      }
    });
    expect(recipe.ingredientRows.some((row) => row.ingredient)).toBe(true);
  });
});
