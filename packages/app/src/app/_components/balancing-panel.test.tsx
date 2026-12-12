import "@testing-library/jest-dom/vitest";

import { useState, type ComponentProps } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { BalancingPanel as BalancingPanelBase } from "@/app/_components/balancing-panel";
import { type TargetsMap } from "@/app/_elements/balancing/balancing";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";

import { PropKey } from "@workspace/sci-cream";

import { makeMockRecipeContext } from "@/__tests__/unit/util";
import { RecipeID } from "@/__tests__/assets";
import { WASM_BRIDGE } from "@/__tests__/util";

const MSNF = PropKey.MSNF;
const TOTAL_SOLIDS = PropKey.TotalSolids;
const SERVING_TEMP = PropKey.ServingTemp;

type BalancingPanelProps = ComponentProps<typeof BalancingPanelBase>;

/**
 * {@link BalancingPanelBase} with the state the calculator page owns for it, unless passed:
 * the targets, persisted under their storage key, and auto-balance, off.
 */
function BalancingPanel(
  props: Omit<BalancingPanelProps, "targetsState" | "autoBalanceState"> &
    Partial<Pick<BalancingPanelProps, "targetsState" | "autoBalanceState">>,
) {
  const targetsState = usePersistedState<TargetsMap>(STORAGE_KEYS.balancingTargets, {});
  const autoBalanceState = useState(false);
  return (
    <BalancingPanelBase
      targetsState={targetsState}
      autoBalanceState={autoBalanceState}
      {...props}
    />
  );
}

describe("BalancingPanel", () => {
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
      const { container } = render(<BalancingPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector("#balancing-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<BalancingPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const recipeCtx = makeMockRecipeContext([]);
      const { container } = render(<BalancingPanel recipes={recipeCtx.recipes} />);
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });

    it("should render the underlying balancing view", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<BalancingPanel recipes={recipeCtx.recipes} />);
      // At least the TOTAL_SOLIDS card from the default selection should be visible
      expect(screen.getByTestId(`balancing-row-${String(TOTAL_SOLIDS)}`)).toBeInTheDocument();
      expect(screen.getByTestId(`balancing-row-${String(SERVING_TEMP)}`)).toBeInTheDocument();
    });
  });

  // ---- Slot Filtering -------------------------------------------------------------------------

  describe("Slot Filtering", () => {
    it("should show no ref rows when all references are empty", () => {
      const recipeCtx = makeMockRecipeContext([]);
      render(<BalancingPanel recipes={recipeCtx.recipes} />);
      expect(
        screen.queryByTestId(`balancing-row-${String(MSNF)}-ref-Ref A`),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId(`balancing-row-${String(MSNF)}-ref-Ref B`),
      ).not.toBeInTheDocument();
    });

    it("should show only non-empty reference rows", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefB]);
      render(<BalancingPanel recipes={recipeCtx.recipes} />);

      const refB = screen.getByTestId(`balancing-row-${String(MSNF)}-ref-Ref B`);
      expect(refB).toBeInTheDocument();
      expect(refB).toBeVisible();

      // Ref A is empty, so it gets no column
      expect(
        screen.queryByTestId(`balancing-row-${String(MSNF)}-ref-Ref A`),
      ).not.toBeInTheDocument();
    });

    it("should show both reference rows when both are populated", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.RefA, RecipeID.RefB]);
      render(<BalancingPanel recipes={recipeCtx.recipes} />);

      const refA = screen.getByTestId(`balancing-row-${String(MSNF)}-ref-Ref A`);
      expect(refA).toBeInTheDocument();
      expect(refA).toBeVisible();

      const refB = screen.getByTestId(`balancing-row-${String(MSNF)}-ref-Ref B`);
      expect(refB).toBeInTheDocument();
      expect(refB).toBeVisible();
    });
  });

  // ---- Balance Wiring -------------------------------------------------------------------------

  describe("Balance Wiring", () => {
    it("hides the Balance button when wiring props are omitted", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(<BalancingPanel recipes={recipeCtx.recipes} />);
      expect(screen.queryByTestId("balancing-balance-button")).not.toBeInTheDocument();
    });

    it("forwards wasmBridge and onApplyBalancedMain so the Balance button renders", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(
        <BalancingPanel
          recipes={recipeCtx.recipes}
          wasmBridge={WASM_BRIDGE}
          onApplyBalancedMain={vi.fn()}
        />,
      );
      expect(screen.getByTestId("balancing-balance-button")).toBeInTheDocument();
    });

    it("invokes the parent-supplied onApplyBalancedMain when Balance is clicked", () => {
      localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [MSNF]: 10 }));
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      const onApply = vi.fn();
      render(
        <BalancingPanel
          recipes={recipeCtx.recipes}
          wasmBridge={WASM_BRIDGE}
          onApplyBalancedMain={onApply}
        />,
      );
      fireEvent.click(screen.getByTestId("balancing-balance-button"));
      expect(onApply).toHaveBeenCalledTimes(1);
    });
  });

  // ---- Targets Wiring -------------------------------------------------------------------------

  describe("Targets Wiring", () => {
    it("forwards targetsState so the view renders the caller-owned targets", () => {
      const recipeCtx = makeMockRecipeContext([RecipeID.Main]);
      render(
        <BalancingPanel recipes={recipeCtx.recipes} targetsState={[{ [MSNF]: 7.5 }, vi.fn()]} />,
      );
      const input = screen.getByTestId(`balancing-row-${String(MSNF)}-target`) as HTMLInputElement;
      expect(input.value).toBe("7.5");
    });
  });
});
