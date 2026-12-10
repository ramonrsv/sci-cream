import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { WatchersPanel } from "@/app/_components/watchers-panel";
import { STORAGE_KEYS } from "@/lib/storage-keys";

import { PropKey } from "@workspace/sci-cream";

import { ICE_CREAM_RANGES, makeMockRecipeContext } from "@/__tests__/unit/util";
import { RecipeID } from "@/__tests__/assets";
import { WASM_BRIDGE } from "@/__tests__/util";

const MSNF = PropKey.MSNF;
const TOTAL_SOLIDS = PropKey.TotalSolids;
const SERVING_TEMP = PropKey.ServingTemp;

describe("WatchersPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  // ---- Panel Chrome ---------------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector("#watchers-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(
        <WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />,
      );
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });

    it("should render the underlying watchers view", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      // At least the TOTAL_SOLIDS card from the default selection should be visible
      expect(screen.getByTestId(`watcher-card-${String(TOTAL_SOLIDS)}`)).toBeInTheDocument();
      expect(screen.getByTestId(`watcher-card-${String(SERVING_TEMP)}`)).toBeInTheDocument();
    });
  });

  // ---- Slot Filtering -------------------------------------------------------------------------

  describe("Slot Filtering", () => {
    it("should show no ref rows when all references are empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      expect(
        screen.queryByTestId(`watcher-card-${String(MSNF)}-ref-Ref A`),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId(`watcher-card-${String(MSNF)}-ref-Ref B`),
      ).not.toBeInTheDocument();
    });

    it("should show only non-empty reference rows", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefB]);
      render(<WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);

      const refB = screen.getByTestId(`watcher-card-${String(MSNF)}-ref-Ref B`);
      expect(refB).toBeInTheDocument();
      expect(refB).toBeVisible();

      // Ref A is empty, so it should be hidden (but still present in the DOM for layout stability)
      const refA = screen.queryByTestId(`watcher-card-${String(MSNF)}-ref-Ref A`);
      expect(refA).toBeInTheDocument();
      expect(refA).not.toBeVisible();
    });

    it("should show both reference rows when both are populated", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA, RecipeID.RefB]);
      render(<WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);

      const refA = screen.getByTestId(`watcher-card-${String(MSNF)}-ref-Ref A`);
      expect(refA).toBeInTheDocument();
      expect(refA).toBeVisible();

      const refB = screen.getByTestId(`watcher-card-${String(MSNF)}-ref-Ref B`);
      expect(refB).toBeInTheDocument();
      expect(refB).toBeVisible();
    });
  });

  // ---- Balance Wiring -------------------------------------------------------------------------

  describe("Balance Wiring", () => {
    it("hides the Balance button when wiring props are omitted", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<WatchersPanel recipes={recipeCtx.recipes} ranges={ICE_CREAM_RANGES} />);
      expect(screen.queryByTestId("watchers-balance-button")).not.toBeInTheDocument();
    });

    it("forwards wasmBridge and onApplyBalancedMain so the Balance button renders", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(
        <WatchersPanel
          recipes={recipeCtx.recipes}
          ranges={ICE_CREAM_RANGES}
          wasmBridge={WASM_BRIDGE}
          onApplyBalancedMain={vi.fn()}
        />,
      );
      expect(screen.getByTestId("watchers-balance-button")).toBeInTheDocument();
    });

    it("invokes the parent-supplied onApplyBalancedMain when Balance is clicked", () => {
      localStorage.setItem(STORAGE_KEYS.watcherTargets, JSON.stringify({ [MSNF]: 10 }));
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const onApply = vi.fn();
      render(
        <WatchersPanel
          recipes={recipeCtx.recipes}
          ranges={ICE_CREAM_RANGES}
          wasmBridge={WASM_BRIDGE}
          onApplyBalancedMain={onApply}
        />,
      );
      fireEvent.click(screen.getByTestId("watchers-balance-button"));
      expect(onApply).toHaveBeenCalledTimes(1);
    });
  });

  // ---- Targets Wiring -------------------------------------------------------------------------

  describe("Targets Wiring", () => {
    it("forwards targetsState so the view renders the caller-owned targets", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(
        <WatchersPanel
          recipes={recipeCtx.recipes}
          ranges={ICE_CREAM_RANGES}
          targetsState={[{ [MSNF]: 7.5 }, vi.fn()]}
        />,
      );
      const input = screen.getByTestId(`watcher-card-${String(MSNF)}-target`) as HTMLInputElement;
      expect(input.value).toBe("7.5");
    });
  });
});
