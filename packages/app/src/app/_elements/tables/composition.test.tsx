import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { getSelectedOptionLabel, openPanelSettings, selectOption } from "@/__tests__/unit/select";

import { CompositionTable, CompositionView } from "@/app/_elements/tables/composition";
import { getCompKeys } from "@/app/_elements/tables/composition-breakdown";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { formatCompositionValue } from "@/lib/comp-value-format";

import { CompKey, Composition, comp_key_as_med_str } from "@workspace/sci-cream";

import { WASM_BRIDGE } from "@/__tests__/util";

/** Returns the composition of a known embedded ingredient (Whole Milk via alias) */
function getWholeMilkComposition(): Composition {
  return WASM_BRIDGE.get_ingredient_by_name("Whole Milk").composition;
}

const SAMPLE_COMP_KEYS: CompKey[] = [
  CompKey.MilkFat,
  CompKey.TotalFats,
  CompKey.MSNF,
  CompKey.TotalSolids,
  CompKey.Water,
  CompKey.TotalSugars,
];

// ---------------------------------------------------------------------------
// CompositionTable (bare)
// ---------------------------------------------------------------------------

describe("CompositionTable", () => {
  afterEach(() => {
    cleanup();
  });

  describe("Structure", () => {
    it("should render a <table> element", () => {
      const { container } = render(
        <CompositionTable composition={new Composition()} compKeys={SAMPLE_COMP_KEYS} />,
      );
      expect(container.querySelector("table")).toBeInTheDocument();
    });

    it('should show "Property" as the first column header', () => {
      render(<CompositionTable composition={new Composition()} compKeys={SAMPLE_COMP_KEYS} />);
      expect(screen.getByText("Property")).toBeInTheDocument();
    });

    it("should show a single value column header", () => {
      const { container } = render(
        <CompositionTable composition={new Composition()} compKeys={SAMPLE_COMP_KEYS} />,
      );
      expect(container.querySelectorAll("thead th")).toHaveLength(2);
    });
  });

  describe("Rows", () => {
    it("should render exactly one row per provided compKey", () => {
      const { container } = render(
        <CompositionTable composition={new Composition()} compKeys={SAMPLE_COMP_KEYS} />,
      );
      expect(container.querySelectorAll("tbody tr")).toHaveLength(SAMPLE_COMP_KEYS.length);
    });

    it("should display the comp_key_as_med_str label for each compKey", () => {
      render(<CompositionTable composition={new Composition()} compKeys={SAMPLE_COMP_KEYS} />);
      for (const compKey of SAMPLE_COMP_KEYS) {
        expect(screen.getByText(comp_key_as_med_str(compKey))).toBeInTheDocument();
      }
    });
  });

  describe("Open list", () => {
    it("should line a group row with its share of the ingredient", () => {
      const composition = WASM_BRIDGE.get_ingredient_by_name("Whole Milk").composition;
      const { container } = render(
        <CompositionTable
          composition={composition}
          compKeys={[CompKey.MilkSolids, CompKey.MilkFat]}
          rowMeta={[
            { depth: 0, isRollup: true },
            { depth: 1, isRollup: false },
          ]}
        />,
      );
      const rows = container.querySelectorAll("tbody tr");
      const share = composition.get(CompKey.MilkSolids) / 100;

      expect(rows[0].querySelector(".share-line")).toHaveAttribute("data-share", String(share));
      expect(rows[1].querySelector(".share-line")).toBeNull();
    });

    it("should put the Property header over the names when grouped, centered when flat", () => {
      const grouped = render(
        <CompositionTable
          composition={new Composition()}
          compKeys={[CompKey.MilkSolids]}
          rowMeta={[{ depth: 0, isRollup: true }]}
        />,
      );
      expect(grouped.getByRole("columnheader", { name: "Property" })).toHaveClass("text-left");
      cleanup();
      render(<CompositionTable composition={new Composition()} compKeys={[CompKey.MilkSolids]} />);
      expect(screen.getByRole("columnheader", { name: "Property" })).not.toHaveClass("text-left");
    });
  });

  describe("Cell Values", () => {
    it("should display non-empty formatted values for a non-empty composition", () => {
      const composition = getWholeMilkComposition();
      const { container } = render(
        <CompositionTable composition={composition} compKeys={SAMPLE_COMP_KEYS} />,
      );
      const valueCells = container.querySelectorAll("td.comp-val");
      const nonEmpty = Array.from(valueCells).filter(
        (cell) => cell.textContent.trim() !== "" && cell.textContent.trim() !== "-",
      );
      expect(nonEmpty.length).toBeGreaterThan(0);
    });

    it("should format each value with formatCompositionValue (g/100g)", () => {
      const composition = getWholeMilkComposition();
      render(<CompositionTable composition={composition} compKeys={SAMPLE_COMP_KEYS} />);

      const totalFats = CompKey.TotalFats;
      const expected = formatCompositionValue(composition.get(totalFats)).trim();
      const row = screen.getByText(comp_key_as_med_str(totalFats)).closest("tr")!;
      const cell = row.querySelector("td.comp-val");
      expect(cell?.textContent?.trim()).toBe(expected);
    });

    it("should render zero composition values as empty cells", () => {
      const composition = new Composition();
      render(<CompositionTable composition={composition} compKeys={SAMPLE_COMP_KEYS} />);

      // Default-constructed Composition has Water = 100 and all other quantity values = 0; expect
      // the zero ones to render as empty strings, and the non-zero ones to be formatted.
      SAMPLE_COMP_KEYS.forEach((compKey) => {
        const v = composition.get(compKey);
        const row = screen.getByText(comp_key_as_med_str(compKey)).closest("tr")!;
        const cell = row.querySelector("td.comp-val");
        expect(cell?.textContent?.trim()).toBe(v === 0 ? "" : formatCompositionValue(v).trim());
      });
    });
  });
});

// ---------------------------------------------------------------------------
// CompositionView (toolbar + bare)
// ---------------------------------------------------------------------------

describe("CompositionView", () => {
  afterEach(() => {
    cleanup();
  });

  describe("Header Rendering", () => {
    it("should render a header named Composition, with no caption", () => {
      render(<CompositionView composition={new Composition()} />);
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Composition");
      expect(screen.queryByTestId("panel-caption")).not.toBeInTheDocument();
    });

    it("should keep KeyFilterSelect in the gear, not the header", () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      expect(container.querySelector("#key-filter-select")).not.toBeInTheDocument();
      expect(openPanelSettings(container)!.querySelector("#key-filter-select")).toBeInTheDocument();
    });

    it("should NOT render QtyToggleSelect (single ingredient has no recipe context)", () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      expect(openPanelSettings(container)!.querySelector("#qty-toggle-select")).toBeNull();
    });

    it("should mark the gear changed once the filter moves off Active", async () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();
      await selectOption(container, "#key-filter-select", KeyFilter.All);
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
    });

    it("should render the underlying table", () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      expect(container.querySelector("table")).toBeInTheDocument();
    });

    it("should render the toolbarPrefix at the start of the header", () => {
      const { container } = render(
        <CompositionView
          composition={new Composition()}
          toolbarPrefix={<span data-testid="prefix" />}
        />,
      );
      expect(container.querySelector('[data-testid="prefix"]')).toBeInTheDocument();
    });
  });

  describe("Rows", () => {
    it("should display comp key labels using comp_key_as_med_str", () => {
      render(<CompositionView composition={new Composition()} />);
      const waterLabel = comp_key_as_med_str(CompKey.Water);
      expect(screen.getByText(waterLabel)).toBeInTheDocument();
    });
  });

  describe("KeyFilter Integration", () => {
    it("should default to KeyFilter.Active", () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.Active);
    });

    it("should show all comp keys when filter is set to All", async () => {
      const { container } = render(<CompositionView composition={new Composition()} />);
      await selectOption(container, "#key-filter-select", KeyFilter.All);
      expect(container.querySelectorAll("tbody tr")).toHaveLength(getCompKeys().length);
    });

    it("should show fewer rows than All when some keys are zero", async () => {
      const composition = getWholeMilkComposition();
      const { container } = render(<CompositionView composition={composition} />);

      await selectOption(container, "#key-filter-select", KeyFilter.All);
      const allRowCount = container.querySelectorAll("tbody tr").length;

      await selectOption(container, "#key-filter-select", KeyFilter.Active);
      const activeRowCount = container.querySelectorAll("tbody tr").length;

      expect(activeRowCount).toBeGreaterThan(0);
      expect(activeRowCount).toBeLessThan(allRowCount);
    });
  });
});
