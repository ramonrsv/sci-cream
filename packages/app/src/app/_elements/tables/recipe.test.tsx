import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type SetStateAction, useState, useEffect } from "react";
import { useSession } from "next-auth/react";

import { RECIPE_TOTAL_ROWS, TABLE_BODY_ROW_H_PX, TABLE_COL_HEADER_H_PX } from "@/lib/styles/sizes";
import {
  makeEmptyRecipeContext,
  type RecipeContext,
  RecipeContextState,
} from "@/lib/recipe/recipe";
import { makeWasmResourcesFromEmbeddedData, WasmResources } from "@/lib/resources/wasm";
import { useSessionResources, type SessionResources } from "@/lib/resources/session";
import {
  createUserRecipe,
  createUserRecipeVersion,
  renameUserRecipe,
  updateUserRecipeVersion,
} from "@/lib/data/recipes";
import { RecipeEditor, RecipeTable } from "@/app/_elements/tables/recipe";
import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";

import {
  Category,
  TsCategory,
  Ingredient,
  into_ingredient_from_spec,
  Composition,
} from "@workspace/sci-cream";

import { RecipeID, getLightRecipe } from "@/__tests__/assets";
import { renderWithRetainedState } from "@/__tests__/unit/retained-state";
import { getCheckedRecipeSlotLabel, makeMockRecipe, selectRecipeSlot } from "@/__tests__/unit/util";

vi.mock("@workspace/sci-cream", async () => {
  const actual = await vi.importActual("@workspace/sci-cream");
  return {
    ...actual,
    into_ingredient_from_spec: vi.fn((spec: { name?: string }) => {
      const ingredient = { name: spec.name || "Test Ingredient", composition: new Composition() };
      return ingredient;
    }),
  };
});

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
}));

vi.mock("@/lib/resources/session", () => ({ useSessionResources: vi.fn() }));

// Drive how many rows the editor renders by controlling the measured pane size. `null` (default)
// leaves it unmeasured, matching production's first paint and jsdom's missing `ResizeObserver`.
let mockSize: { width: number; height: number } | null = null;

vi.mock("@/lib/hooks/use-element-size", () => ({
  useElementSize: () => ({ ref: { current: null }, size: mockSize }),
}));

/** Pane height (px) that exactly fits `rows` body rows beneath the editor's head + totals row. */
function paneFitting(rows: number): number {
  return TABLE_COL_HEADER_H_PX + TABLE_BODY_ROW_H_PX + rows * TABLE_BODY_ROW_H_PX;
}

vi.mock("@/lib/data/recipes", () => ({
  createUserRecipe: vi
    .fn()
    .mockResolvedValue({
      ok: true,
      value: {
        recipeId: 42,
        version: { version: 1, recipe: [], createdAt: "2026-05-17T00:00:00.000Z" },
      },
    }),
  createUserRecipeVersion: vi
    .fn()
    .mockResolvedValue({
      ok: true,
      value: { version: 2, recipe: [], createdAt: "2026-05-17T00:00:00.000Z" },
    }),
  updateUserRecipeVersion: vi
    .fn()
    .mockResolvedValue({
      ok: true,
      value: { version: 1, recipe: [], createdAt: "2026-05-17T00:00:00.000Z" },
    }),
  renameUserRecipe: vi
    .fn()
    .mockResolvedValue({
      ok: true,
      value: { id: 42, name: "renamed", user: 1, createdAt: new Date() },
    }),
}));

// ---------------------------------------------------------------------------
// RecipeTable (bare, read-only)
// ---------------------------------------------------------------------------

describe("RecipeTable", () => {
  afterEach(() => {
    cleanup();
  });

  describe("Structure", () => {
    it("should render a <table> with the expected column headers", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { container } = render(<RecipeTable recipe={recipe} />);
      const headers = Array.from(container.querySelectorAll("thead tr:first-child th")).map(
        (th) => th.textContent,
      );
      expect(headers).toEqual(["Ingredient", "Qty (g)", "Qty (%)"]);
    });

    it("should render the totals row with the mix total in grams", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { container } = render(<RecipeTable recipe={recipe} />);
      const totalQtyCell = container.querySelector("thead tr:nth-child(2) td.comp-val")!;
      expect(totalQtyCell.textContent).toBe(recipe.mixTotal!.toFixed(0));
    });
  });

  describe("Row Filtering", () => {
    it("should render one row per non-empty ingredient row", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { container } = render(<RecipeTable recipe={recipe} />);
      const bodyRows = container.querySelectorAll("tbody tr");
      expect(bodyRows).toHaveLength(getLightRecipe(RecipeID.Main).length);
    });
  });

  describe("Cell Values", () => {
    it("should display ingredient name and quantity for each row", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { container } = render(<RecipeTable recipe={recipe} />);
      const bodyRows = Array.from(container.querySelectorAll("tbody tr"));
      const light = getLightRecipe(RecipeID.Main);
      bodyRows.forEach((row, idx) => {
        const cells = row.querySelectorAll("td");
        expect(cells[0].textContent).toBe(light[idx][0]);
        expect(cells[1].textContent?.trim()).toBe(String(light[idx][1]));
      });
    });
  });

  describe("Category dots", () => {
    /** Gives one ingredient of the main recipe a category, as a lookup by name would. */
    const categoryOf = (name: string) => (name === "Dextrose" ? Category.Sweetener : undefined);

    it("marks each name with the category ingredientCategory gives, or an empty dot", () => {
      const { container } = render(
        <RecipeTable recipe={makeMockRecipe(RecipeID.Main)} ingredientCategory={categoryOf} />,
      );
      const light = getLightRecipe(RecipeID.Main);
      container.querySelectorAll("tbody tr").forEach((row, idx) => {
        const cell = row.querySelector("td")!;
        const dot = cell.querySelector("span[aria-hidden]")!;
        if (light[idx][0] === "Dextrose") {
          expect(dot).toHaveAttribute("data-category", Category.Sweetener);
        } else {
          expect(dot).toHaveClass("invisible");
        }
        expect(cell.textContent).toBe(light[idx][0]);
      });
    });

    it("renders no dots without ingredientCategory", () => {
      const { container } = render(<RecipeTable recipe={makeMockRecipe(RecipeID.Main)} />);
      expect(container.querySelectorAll("tbody span[aria-hidden]")).toHaveLength(0);
    });
  });

  describe("Ingredient links", () => {
    /** Links one ingredient of the main recipe, as the view does for the built-in ones. */
    const hrefOf = (name: string) => (name === "Dextrose" ? "/ingredients/dextrose" : undefined);

    it("links the ingredients ingredientHref gives a destination, and no others", () => {
      render(<RecipeTable recipe={makeMockRecipe(RecipeID.Main)} ingredientHref={hrefOf} />);
      const links = screen.getAllByRole("link");
      expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
        ["Dextrose", "/ingredients/dextrose"],
      ]);
    });

    it("renders no link without ingredientHref", () => {
      render(<RecipeTable recipe={makeMockRecipe(RecipeID.Main)} />);
      expect(screen.queryAllByRole("link")).toHaveLength(0);
    });

    it("keeps the name as the cell's text and title, linked or not", () => {
      const { container } = render(
        <RecipeTable recipe={makeMockRecipe(RecipeID.Main)} ingredientHref={hrefOf} />,
      );
      const light = getLightRecipe(RecipeID.Main);
      container.querySelectorAll("tbody tr").forEach((row, idx) => {
        const cell = row.querySelector("td")!;
        expect(cell.textContent).toBe(light[idx][0]);
        expect(cell).toHaveAttribute("title", light[idx][0]);
      });
    });

    it("opens a link in place, or in a new tab with linksInNewTab", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { rerender } = render(<RecipeTable recipe={recipe} ingredientHref={hrefOf} />);
      expect(screen.getByRole("link", { name: "Dextrose" })).not.toHaveAttribute("target");

      rerender(<RecipeTable recipe={recipe} ingredientHref={hrefOf} linksInNewTab />);
      const link = screen.getByRole("link", { name: "Dextrose" });
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
    });
  });

  describe("Evaporation", () => {
    it("shows no yield readout when there is no evaporation", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      render(<RecipeTable recipe={recipe} />);
      expect(screen.queryByTitle(/Yield/)).not.toBeInTheDocument();
    });

    it("shows the resulting yield inline in the Total row when evaporation is set", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      recipe.evaporation = recipe.mixTotal! * 0.1; // remove 10% of the ingredient mass as water
      render(<RecipeTable recipe={recipe} />);

      const yieldReadout = screen.getByTitle(/Yield/);
      expect(yieldReadout.closest("td")).toHaveTextContent("Total");
      expect(yieldReadout).toHaveTextContent((recipe.mixTotal! - recipe.evaporation).toFixed(0));
    });

    it("shows the evaporated amount in its own cell, adjacent to the Total label", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      recipe.evaporation = recipe.mixTotal! * 0.1;
      render(<RecipeTable recipe={recipe} />);

      const evapCell = screen.getByTitle("Grams of water evaporated during preparation");
      expect(evapCell.tagName).toBe("TD");
      expect(evapCell).toHaveTextContent(recipe.evaporation.toFixed(0));
      expect(evapCell.previousElementSibling).toHaveTextContent("Total");
    });

    it("flags the evaporated amount red with the mix error as its tooltip when invalid", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      recipe.evaporation = recipe.mixTotal! * 0.1;
      recipe.mixError = "Evaporation exceeds available water";
      render(<RecipeTable recipe={recipe} />);

      const evapReadout = screen.getByTitle("Evaporation exceeds available water");
      expect(evapReadout).toHaveClass("outline-red-400");
    });

    it("adds a header cell for the fake evap column", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      recipe.evaporation = recipe.mixTotal! * 0.1;
      const { container } = render(<RecipeTable recipe={recipe} />);

      const headerCells = container.querySelectorAll("thead > tr:first-child > th");
      expect(headerCells).toHaveLength(4);
      expect(headerCells[1]).toHaveTextContent("Evap (g)");
    });

    it("does not add a per-row cell for the fake evap column", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      recipe.evaporation = recipe.mixTotal! * 0.1;
      const { container } = render(<RecipeTable recipe={recipe} />);

      // Ingredient cells span the fake column via colspan, so rows stay at 3 real cells
      const bodyRow = container.querySelector("tbody tr");
      expect(bodyRow?.children).toHaveLength(3);
      expect(bodyRow?.children[0]).toHaveAttribute("colspan", "2");
    });
  });
});

// ---------------------------------------------------------------------------
// RecipeEditor (view: toolbar + editable table + state management)
// ---------------------------------------------------------------------------

describe("RecipeEditor", () => {
  let recipeContext: RecipeContext;
  let wasmResources: WasmResources;
  let setRecipeContext: Mock<(value: SetStateAction<RecipeContext>) => void>;
  let refreshUserRecipes: Mock<() => Promise<void>>;

  /** Point the (mocked) session-resources context at the current `wasmResources` and spies. */
  function mockSessionResources(savedRecipes: SessionResources["savedRecipes"] = []) {
    vi.mocked(useSessionResources).mockReturnValue({
      wasmResourcesState: [wasmResources, vi.fn()],
      savedRecipes,
      userIngredientSpecs: [],
      refreshUserRecipes,
      refreshUserIngredients: vi.fn().mockResolvedValue(undefined),
      savedBatches: [],
      refreshUserBatches: vi.fn().mockResolvedValue(undefined),
    } satisfies SessionResources);
  }

  /**
   * Wrapper component that wires the recipe-context spy into `useState` so edits reflect in DOM,
   * and owns the batch size, as the calculator page does
   */
  function RecipeEditorWithSpy({ onUserQuantityEdit }: { onUserQuantityEdit?: () => void } = {}) {
    const [recipeCtx, _setRecipeContext] = useState(recipeContext);
    const batchSizeState = useState<number | undefined>(undefined);

    useEffect(() => {
      setRecipeContext.mockImplementation((value: SetStateAction<RecipeContext>) => {
        recipeContext = value instanceof Function ? value(recipeContext) : value;
        _setRecipeContext(recipeContext);
      });
    }, []);

    return (
      <RecipeEditor
        recipeCtxState={[recipeCtx, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={batchSizeState}
      />
    );
  }

  /** Get the ingredient name search input element at the given row index within a container */
  function getIngredientNameElement(container: HTMLElement, index: number) {
    return container.querySelector(
      `tbody tr:${index == 0 ? "first-child" : `nth-child(${index + 1})`} input[type="search"]`,
    ) as HTMLInputElement;
  }

  /** Get the ingredient quantity number input element at the given row index within a container */
  function getIngredientQuantityElement(container: HTMLElement, index: number) {
    return container.querySelector(
      `tbody tr:${index == 0 ? "first-child" : `nth-child(${index + 1})`} input[type="number"]`,
    ) as HTMLInputElement;
  }

  /** A minimal stand-in for a resolved WASM `Ingredient`; `free` is a no-op (no real pointer). */
  const stubIngredient = (name: string) =>
    ({ name, composition: new Composition(), free: () => {} }) as unknown as Ingredient;

  beforeEach(() => {
    vi.clearAllMocks();
    setupVitestCanvasMock();
    localStorage.clear();
    mockSize = null;

    recipeContext = makeEmptyRecipeContext();
    wasmResources = makeWasmResourcesFromEmbeddedData();

    setRecipeContext = vi.fn();
    refreshUserRecipes = vi.fn().mockResolvedValue(undefined);
    mockSessionResources();
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  /** A batch size that stays unset, for tests that don't use it */
  const NO_BATCH_SIZE: [number | undefined, () => void] = [undefined, () => {}];

  /** Build `RecipeEditor` props with the given enabled recipe indices and the current spy state */
  const makeRecipeEditorProps = (indices: number[]) => ({
    recipeCtxState: [recipeContext, setRecipeContext] as RecipeContextState,
    enabledRecipeIndices: indices,
    batchSizeState: NO_BATCH_SIZE,
  });

  /** Populate slot 0 of `recipeContext` with the given name and a single valid ingredient row */
  function populateRecipe(name: string) {
    recipeContext.recipes[0].name = name;
    recipeContext.recipes[0].ingredientRows[0].name = "Whole Milk";
    recipeContext.recipes[0].ingredientRows[0].quantity = 500;
    recipeContext.recipes[0].mixTotal = 500;
  }

  /** Fill the first `count` rows of slot 0 with a valid ingredient, for row-count sizing tests */
  function populateRows(count: number) {
    for (let rowIdx = 0; rowIdx < count; rowIdx++) {
      recipeContext.recipes[0].ingredientRows[rowIdx].name = "Whole Milk";
      recipeContext.recipes[0].ingredientRows[rowIdx].quantity = 100;
    }
    recipeContext.recipes[0].mixTotal = 100 * count;
  }

  /** Mock useSession to return an authenticated session with `a@b.c` */
  function mockSignedIn() {
    vi.mocked(useSession).mockReturnValue({
      data: { user: { email: "a@b.c" }, expires: "" },
      status: "authenticated",
      update: vi.fn(),
    });
  }

  // ---- Rendering --------------------------------------------------------------------------------

  it("should render the slot toggle on the main recipe", () => {
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0, 1])} />);

    expect(getCheckedRecipeSlotLabel(container)).toBe("Recipe");
  });

  it("should start on the slot retained under persistKey", () => {
    const store = new Map<string, unknown>([[recipeIdxKey("test-editor"), 2]]);

    const { container } = render(
      <RetainedStateContext value={store}>
        <RecipeEditor {...makeRecipeEditorProps([0, 1, 2])} persistKey="test-editor" />
      </RetainedStateContext>,
    );

    expect(getCheckedRecipeSlotLabel(container)).toBe("Ref B");
  });

  it("should keep the selected slot when left and returned to", () => {
    const { container, leaveAndReturn } = renderWithRetainedState(
      <RecipeEditor {...makeRecipeEditorProps([0, 1, 2])} persistKey="test-editor" />,
    );
    selectRecipeSlot(container, "Ref A");

    leaveAndReturn();

    expect(getCheckedRecipeSlotLabel(container)).toBe("Ref A");
  });

  it("should start on the main recipe when nothing is retained, as after a reload", () => {
    const { container } = renderWithRetainedState(
      <RecipeEditor {...makeRecipeEditorProps([0, 1, 2])} persistKey="test-editor" />,
    );
    expect(getCheckedRecipeSlotLabel(container)).toBe("Recipe");
  });

  it("should render action buttons", () => {
    render(<RecipeEditor {...makeRecipeEditorProps([0, 1])} />);

    expect(screen.getByRole("button", { name: /copy/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /paste/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clear/i })).toBeInTheDocument();
  });

  it("should render every ingredient row while the pane is unmeasured", () => {
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const tbody = container.querySelector("tbody");
    const rows = tbody?.querySelectorAll("tr");
    expect(rows).toHaveLength(RECIPE_TOTAL_ROWS);
  });

  it("should render only the rows that fit once the pane is measured", () => {
    mockSize = { width: 400, height: paneFitting(8) };
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(container.querySelectorAll("tbody tr")).toHaveLength(8);
  });

  it("should keep every filled row plus a blank one reachable in a too-short pane", () => {
    // Only 4 rows fit, but 10 are filled, so the pane scrolls rather than hiding row 9.
    populateRows(10);
    mockSize = { width: 400, height: paneFitting(4) };
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(container.querySelectorAll("tbody tr")).toHaveLength(11);
  });

  it("should look past gaps to the last filled row when sizing to content", () => {
    // Rows 0 and 7 filled with 6 empty between: rows 0-7 plus a blank must stay reachable.
    recipeContext.recipes[0].ingredientRows[0].name = "Whole Milk";
    recipeContext.recipes[0].ingredientRows[7].name = "Sucrose";
    mockSize = { width: 400, height: paneFitting(3) };
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(container.querySelectorAll("tbody tr")).toHaveLength(9);
  });

  it("should never render more rows than the recipe has slots", () => {
    mockSize = { width: 400, height: paneFitting(RECIPE_TOTAL_ROWS + 6) };
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(container.querySelectorAll("tbody tr")).toHaveLength(RECIPE_TOTAL_ROWS);
  });

  it("should render table headers", () => {
    render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(screen.getByText("Ingredient")).toBeInTheDocument();
    expect(screen.getByText("Qty (g)")).toBeInTheDocument();
    expect(screen.getByText("Qty (%)")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
  });

  // ---- Updates on input -------------------------------------------------------------------------

  it("should update ingredient name on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    expect(firstIngredientInput).toBeInTheDocument();

    await user.type(firstIngredientInput, "2% Milk");

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      const updatedInput = getIngredientNameElement(container, 0);
      expect(updatedInput.value).toBe("2% Milk");
    });
  });

  it("should mark a resolved ingredient row with its category dot", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    /** The category dot before the name input at the given row index */
    const dotAt = (index: number) =>
      getIngredientNameElement(container, index).previousElementSibling as HTMLElement;

    expect(dotAt(0)).toHaveClass("invisible");

    await user.type(getIngredientNameElement(container, 0), "2% Milk");

    await waitFor(() => {
      expect(dotAt(0)).toHaveAttribute("data-category", Category.Dairy);
    });
    expect(dotAt(1)).toHaveClass("invisible");
  });

  it("should update quantity on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    const firstQuantityInput = getIngredientQuantityElement(container, 0);
    expect(firstQuantityInput).toBeInTheDocument();

    await user.type(firstQuantityInput, "100");

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      const updatedInput = getIngredientQuantityElement(container, 0);
      expect(updatedInput.value).toBe("100");
    });
  });

  it("should update ingredient name and quantity on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    const firstQuantityInput = getIngredientQuantityElement(container, 0);
    expect(firstIngredientInput).toBeInTheDocument();
    expect(firstQuantityInput).toBeInTheDocument();

    await user.type(firstIngredientInput, "2% Milk");
    await user.type(firstQuantityInput, "100");

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      const updatedNameInput = getIngredientNameElement(container, 0);
      const updatedQuantityInput = getIngredientQuantityElement(container, 0);
      expect(updatedNameInput.value).toBe("2% Milk");
      expect(updatedQuantityInput.value).toBe("100");
    });
  });

  // ---- Batch size and Scale ---------------------------------------------------------------------

  describe("Batch size", () => {
    /** Fill rows 0 and 1 with 300 g of milk and 100 g of sucrose, a 400 g recipe */
    async function fillRecipe(user: ReturnType<typeof userEvent.setup>, container: HTMLElement) {
      await user.type(getIngredientNameElement(container, 0), "2% Milk");
      await user.type(getIngredientQuantityElement(container, 0), "300");
      await user.type(getIngredientNameElement(container, 1), "Sucrose");
      await user.type(getIngredientQuantityElement(container, 1), "100");
    }

    it("pairs Batch with Scale and Evap with de-evaporate, right-aligned below the name", () => {
      render(<RecipeEditorWithSpy />);

      const scale = screen.getByRole("button", { name: "Scale" });
      expect(scale).toBe(screen.getByTestId("recipe-scale-button"));
      expect(scale).toHaveTextContent(/^$/);

      const deevaporate = screen.getByTestId("recipe-evaporation-grams").nextElementSibling;
      expect(deevaporate?.querySelector("svg")).not.toBeNull();

      // Copy, paste, share and clear share the slot toggle's row, ahead of the name row.
      const actions = screen.getByTestId("recipe-editor-actions");
      expect(actions.previousElementSibling).toHaveAttribute("id", "recipe-slot-toggle");
      expect(screen.getByTitle("Paste recipe from clipboard").closest("[data-testid]")).toBe(
        actions,
      );

      const nameRow = screen.getByLabelText("Recipe name").parentElement;
      expect(actions.nextElementSibling).toBe(nameRow);

      // The amounts row follows the name, right-aligned like the actions, so its icons sit under
      // the name row's save icons.
      const amounts = screen.getByTestId("recipe-editor-amounts");
      expect(nameRow?.nextElementSibling).toBe(amounts);
      expect(amounts).toHaveClass("justify-end");
      expect(amounts).toContainElement(scale);
    });

    it("shows the recipe's total as a hint until a batch size is entered", async () => {
      const user = userEvent.setup();
      const { container } = render(<RecipeEditorWithSpy />);
      await fillRecipe(user, container);

      const input = screen.getByTestId("recipe-batch-size");
      expect(input).toHaveValue(null);
      expect(input).toHaveAttribute("placeholder", "400");
      expect(screen.getByTestId("recipe-scale-button")).toBeDisabled();
    });

    it("rescales every amount and the evaporation to the batch size on Scale", async () => {
      const user = userEvent.setup();
      const { container } = render(<RecipeEditorWithSpy />);
      await fillRecipe(user, container);
      await user.type(screen.getByTestId("recipe-evaporation-grams"), "20");

      await user.type(screen.getByTestId("recipe-batch-size"), "1000");
      await user.click(screen.getByTestId("recipe-scale-button"));

      expect(getIngredientQuantityElement(container, 0).value).toBe("750");
      expect(getIngredientQuantityElement(container, 1).value).toBe("250");
      expect(screen.getByTestId("recipe-evaporation-grams")).toHaveValue(50);
      expect(recipeContext.recipes[0].mixTotal).toBe(1000);
    });

    it("scales when Enter is pressed in the batch size field", async () => {
      const user = userEvent.setup();
      const { container } = render(<RecipeEditorWithSpy />);
      await fillRecipe(user, container);

      await user.type(screen.getByTestId("recipe-batch-size"), "200{Enter}");

      expect(getIngredientQuantityElement(container, 0).value).toBe("150");
      expect(getIngredientQuantityElement(container, 1).value).toBe("50");
    });

    it("disables Scale once the recipe makes the batch size", async () => {
      const user = userEvent.setup();
      const { container } = render(<RecipeEditorWithSpy />);
      await fillRecipe(user, container);

      await user.type(screen.getByTestId("recipe-batch-size"), "400");
      expect(screen.getByTestId("recipe-scale-button")).toBeDisabled();
    });

    it("does not fire onUserQuantityEdit on Scale, as it only resizes the recipe", async () => {
      const user = userEvent.setup();
      const onUserQuantityEdit = vi.fn();
      const { container } = render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);
      await fillRecipe(user, container);
      onUserQuantityEdit.mockClear();

      await user.type(screen.getByTestId("recipe-batch-size"), "1000");
      await user.click(screen.getByTestId("recipe-scale-button"));
      expect(onUserQuantityEdit).not.toHaveBeenCalled();
    });

    it("reads and sets a caller-owned batch size", async () => {
      const user = userEvent.setup();
      const setBatchSize = vi.fn();
      render(
        <RecipeEditor
          recipeCtxState={[recipeContext, setRecipeContext]}
          batchSizeState={[750, setBatchSize]}
        />,
      );

      const input = screen.getByTestId("recipe-batch-size");
      expect(input).toHaveValue(750);
      await user.clear(input);
      expect(setBatchSize).toHaveBeenLastCalledWith(undefined);
    });
  });

  // ---- onUserQuantityEdit (cancels continuous-balance mode) --------------------------------------------

  it("fires onUserQuantityEdit when a quantity is edited", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    const { container } = render(
      <RecipeEditor
        recipeCtxState={[recipeContext, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={NO_BATCH_SIZE}
      />,
    );

    await user.type(getIngredientQuantityElement(container, 0), "5");
    expect(onUserQuantityEdit).toHaveBeenCalled();
  });

  it("does not fire onUserQuantityEdit when an ingredient name is edited", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    const { container } = render(
      <RecipeEditor
        recipeCtxState={[recipeContext, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={NO_BATCH_SIZE}
      />,
    );

    await user.type(getIngredientNameElement(container, 0), "M");
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  it("does not fire onUserQuantityEdit when evaporation is edited", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    render(
      <RecipeEditor
        recipeCtxState={[recipeContext, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={NO_BATCH_SIZE}
      />,
    );

    await user.type(screen.getByTestId("recipe-evaporation-grams"), "5");
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  it("does not fire onUserQuantityEdit when the recipe is cleared", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    render(
      <RecipeEditor
        recipeCtxState={[recipeContext, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={NO_BATCH_SIZE}
      />,
    );

    await user.click(screen.getByRole("button", { name: /clear/i }));
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  it("fires onUserQuantityEdit when a recipe is pasted", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn(() => Promise.resolve("2% Milk\t100\nSucrose\t50")) },
    });
    render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);

    await user.click(screen.getByRole("button", { name: /paste/i }));
    await waitFor(() => expect(onUserQuantityEdit).toHaveBeenCalled());

    vi.unstubAllGlobals();
  });

  it("does not fire onUserQuantityEdit on mount (storage hydration is not a user edit)", () => {
    const onUserQuantityEdit = vi.fn();
    render(
      <RecipeEditor
        recipeCtxState={[recipeContext, setRecipeContext]}
        onUserQuantityEdit={onUserQuantityEdit}
        batchSizeState={NO_BATCH_SIZE}
      />,
    );
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  // ---- Lock toggle ------------------------------------------------------------------------------

  /** Type a valid ingredient + quantity into row 0 so its lock control becomes available */
  async function fillRowZero(user: ReturnType<typeof userEvent.setup>, container: HTMLElement) {
    await user.type(getIngredientNameElement(container, 0), "Whole Milk");
    await user.type(getIngredientQuantityElement(container, 0), "100");
  }

  /** Type a valid ingredient + quantity into the given row so its lock control becomes available */
  async function fillRow(
    user: ReturnType<typeof userEvent.setup>,
    container: HTMLElement,
    index: number,
    name: string,
  ) {
    await user.type(getIngredientNameElement(container, index), name);
    await user.type(getIngredientQuantityElement(container, index), "100");
  }

  it("shows no lock control on an empty row", () => {
    const { container } = render(<RecipeEditorWithSpy />);
    expect(container.querySelector('[data-testid="recipe-row-0-lock"]')).toBeNull();
  });

  it("shows a lock control on a zero-amount row (locking pins it out of the balance)", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);
    await user.type(getIngredientNameElement(container, 0), "Whole Milk");
    await user.type(getIngredientQuantityElement(container, 0), "0");

    const lockButton = await screen.findByTestId("recipe-row-0-lock");
    expect(lockButton).toHaveAttribute("aria-pressed", "false");
    await user.click(lockButton);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
    });
  });

  it("shows a lock control once a row has a valid ingredient and quantity, and toggles it", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);
    await fillRowZero(user, container);

    const lockButton = await screen.findByTestId("recipe-row-0-lock");
    expect(lockButton).toHaveAttribute("aria-pressed", "false");

    await user.click(lockButton);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
    });
  });

  it("does not fire onUserQuantityEdit when a lock is toggled (keeps continuous-balance mode on)", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    const { container } = render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);
    await fillRowZero(user, container);
    onUserQuantityEdit.mockClear(); // ignore the edits that set up the row

    await user.click(await screen.findByTestId("recipe-row-0-lock"));
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  it("shows no lock-all control until at least one row is lockable", () => {
    const { container } = render(<RecipeEditorWithSpy />);
    expect(container.querySelector('[data-testid="recipe-lock-all"]')).toBeNull();
  });

  it("lock-all pins every lockable row, then unlocks them all", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);
    await fillRow(user, container, 0, "Whole Milk");
    await fillRow(user, container, 1, "Whipping Cream");

    const lockAll = await screen.findByTestId("recipe-lock-all");
    expect(lockAll).toHaveAttribute("aria-pressed", "false");

    await user.click(lockAll);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("recipe-row-1-lock")).toHaveAttribute("aria-pressed", "true");
    });

    await user.click(screen.getByTestId("recipe-lock-all"));
    await waitFor(() => {
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByTestId("recipe-row-1-lock")).toHaveAttribute("aria-pressed", "false");
    });
  });

  it("lock-all reads unlocked while only some rows are locked, then locks the rest", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);
    await fillRow(user, container, 0, "Whole Milk");
    await fillRow(user, container, 1, "Whipping Cream");

    await user.click(await screen.findByTestId("recipe-row-0-lock")); // lock only row 0
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
    });
    // Not all rows are locked, so the totals toggle still reads unlocked.
    expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByTestId("recipe-lock-all"));
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-1-lock")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "true");
    });
  });

  // ---- Display ----------------------------------------------------------------------------------

  it("should display mix total when ingredients have quantities", () => {
    recipeContext.recipes[0].ingredientRows[0].quantity = 50;
    recipeContext.recipes[0].ingredientRows[1].quantity = 30;
    recipeContext.recipes[0].mixTotal = 80;

    render(<RecipeEditorWithSpy />);

    expect(screen.getByText("80")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument(); // 100%
  });

  it("should display percentage for each ingredient row", () => {
    const rows = recipeContext.recipes[0].ingredientRows;
    rows[0].name = "Whole Milk";
    rows[0].ingredient = stubIngredient("Whole Milk");
    rows[0].quantity = 50;
    rows[1].name = "Sucrose";
    rows[1].ingredient = stubIngredient("Sucrose");
    rows[1].quantity = 30;
    recipeContext.recipes[0].mixTotal = 80;

    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const percentageCells = container.querySelectorAll("tbody td.comp-val");
    const firstRowPercent = percentageCells[0].textContent?.trim();
    const secondRowPercent = percentageCells[1].textContent?.trim();

    // 50/80 = 62.5%, 30/80 = 37.5%
    expect(firstRowPercent).toContain("62.5");
    expect(secondRowPercent).toContain("37.5");
  });

  it("outlines an orphan quantity (no valid ingredient) and shows no percentage for it", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    // A quantity typed on a row with no valid ingredient name is an orphan: it isn't counted.
    await user.type(getIngredientQuantityElement(container, 0), "50");

    const quantityInput = getIngredientQuantityElement(container, 0);
    await waitFor(() => expect(quantityInput.className).toContain("outline-red-400"));

    const percentageCells = container.querySelectorAll("tbody td.comp-val");
    expect(percentageCells[0].textContent?.trim()).toBe("");
  });

  it("should update and display mix total on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    // Name each row so its quantity resolves to a valid ingredient and counts toward the total.
    await user.type(getIngredientNameElement(container, 0), "Whole Milk");
    await user.type(getIngredientNameElement(container, 1), "Sucrose");

    const firstQuantityInput = getIngredientQuantityElement(container, 0);
    const secondQuantityInput = getIngredientQuantityElement(container, 1);
    expect(firstQuantityInput).toBeInTheDocument();
    expect(secondQuantityInput).toBeInTheDocument();

    await user.type(firstQuantityInput, "50");
    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      const updatedInput = getIngredientQuantityElement(container, 0);
      expect(updatedInput.value).toBe("50");
    });

    await user.type(secondQuantityInput, "30");
    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      const updatedInput = getIngredientQuantityElement(container, 1);
      expect(updatedInput.value).toBe("30");
    });

    await waitFor(() => {
      expect(recipeContext.recipes[0].mixTotal).toBe(80);
      expect(screen.getByText("80")).toBeInTheDocument();
    });
  });

  // ---- Recipe switch, copy, paste ---------------------------------------------------------------

  it("should change recipe when another slot is picked", async () => {
    recipeContext.recipes[0].ingredientRows[0].name = "Ingredient A";
    recipeContext.recipes[0].ingredientRows[0].quantity = 10;
    recipeContext.recipes[1].ingredientRows[0].name = "Ingredient B";
    recipeContext.recipes[1].ingredientRows[0].quantity = 20;

    const { container } = render(<RecipeEditorWithSpy />);

    /** Get the first ingredient name search input element within the container */
    function getFirstSearchInputElement() {
      return container.querySelector(
        `tbody tr:first-child input[type="search"]`,
      ) as HTMLInputElement;
    }

    /** Get the first ingredient quantity number input element within the container */
    function getFirstQuantityInputElement() {
      return container.querySelector(
        `tbody tr:first-child input[type="number"]`,
      ) as HTMLInputElement;
    }

    expect(getCheckedRecipeSlotLabel(container)).toBe("Recipe");
    await waitFor(() => {
      expect(getFirstSearchInputElement().value).toBe("Ingredient A");
      expect(getFirstQuantityInputElement().value).toBe("10");
    });

    selectRecipeSlot(container, "Ref A");
    expect(getCheckedRecipeSlotLabel(container)).toBe("Ref A");
    await waitFor(() => {
      expect(getFirstSearchInputElement().value).toBe("Ingredient B");
      expect(getFirstQuantityInputElement().value).toBe("20");
    });
  });

  it("should copy recipe to clipboard", async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText: writeTextMock } });

    recipeContext.recipes[0].ingredientRows[0].name = "2% Milk";
    recipeContext.recipes[0].ingredientRows[0].quantity = 50;
    recipeContext.recipes[0].ingredientRows[1].name = "Sucrose";
    recipeContext.recipes[0].ingredientRows[1].quantity = 30;

    render(<RecipeEditorWithSpy />);

    const copyButton = screen.getByRole("button", { name: /copy/i });
    await user.click(copyButton);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith("Ingredient\tQty(g)\n2% Milk\t50\nSucrose\t30");
    });

    vi.unstubAllGlobals();
  });

  /** Render `RecipeEditor`, click Paste with the given clipboard text, and assert the expected rows are populated */
  async function validatePaste(clipboardText: string) {
    const user = userEvent.setup();

    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn(() => Promise.resolve(clipboardText)) },
    });

    render(<RecipeEditorWithSpy />);

    const pasteButton = screen.getByRole("button", { name: /paste/i });
    await user.click(pasteButton);

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
    });

    expect(recipeContext.recipes[0].ingredientRows[0].name).toBe("2% Milk");
    expect(recipeContext.recipes[0].ingredientRows[0].quantity).toBe(100);
    expect(recipeContext.recipes[0].ingredientRows[1].name).toBe("Sucrose");
    expect(recipeContext.recipes[0].ingredientRows[1].quantity).toBe(50);

    vi.unstubAllGlobals();
  }

  it("should paste recipe from clipboard, with header", async () => {
    await validatePaste("Ingredient\tQty(g)\n2% Milk\t100\nSucrose\t50");
  });

  it("should paste recipe from clipboard, without header", async () => {
    await validatePaste("2% Milk\t100\nSucrose\t50");
  });

  it("preserves the slot's name and saved identity when pasting", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn(() => Promise.resolve("2% Milk\t100\nSucrose\t50")) },
    });

    const savedRef = { recipeId: 7, versionNumber: 2 };
    const baseline = { name: "My Recipe", serializedRows: "Ingredient\tQty(g)\nWhole Milk\t500" };
    recipeContext.recipes[0].name = "My Recipe";
    recipeContext.recipes[0].savedRef = savedRef;
    recipeContext.recipes[0].baseline = baseline;

    render(<RecipeEditorWithSpy />);
    await user.click(screen.getByRole("button", { name: /paste/i }));

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
    });

    // Name and saved-recipe identity survive the paste; only the rows are replaced.
    expect(recipeContext.recipes[0].name).toBe("My Recipe");
    expect(recipeContext.recipes[0].savedRef).toEqual(savedRef);
    expect(recipeContext.recipes[0].baseline).toEqual(baseline);
    expect(recipeContext.recipes[0].ingredientRows[0].name).toBe("2% Milk");
    expect(recipeContext.recipes[0].ingredientRows[1].name).toBe("Sucrose");

    vi.unstubAllGlobals();
  });

  it("should clear recipe when clear button clicked", async () => {
    const user = userEvent.setup();
    recipeContext.recipes[0].ingredientRows[0].name = "2% Milk";
    recipeContext.recipes[0].ingredientRows[0].quantity = 50;
    recipeContext.recipes[0].evaporation = 20;

    render(<RecipeEditorWithSpy />);

    const clearButton = screen.getByRole("button", { name: /clear/i });
    await user.click(clearButton);

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
    });

    expect(recipeContext.recipes[0].ingredientRows[0].name).toBe("");
    expect(recipeContext.recipes[0].ingredientRows[0].quantity).toBeUndefined();
    expect(recipeContext.recipes[0].ingredientRows[0].ingredient).toBeUndefined();
    expect(recipeContext.recipes[0].mixTotal).toBeUndefined();
    expect(recipeContext.recipes[0].evaporation).toBe(0);
  });

  // ---- Input validation elements ----------------------------------------------------------------

  it("should show red outline for invalid ingredient names", () => {
    recipeContext.recipes[0].ingredientRows[0].name = "Invalid Ingredient";

    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(getIngredientNameElement(container, 0).className).toContain("outline-red-400");
  });

  it("should show blue focus ring for valid ingredient names", () => {
    recipeContext.recipes[0].ingredientRows[0].name = "2% Milk";

    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    expect(firstIngredientInput.className).toContain("focus:ring-blue-400");
    expect(firstIngredientInput.className).not.toContain("outline-red-400");
  });

  const mockIngredient = new Ingredient("2% Milk", TsCategory.Dairy, new Composition());

  it("should WasmBridge.get_ingredient_by_name when a valid ingredient is entered", async () => {
    const get_ingredient_by_name_spy = vi.spyOn(wasmResources.wasmBridge, "get_ingredient_by_name");
    get_ingredient_by_name_spy.mockReturnValue(mockIngredient);

    const { container } = render(<RecipeEditorWithSpy />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    fireEvent.change(firstIngredientInput, { target: { value: "2% Milk" } });

    await waitFor(() => {
      expect(get_ingredient_by_name_spy).toHaveBeenCalledWith("2% Milk");
      expect(recipeContext.recipes[0].ingredientRows[0].ingredient).toBe(mockIngredient);
    });
  });

  it("should not WasmBridge.get_ingredient_by_name for empty string or invalid ingredient", async () => {
    const get_ingredient_by_name_spy = vi.spyOn(wasmResources.wasmBridge, "get_ingredient_by_name");

    const user = userEvent.setup();

    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    expect(firstIngredientInput).toBeInTheDocument();

    await user.clear(firstIngredientInput);
    await waitFor(() => {}, { timeout: 100 });
    expect(get_ingredient_by_name_spy).not.toHaveBeenCalled();

    await user.type(firstIngredientInput, "Invalid Ingredient");
    await waitFor(() => {}, { timeout: 100 });
    expect(get_ingredient_by_name_spy).not.toHaveBeenCalled();
  });

  it("should render datalist with valid ingredients", () => {
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const datalist = container.querySelector("#valid-ingredients");
    expect(datalist).toBeInTheDocument();

    const options = datalist?.querySelectorAll("option");
    expect(options?.length).toBeGreaterThanOrEqual(91);
    expect(options?.values().find((opt) => opt.value === "2% Milk")).toBeDefined();
    expect(options?.values().find((opt) => opt.value === "Sucrose")).toBeDefined();
    expect(options?.values().find((opt) => opt.value === "Whipping Cream")).toBeDefined();
  });

  // ---- WASM interoperability --------------------------------------------------------------------

  it("should not set WASM object in context in a bad state", async () => {
    const user = userEvent.setup();
    vi.mocked(into_ingredient_from_spec).mockReturnValue(mockIngredient);

    const { container } = render(<RecipeEditorWithSpy />);

    const firstIngredientInput = getIngredientNameElement(container, 0);
    expect(firstIngredientInput).toBeInTheDocument();
    await user.type(firstIngredientInput, "2% Milk");

    await waitFor(() => {
      expect(getIngredientNameElement(container, 0).value).toBe("2% Milk");
    });

    const firstQuantityInput = getIngredientQuantityElement(container, 0);
    expect(firstQuantityInput).toBeInTheDocument();
    await user.type(firstQuantityInput, "100");

    await waitFor(() => {
      expect(getIngredientQuantityElement(container, 0).value).toBe("100");
    });

    // If we got here without "null pointer passed to rust", the test passes
    expect(getIngredientNameElement(container, 0).value).toBe("2% Milk");
    expect(getIngredientQuantityElement(container, 0).value).toBe("100");
  });

  // ---- Recipe name input ------------------------------------------------------------------------

  describe("Recipe name input", () => {
    it("renders an editable recipe name input", () => {
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByLabelText("Recipe name")).toBeInTheDocument();
    });

    it("updates the recipe context when the user types a name", () => {
      render(<RecipeEditorWithSpy />);
      fireEvent.change(screen.getByLabelText("Recipe name"), { target: { value: "My Recipe" } });
      expect(setRecipeContext).toHaveBeenCalled();
      expect(recipeContext.recipes[0].name).toBe("My Recipe");
    });
  });

  // ---- Save button ------------------------------------------------------------------------------

  describe("Save button", () => {
    it("renders the Save button", () => {
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByRole("button", { name: "Save recipe" })).toBeInTheDocument();
    });

    it("is disabled when the user is not signed in", () => {
      populateRecipe("My Recipe");
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      // Both the Save and the always-shown branch button carry the signed-out title, disabled
      const controls = screen.getAllByTitle("Sign in to save recipes");
      expect(controls).toHaveLength(2);
      controls.forEach((el) => expect(el).toBeDisabled());
    });

    it("is disabled when the recipe has no name", () => {
      mockSignedIn();
      populateRecipe("");
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByTitle("Enter a name to save")).toBeDisabled();
    });

    it("is disabled when the recipe is empty", () => {
      mockSignedIn();
      recipeContext.recipes[0].name = "My Recipe";
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByTitle("Add ingredients to save")).toBeDisabled();
    });

    it("is disabled when the selected slot is not the main recipe", () => {
      mockSignedIn();
      // Populate slot 1 (Ref A) with an otherwise-saveable recipe to isolate the slot guard
      recipeContext.recipes[1].name = "Ref Recipe";
      recipeContext.recipes[1].ingredientRows[0].name = "Whole Milk";
      recipeContext.recipes[1].ingredientRows[0].quantity = 500;
      recipeContext.recipes[1].mixTotal = 500;
      const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0, 1])} />);
      selectRecipeSlot(container, "Ref A");
      // Off the main recipe, both the Save and branch buttons carry the wrong-slot title, disabled
      const controls = screen.getAllByTitle("Select main recipe to save");
      expect(controls).toHaveLength(2);
      controls.forEach((el) => expect(el).toBeDisabled());
    });

    it("calls createUserRecipe with the name and rows for a new recipe (no recipeId)", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(screen.getByTitle("Save recipe"));
      await waitFor(() => {
        expect(createUserRecipe).toHaveBeenCalledWith("My Recipe", [["Whole Milk", 500]], {
          evaporation: null,
        });
      });
    });

    it("saves rows with an unresolved ingredient name rather than dropping them", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].ingredientRows[1].name = "Totally Unknown";
      recipeContext.recipes[0].ingredientRows[1].quantity = 50;
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(screen.getByTitle("Save recipe"));
      await waitFor(() => {
        expect(createUserRecipe).toHaveBeenCalledWith(
          "My Recipe",
          [
            ["Whole Milk", 500],
            ["Totally Unknown", 50],
          ],
          { evaporation: null },
        );
      });
    });

    it("passes the recipe's evaporation to createUserRecipe", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].evaporation = 25;
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(screen.getByTitle("Save recipe"));
      await waitFor(() => {
        expect(createUserRecipe).toHaveBeenCalledWith("My Recipe", [["Whole Milk", 500]], {
          evaporation: 25,
        });
      });
    });

    it("calls updateUserRecipeVersion when the recipe already has an identity", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      // Mark the recipe as a loaded version of an existing saved recipe with a clean baseline
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 3 };
      recipeContext.recipes[0].baseline = { name: "My Recipe", serializedRows: "" };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(
        screen.getByTitle((value) => /Save changes to version 3|Saved — version 3/.test(value)),
      );
      await waitFor(() => {
        expect(updateUserRecipeVersion).toHaveBeenCalledWith(7, 3, {
          recipe: [["Whole Milk", 500]],
          evaporation: null,
        });
      });
    });

    it("passes the recipe's evaporation when updating an existing version", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].evaporation = 25;
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 3 };
      recipeContext.recipes[0].baseline = { name: "My Recipe", serializedRows: "" };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(
        screen.getByTitle((value) => /Save changes to version 3|Saved — version 3/.test(value)),
      );
      await waitFor(() => {
        expect(updateUserRecipeVersion).toHaveBeenCalledWith(7, 3, {
          recipe: [["Whole Milk", 500]],
          evaporation: 25,
        });
      });
    });

    it("renames the recipe before update when the name was edited since baseline", async () => {
      mockSignedIn();
      populateRecipe("My Recipe Renamed");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      // Baseline name differs from current name -> renameUserRecipe should be called
      recipeContext.recipes[0].baseline = { name: "Original Name", serializedRows: "" };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.click(
        screen.getByTitle((value) => /Save changes to version 1|Saved — version 1/.test(value)),
      );
      await waitFor(() => {
        expect(renameUserRecipe).toHaveBeenCalledWith(7, "My Recipe Renamed");
        expect(updateUserRecipeVersion).toHaveBeenCalledWith(7, 1, {
          recipe: [["Whole Milk", 500]],
          evaporation: null,
        });
      });
    });

    it("shows a disabled 'Save as new version' button, but no input, for a recipe with no savedRef", () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      // The branch button is always shown; without a savedRef it is disabled and the input is hidden
      expect(screen.getByRole("button", { name: "Save as new version" })).toBeDisabled();
      expect(screen.queryByLabelText("New version")).not.toBeInTheDocument();
    });

    it("renders 'Save as new version' enabled when a saved recipe is loaded", () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      const button = screen.getByRole("button", { name: "Save as new version" });
      expect(button).toBeInTheDocument();
      expect(button).not.toBeDisabled();
    });

    it("calls createUserRecipeVersion when 'Save as new version' is clicked", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      recipeContext.recipes[0].baseline = { name: "My Recipe", serializedRows: "" };

      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      fireEvent.click(screen.getByRole("button", { name: "Save as new version" }));
      await waitFor(() => {
        // A blank new-version input omits versionName so the server auto-materializes only when
        // the recipe has opted into named versions.
        expect(createUserRecipeVersion).toHaveBeenCalledWith(7, [["Whole Milk", 500]], {
          evaporation: null,
        });
      });
    });
  });

  describe("Dirty indicator", () => {
    /** Populate slot 0 with a saved-recipe identity that matches its baseline (i.e. clean) */
    function populateLoadedRecipeClean() {
      recipeContext.recipes[0].name = "Loaded Recipe";
      recipeContext.recipes[0].ingredientRows[0].name = "Whole Milk";
      recipeContext.recipes[0].ingredientRows[0].quantity = 500;
      recipeContext.recipes[0].mixTotal = 500;
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      recipeContext.recipes[0].baseline = {
        name: "Loaded Recipe",
        serializedRows: "Ingredient\tQty(g)\nWhole Milk\t500",
      };
    }

    it("does not show the unsaved-changes dot when the recipe matches baseline", () => {
      populateLoadedRecipeClean();
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.queryByLabelText("Unsaved changes")).not.toBeInTheDocument();
    });

    it("shows a gray saved dot when a loaded recipe matches its baseline", () => {
      populateLoadedRecipeClean();
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByLabelText("Saved")).toHaveClass("text-secondary");
    });

    it("does not show the unsaved-changes dot for a brand-new recipe with no baseline", () => {
      recipeContext.recipes[0].name = "Anon Recipe";
      recipeContext.recipes[0].ingredientRows[0].name = "Whole Milk";
      recipeContext.recipes[0].ingredientRows[0].quantity = 500;
      recipeContext.recipes[0].mixTotal = 500;
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.queryByLabelText("Unsaved changes")).not.toBeInTheDocument();
    });

    it("shows the unsaved-changes dot when a loaded recipe is renamed", () => {
      populateLoadedRecipeClean();
      recipeContext.recipes[0].name = "Loaded Recipe (edited)";
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByLabelText("Unsaved changes")).toBeInTheDocument();
    });
  });

  // ---- Evaporation ------------------------------------------------------------------------------

  describe("Evaporation", () => {
    /** Populate slot 0 with a single valid ingredient row and matching mix total */
    function populateMainRecipe() {
      const row = recipeContext.recipes[0].ingredientRows[0];
      row.name = "Whole Milk";
      row.ingredient = stubIngredient("Whole Milk");
      row.quantity = 1000;
      recipeContext.recipes[0].mixTotal = 1000;
    }

    it("always shows evaporation input", () => {
      render(<RecipeEditorWithSpy />);
      expect(screen.getByTestId("recipe-evaporation-grams")).toBeInTheDocument();
    });

    it("stores grams entered in the Evap. field and shows the resulting yield", async () => {
      const user = userEvent.setup();
      populateMainRecipe();
      render(<RecipeEditorWithSpy />);

      await user.type(screen.getByTestId("recipe-evaporation-grams"), "150");
      await waitFor(() => {
        expect(recipeContext.recipes[0].evaporation).toBe(150);
        // Yield readout beside the input: 1000 g - 150 g = 850 g
        expect(screen.getByTitle(/Yield/)).toHaveTextContent("850");
      });
    });

    it("does not show the yield readout until evaporation is set", () => {
      populateMainRecipe();
      render(<RecipeEditorWithSpy />);
      expect(screen.queryByTitle(/Yield/)).not.toBeInTheDocument();

      cleanup();
      recipeContext.recipes[0].evaporation = 100;
      render(<RecipeEditorWithSpy />);
      expect(screen.getByTitle(/Yield/)).toHaveTextContent("900");
    });

    it("disables the de-evaporate button when there is no evaporation", () => {
      populateMainRecipe();
      render(<RecipeEditorWithSpy />);
      expect(screen.getByTitle("No evaporation to remove")).toBeDisabled();
    });

    it("flags the input and shows the sci-cream message when evaporation exceeds available water", async () => {
      const user = userEvent.setup();
      populateMainRecipe(); // 1000 g Whole Milk (~880 g water)
      render(<RecipeEditorWithSpy />);

      const input = screen.getByTestId("recipe-evaporation-grams");
      await user.type(input, "950");
      await waitFor(() => {
        expect(recipeContext.recipes[0].mixError).toBeDefined();
        expect(input).toHaveAttribute("aria-invalid", "true");
      });
      // The tooltip surfaces the crate's error text, not the default caption.
      expect(screen.getByTitle(/invalid evaporation/i)).toBeInTheDocument();
    });

    it("de-evaporates the recipe and clears its evaporation", async () => {
      const user = userEvent.setup();
      populateMainRecipe();
      recipeContext.recipes[0].evaporation = 100;
      render(<RecipeEditorWithSpy />);

      const button = screen.getByTitle(/Reformulate as an equivalent recipe/);
      expect(button).not.toBeDisabled();

      await user.click(button);
      await waitFor(() => {
        expect(recipeContext.recipes[0].evaporation).toBe(0);
      });
    });

    it("keeps a locked row's grams when de-evaporating", async () => {
      const user = userEvent.setup();
      populateMainRecipe();
      recipeContext.recipes[0].ingredientRows[0].quantity = 950;
      recipeContext.recipes[0].ingredientRows[0].locked = true;
      const sugar = recipeContext.recipes[0].ingredientRows[1];
      sugar.name = "Sucrose";
      sugar.ingredient = stubIngredient("Sucrose");
      sugar.quantity = 150;
      recipeContext.recipes[0].mixTotal = 1100;
      recipeContext.recipes[0].evaporation = 100;
      render(<RecipeEditorWithSpy />);

      await user.click(screen.getByTitle(/Reformulate as an equivalent recipe/));
      await waitFor(() => {
        expect(recipeContext.recipes[0].evaporation).toBe(0);
      });
      // The locked milk stays at 950 g and the sugar takes the rest of the 1000 g final mass.
      const [milk, sucrose] = recipeContext.recipes[0].ingredientRows;
      expect(milk.quantity).toBe(950);
      expect(milk.quantity! + sucrose.quantity!).toBeCloseTo(1000, -1);
    });
  });

  describe("Version badge", () => {
    it("shows the version badge for a loaded recipe", () => {
      recipeContext.recipes[0].name = "Loaded Recipe";
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 3 };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByTitle("Editing version 3")).toBeInTheDocument();
    });

    it("does not show the version badge for an anonymous recipe", () => {
      recipeContext.recipes[0].name = "Anon Recipe";
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.queryByTitle(/Editing version/)).not.toBeInTheDocument();
    });

    it("shows the version name from the saved-recipes cache when the version is named", () => {
      recipeContext.recipes[0].name = "Loaded Recipe";
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 3 };
      mockSessionResources([
        {
          id: 7,
          name: "Loaded Recipe",
          versions: [{ version: 3, recipe: [], versionName: "3.1", createdAt: "" }],
        },
      ]);
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByTitle("Editing version 3.1")).toBeInTheDocument();
      expect(screen.getByTestId("version-badge-v3.1")).toBeInTheDocument();
    });

    it("falls back to the integer when the cache has no name for the version", () => {
      recipeContext.recipes[0].name = "Loaded Recipe";
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 3 };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);
      expect(screen.getByTitle("Editing version 3")).toBeInTheDocument();
    });
  });

  describe("Save as named version", () => {
    it("shows the next version name as the new-version input's placeholder", () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 2 };
      mockSessionResources([
        {
          id: 7,
          name: "My Recipe",
          versions: [
            { version: 1, recipe: [], versionName: "3.1", createdAt: "" },
            { version: 2, recipe: [], versionName: "3.2", createdAt: "" },
          ],
        },
      ]);
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      // Next default continues the visible sequence: max major (3) + 1 = "4"
      expect(screen.getByLabelText("New version")).toHaveAttribute("placeholder", "4");
    });

    it("disables the branch button on an invalid version name", () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.change(screen.getByLabelText("New version"), { target: { value: "not valid" } });
      expect(screen.getByRole("button", { name: "Save as new version" })).toBeDisabled();
    });

    it("passes the entered name to createUserRecipeVersion", async () => {
      mockSignedIn();
      populateRecipe("My Recipe");
      recipeContext.recipes[0].savedRef = { recipeId: 7, versionNumber: 1 };
      recipeContext.recipes[0].baseline = { name: "My Recipe", serializedRows: "" };
      render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

      fireEvent.change(screen.getByLabelText("New version"), { target: { value: "3.1" } });
      fireEvent.click(screen.getByRole("button", { name: "Save as new version" }));
      await waitFor(() => {
        expect(createUserRecipeVersion).toHaveBeenCalledWith(7, [["Whole Milk", 500]], {
          versionName: "3.1",
          evaporation: null,
        });
      });
    });

    it("on a reference slot, keeps the badge but hides the input and disables the branch button", () => {
      mockSignedIn();
      // A saved recipe loaded into Ref A (slot 1): its version still shows, but it can't be
      // branched, so the new-version input is hidden and the always-shown branch button is disabled.
      recipeContext.recipes[1].name = "Ref Recipe";
      recipeContext.recipes[1].ingredientRows[0].name = "Whole Milk";
      recipeContext.recipes[1].ingredientRows[0].quantity = 500;
      recipeContext.recipes[1].mixTotal = 500;
      recipeContext.recipes[1].savedRef = { recipeId: 7, versionNumber: 3 };
      const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0, 1])} />);
      selectRecipeSlot(container, "Ref A");

      expect(screen.getByTitle("Editing version 3")).toBeInTheDocument();
      expect(screen.queryByLabelText("New version")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save as new version" })).toBeDisabled();
    });
  });
});
