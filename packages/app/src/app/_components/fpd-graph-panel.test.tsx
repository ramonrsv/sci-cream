"use client";

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";

import { FpdGraphPanel } from "@/app/_components/fpd-graph-panel";
import { readFreezingCurves, scoopableRange } from "@/lib/sci-cream/freezing-curves";
import { getLocalStorage, setLocalStorage } from "@/lib/local-storage";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { CategoryColor, getCssColor } from "@/lib/styles/colors";
import { formatTemp } from "@/lib/temperature";

import { RecipeID } from "@/__tests__/assets";
import { makeMockRecipeContext } from "@/__tests__/unit/util";

const chart = () => screen.getByTestId("freezing-curves-chart");
const rows = () =>
  [
    ...screen
      .getByTestId("freezing-curves-table")
      .querySelectorAll('tbody tr[data-testid^="freezing-curves-row-"]'),
  ].map((row) => row.getAttribute("data-testid"));

describe("FpdGraphPanel", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  // ---- Panel Chrome ---------------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id and the grid-component class", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector("#fpd-graph-panel")).toHaveClass("grid-component");
    });

    it("should name the panel Freezing Curves in the shared header, with a drag handle and no gear", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const header = screen.getByTestId("panel-header");
      expect(header).toContainElement(container.querySelector(".drag-handle"));
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Freezing Curves");
      expect(screen.queryByTestId("panel-settings-button")).not.toBeInTheDocument();
    });

    it("should caption the main recipe's scoopable range", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const main = recipeCtx.recipes[0];
      const { warm, cold } = scoopableRange(readFreezingCurves(main.mixProperties));
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("panel-caption")).toHaveTextContent(
        `${main.name || main.id} is scoopable from ${formatTemp(warm)} to ${formatTemp(cold)}`,
      );
    });

    it("should leave out the caption for an empty recipe, which has no scoopable range", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.queryByTestId("panel-caption")).not.toBeInTheDocument();
    });
  });

  // ---- Range ----------------------------------------------------------------------------------

  describe("Range", () => {
    /** The chart's first percent tick: 40 when focused on serving, 0 for the full curves */
    const firstPercentTick = () =>
      [...chart().querySelectorAll("text")].find(
        (t) => t.textContent === "0" || t.textContent === "40",
      )?.textContent;

    it("should start on Focus, framed around serving", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("fpd-range-focus")).toHaveAttribute("aria-checked", "true");
      expect(firstPercentTick()).toBe("40");
      expect(chart()).not.toHaveTextContent("Starts freezing");
    });

    it("should show the whole curves on Full, and keep that choice", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      fireEvent.click(screen.getByTestId("fpd-range-full"));

      expect(screen.getByTestId("fpd-range-full")).toHaveAttribute("aria-checked", "true");
      expect(firstPercentTick()).toBe("0");
      expect(chart()).toHaveTextContent("Starts freezing");
      await waitFor(() => expect(getLocalStorage(STORAGE_KEYS.fpdGraphPanelRange)).toBe("full"));
    });

    it("should restore a kept choice, and ignore one it doesn't know", async () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      setLocalStorage(STORAGE_KEYS.fpdGraphPanelRange, "full");
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      await waitFor(() =>
        expect(screen.getByTestId("fpd-range-full")).toHaveAttribute("aria-checked", "true"),
      );
      cleanup();

      setLocalStorage(STORAGE_KEYS.fpdGraphPanelRange, "zoomed");
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("fpd-range-focus")).toHaveAttribute("aria-checked", "true");
    });
  });

  // ---- Serving Band ---------------------------------------------------------------------------

  describe("Serving Band", () => {
    const servingRange = { acceptable: { min: -18, max: -10 }, ideal: null };
    const servingLabel = () => chart().querySelector('[data-mark="serve-label"]');

    it("should shade the serving range it's given and grade the serving labels by it", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} servingRange={servingRange} />);
      expect(chart().querySelector('[data-mark="serving-band"]')).toBeInTheDocument();
      expect(servingLabel()).toHaveAttribute("data-status");
    });

    it("should show no band without a range", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(chart().querySelector('[data-mark="serving-band"]')).not.toBeInTheDocument();
      expect(servingLabel()).not.toHaveAttribute("data-status");
    });
  });

  // ---- Table ----------------------------------------------------------------------------------

  describe("Table", () => {
    it("should key the line styles in its first header cell", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const key = screen.getByTestId("freezing-curves-key");
      expect(key).toHaveTextContent("Hardness");
      expect(key).toHaveTextContent("Frozen water");
    });

    it("should read the recipes at the home freezer's -18°C, then where the chart points", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("freezing-curves-at")).toHaveTextContent("At -18.0°C");

      fireEvent.keyDown(chart(), { key: "ArrowUp" });
      expect(screen.getByTestId("freezing-curves-at")).toHaveTextContent("At -17.5°C");
      fireEvent.blur(chart());
      expect(screen.getByTestId("freezing-curves-at")).toHaveTextContent("At -18.0°C");
    });

    it("should give each recipe its serving temperature and its hardness at the readout", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const curves = readFreezingCurves(recipeCtx.recipes[0].mixProperties);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const row = screen.getByTestId(`freezing-curves-row-${RecipeID.Main}`);
      const cells = within(row).getAllByRole("cell");
      expect(cells[2]).toHaveTextContent(curves.hardness[75].toFixed(1));
      expect(cells[3]).toHaveTextContent(/^\d+% (soft|scoopable|hard)\d+% of mix is ice$/);
    });
  });

  describe("Narrow panel", () => {
    // jsdom applies no container queries, so these check the classes that swap the two layouts
    it("should show the readout's column only where the panel has room for it", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(screen.getByTestId("freezing-curves-table").parentElement).toHaveClass("@container");
      expect(screen.getByTestId("freezing-curves-at")).toHaveClass("hidden", "@sm:table-cell");
      const row = screen.getByTestId(`freezing-curves-row-${RecipeID.Main}`);
      expect(within(row).getAllByRole("cell")[3]).toHaveClass("hidden", "@sm:table-cell");
    });

    it("should otherwise give each recipe's reading a line of its own, under its row", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefB]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const body = screen.getByTestId("freezing-curves-table").querySelector("tbody")!;
      expect([...body.children].map((row) => row.getAttribute("data-testid"))).toEqual([
        `freezing-curves-row-${RecipeID.Main}`,
        `freezing-curves-at-row-${RecipeID.Main}`,
        `freezing-curves-row-${RecipeID.RefB}`,
        `freezing-curves-at-row-${RecipeID.RefB}`,
      ]);
      const line = screen.getByTestId(`freezing-curves-at-row-${RecipeID.Main}`);
      expect(line).toHaveClass("@sm:hidden");
      expect(line).toHaveTextContent(
        /^At -18\.0°C: \d+% (soft|scoopable|hard), \d+% of mix is ice$/,
      );
      expect(within(line).getByRole("cell")).toHaveAttribute("colspan", "4");
    });

    it("should follow the readout where the chart points", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      fireEvent.keyDown(chart(), { key: "ArrowUp" });
      expect(screen.getByTestId(`freezing-curves-at-row-${RecipeID.Main}`)).toHaveTextContent(
        /^At -17\.5°C: /,
      );
    });
  });

  describe("Empty recipe", () => {
    it("should leave an empty recipe's readings blank rather than at 0°C", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      const row = screen.getByTestId(`freezing-curves-row-${RecipeID.Main}`);
      expect(
        within(row)
          .getAllByRole("cell")
          .map((cell) => cell.textContent),
      ).toEqual(["–", "–", "–", "–"]);
      expect(screen.getByTestId(`freezing-curves-at-row-${RecipeID.Main}`)).toHaveTextContent(
        "At -18.0°C: –",
      );
    });
  });

  // ---- Slot Filtering -------------------------------------------------------------------------

  describe("Slot Filtering", () => {
    it("should exclude empty reference recipes", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(rows()).toEqual([`freezing-curves-row-${RecipeID.Main}`]);
      expect(chart().querySelectorAll("[data-series]")).toHaveLength(1);
    });

    it("should include only the non-empty reference, in its own slot's color", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main, RecipeID.RefB]);
      render(<FpdGraphPanel recipes={recipeCtx.recipes} />);
      expect(rows()).toEqual([
        `freezing-curves-row-${RecipeID.Main}`,
        `freezing-curves-row-${RecipeID.RefB}`,
      ]);
      // Ref B keeps the third color with Ref A empty, so a recipe's color doesn't hop with others
      expect(chart().querySelector(`[data-series="${RecipeID.RefB}"]`)).toHaveAttribute(
        "stroke",
        getCssColor(CategoryColor.Pink),
      );
      expect(chart().querySelector(`[data-series="${RecipeID.Main}"]`)).toHaveAttribute(
        "stroke",
        getCssColor(CategoryColor.Blue),
      );
    });
  });
});
