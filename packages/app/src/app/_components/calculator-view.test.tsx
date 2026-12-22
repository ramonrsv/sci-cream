import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { CalculatorView } from "./calculator-view";
import { LAYOUT_EDIT_HINT } from "@/app/_elements/layout-edit-controls";

import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { renderWithRetainedState } from "@/__tests__/unit/retained-state";
import { getCheckedRecipeSlotLabel, selectRecipeSlot } from "@/__tests__/unit/util";

import { PropKey } from "@workspace/sci-cream";

// ---------------------------------------------------------------------------
// Test helpers, mocks, and setup
// ---------------------------------------------------------------------------

const matchMediaMock = vi
  .fn()
  .mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

vi.stubGlobal("matchMedia", matchMediaMock);

vi.mock("@workspace/sci-cream", async () => {
  const actual =
    await vi.importActual<typeof import("@workspace/sci-cream")>("@workspace/sci-cream");

  return {
    ...actual,
    new_ingredient_database_seeded_from_embedded_data: vi.fn(() =>
      actual.new_ingredient_database_seeded_from_embedded_data(),
    ),
  };
});

vi.mock("@/lib/data/ingredients", () => ({
  fetchUserIngredientSpecByName: vi.fn(() => Promise.resolve(undefined)),
  fetchAllUserIngredientSpecs: vi.fn(() => Promise.resolve([])),
}));

// `tables/recipe` is in this tree and imports the saved-recipe actions. Stubbing them draws the
// boundary Next.js would around a `"use server"` module; the runner otherwise loads NextAuth.
vi.mock("@/lib/data/recipes", () => ({
  createUserRecipe: vi.fn(),
  createUserRecipeVersion: vi.fn(),
  renameUserRecipe: vi.fn(),
  updateUserRecipeVersion: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
}));

/** Whether the header's Edit layout is on, as the mocked navbar context reports it */
let mockEditingLayout = false;

vi.mock("@/app/navbar", () => ({ useNavbarContext: () => ({ editingLayout: mockEditingLayout }) }));

// ---------------------------------------------------------------------------
// CalculatorView
// ---------------------------------------------------------------------------

describe("CalculatorView", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    setupVitestCanvasMock();
    localStorage.clear();
    mockEditingLayout = false;

    const { useSession } = await import("next-auth/react");
    vi.mocked(useSession).mockReturnValue({
      update: vi.fn(),
      data: null,
      status: "unauthenticated",
    });
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  it("should render one RecipeEditorPanel component", () => {
    const { container } = render(<CalculatorView />);
    expect(container.querySelectorAll("#recipe-editor-panel").length).toBe(1);
  });

  it("should render one PropertiesOverviewPanel component", () => {
    const { container } = render(<CalculatorView />);
    expect(container.querySelectorAll("#properties-overview-panel").length).toBe(1);
  });

  it("should render one PropertiesPanel component", () => {
    const { container } = render(<CalculatorView />);
    expect(container.querySelectorAll("#properties-panel").length).toBe(1);
  });

  it("should render one CompositionBreakdownPanel component", () => {
    const { container } = render(<CalculatorView />);
    expect(container.querySelectorAll("#composition-breakdown-panel").length).toBe(1);
  });

  // The WASM bridge seeding and user-spec pre-fetch now live in SessionResourcesProvider (shared
  // once per session), so those behaviors are covered in session-resources.test.tsx, not here.

  it("should initialize recipes with empty ingredient rows", () => {
    const { container } = render(<CalculatorView />);
    expect(container.querySelectorAll("input").length).toBeGreaterThan(0);
  });

  // ---------------------------------------------------------------------------
  // Recipe slot
  // ---------------------------------------------------------------------------

  describe("recipe slot", () => {
    const EDITOR = "#recipe-editor-panel";
    const recipeLabel = (container: HTMLElement) => getCheckedRecipeSlotLabel(container, EDITOR);

    it("defaults to slot 0 when none has been set for the editor", () => {
      const { container } = render(<CalculatorView />);
      expect(recipeLabel(container)).toBe("Recipe");
    });

    // What `useOpenCalculator` leaves in the retained store when a recipe is loaded into a slot
    it.each([
      [0, "Recipe"],
      [1, "Ref A"],
      [2, "Ref B"],
    ])("opens on slot %i when it was set for the editor beforehand", (slot, label) => {
      const store = new Map<string, unknown>([
        [recipeIdxKey(STORAGE_KEYS.recipeEditorPanel), slot],
      ]);

      const { container } = render(
        <RetainedStateContext value={store}>
          <CalculatorView />
        </RetainedStateContext>,
      );

      expect(recipeLabel(container)).toBe(label);
    });

    it("keeps the slot the user selected when the page is left and returned to", () => {
      const { container, leaveAndReturn } = renderWithRetainedState(<CalculatorView />);
      selectRecipeSlot(container, "Ref A", EDITOR);

      leaveAndReturn();

      expect(recipeLabel(container)).toBe("Ref A");
    });

    it("opens on the main recipe again after a reload", () => {
      const first = renderWithRetainedState(<CalculatorView />);
      selectRecipeSlot(first.container, "Ref A", EDITOR);
      first.unmount();

      const second = renderWithRetainedState(<CalculatorView />);

      expect(recipeLabel(second.container)).toBe("Recipe");
    });

    it("is held in memory only, never in localStorage", () => {
      const { container } = renderWithRetainedState(<CalculatorView />);
      selectRecipeSlot(container, "Ref A", EDITOR);

      expect(Object.keys(localStorage).some((key) => key.endsWith(":recipeIdx"))).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Balancing targets threading
  // ---------------------------------------------------------------------------

  describe("layout editing", () => {
    /** The wrapper of the recipe editor panel's grid item, which holds its resize handles */
    const recipeGridItem = () =>
      document.querySelector(".react-grid-item:has(#recipe-editor-panel)") as HTMLElement;

    it("keeps panels in place, with resize handles hidden and no hint, until editing", async () => {
      const { container } = render(<CalculatorView />);
      await act(async () => {});

      expect(container.firstElementChild).not.toHaveClass("layout-editing");
      // The grid still renders each handle, but hides it under `react-resizable-hide`
      expect(recipeGridItem()).toHaveClass("react-resizable-hide");
      expect(screen.queryByText(LAYOUT_EDIT_HINT)).toBeNull();
    });

    it("while editing, shows resize handles, marks the grid and says how to edit", async () => {
      mockEditingLayout = true;
      const { container } = render(<CalculatorView />);
      await act(async () => {});

      expect(container.firstElementChild).toHaveClass("layout-editing");
      expect(recipeGridItem()).not.toHaveClass("react-resizable-hide");
      expect(recipeGridItem().querySelector(".react-resizable-handle")).not.toBeNull();
      expect(screen.getByText(LAYOUT_EDIT_HINT)).toHaveAttribute("role", "status");
    });
  });

  describe("balancing targets", () => {
    // TotalSolids is unconditionally shown, so its balancing row exists even for empty recipes.
    const TOTAL_SOLIDS = PropKey.TotalSolids;
    const targetInput = () =>
      screen.getByTestId<HTMLInputElement>(`balancing-row-${String(TOTAL_SOLIDS)}-target`);

    it("hydrates stored targets into the balancing panel", async () => {
      localStorage.setItem(STORAGE_KEYS.balancingTargets, JSON.stringify({ [TOTAL_SOLIDS]: 30 }));
      render(<CalculatorView />);
      await act(async () => {});
      expect(targetInput().value).toBe("30");
    });

    it("persists balancing target edits to localStorage", async () => {
      render(<CalculatorView />);
      fireEvent.change(targetInput(), { target: { value: "12" } });
      await act(async () => {});
      const stored = JSON.parse(
        localStorage.getItem(STORAGE_KEYS.balancingTargets) ?? "{}",
      ) as Record<string, number>;
      expect(stored[TOTAL_SOLIDS]).toBe(12);
    });
  });
});
