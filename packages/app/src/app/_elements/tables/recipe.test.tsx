import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type SetStateAction, StrictMode, useState, useEffect } from "react";
import { useSession } from "next-auth/react";

import { RECIPE_TOTAL_ROWS } from "@/lib/styles/sizes";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import {
  getRecipeStoresFromStorage,
  makeEmptyRecipeContext,
  type RecipeContext,
  RecipeContextState,
  type RecipeStore,
  setRecipeStoresToStorage,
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
  type CompKey,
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
      // Grams last, as in the editor, where the grams field sits at the row's end
      expect(headers).toEqual(["Ingredient", "Qty (%)", "Qty (g)"]);
    });

    it("should render the total under the header with the mix total in grams", () => {
      const recipe = makeMockRecipe(RecipeID.Main);
      const { container } = render(<RecipeTable recipe={recipe} />);
      const totalQtyCell = container.querySelector("thead tr:nth-child(2) td:last-child")!;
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
        expect(cells[cells.length - 1].textContent?.trim()).toBe(String(light[idx][1]));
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

    it("shows the resulting yield inline in the total when evaporation is set", () => {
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
      userIngredientSpecsLoaded: true,
      savedBatchesLoaded: true,
      savedRecipesLoaded: true,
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

  /** The grams field of the ingredient at `position` among the shown rows, counting from 0 */
  function getIngredientQuantityElement(container: HTMLElement, position: number) {
    return container.querySelectorAll<HTMLInputElement>('tbody input[type="number"]')[position];
  }

  /** The names the editor shows, in row order */
  function getRowNames(container: HTMLElement): string[] {
    return [...container.querySelectorAll('tbody [data-testid$="-name"]')].map(
      (el) => el.textContent ?? "",
    );
  }

  /**
   * Open Add ingredient, paste `query` into its search, and pick the first match with Enter.
   * Pasted, not typed: each keystroke re-renders the whole list, which is slow in jsdom.
   */
  async function addIngredient(user: ReturnType<typeof userEvent.setup>, query: string) {
    await user.click(screen.getByTestId("recipe-add-ingredient"));
    await user.click(await screen.findByTestId("ingredient-picker-input"));
    await user.paste(query);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByTestId("ingredient-picker-input")).toBeNull());
  }

  /** Add the ingredient `name` and type `grams` into its grams field, which has focus after Add */
  async function addRow(user: ReturnType<typeof userEvent.setup>, name: string, grams: string) {
    await addIngredient(user, name);
    await waitFor(() => expect(document.activeElement).toHaveAttribute("type", "number"));
    await user.keyboard(grams);
  }

  /**
   * A stand-in for a resolved WASM `Ingredient`, with the built-in `name`'s category and the values
   * of its composition; `free` is a no-op.
   */
  const stubIngredient = (name: string) => {
    /** What `read` gives for the built-in, freeing it after */
    const readBuiltIn = <T,>(read: (builtIn: Ingredient) => T): T => {
      const builtIn = wasmResources.wasmBridge.get_ingredient_by_name(name);
      try {
        return read(builtIn);
      } finally {
        builtIn.free();
      }
    };
    return {
      name,
      category: readBuiltIn((builtIn) => builtIn.category),
      get_comp: (key: CompKey) => readBuiltIn((builtIn) => builtIn.get_comp(key)),
      free: () => {},
    } as unknown as Ingredient;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    setupVitestCanvasMock();
    localStorage.clear();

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

  /** Fill slot 0 with resolved rows of the given names and grams, in order from row 0 */
  function populateRows(rows: [string, number][]) {
    rows.forEach(([name, grams], rowIdx) => {
      const row = recipeContext.recipes[0].ingredientRows[rowIdx];
      row.name = name;
      row.ingredient = stubIngredient(name);
      row.quantity = grams;
    });
    recipeContext.recipes[0].mixTotal = rows.reduce((sum, [, grams]) => sum + grams, 0);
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

  it("should render only the filled rows, in order, with no blank row to type into", () => {
    // A stored recipe can have gaps between its rows; the editor shows the rows without them.
    recipeContext.recipes[0].ingredientRows[0].name = "Whole Milk";
    recipeContext.recipes[0].ingredientRows[3].name = "Sucrose";
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(getRowNames(container)).toEqual(["Whole Milk", "Sucrose"]);
    expect(container.querySelectorAll('tbody input[type="search"]')).toHaveLength(0);
  });

  it("should show an empty table and the Add ingredient button for a new recipe", () => {
    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(getRowNames(container)).toEqual([]);
    expect(screen.getByTestId("recipe-add-ingredient")).toHaveTextContent("Add ingredient");
    expect(screen.getByTestId("recipe-row-count")).toHaveTextContent(`0 of ${RECIPE_TOTAL_ROWS}`);
  });

  it("should render table headers", () => {
    render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    expect(screen.getByText("Ingredient")).toBeInTheDocument();
    expect(screen.getByText("Qty (g)")).toBeInTheDocument();
    expect(screen.getByText("Qty (%)")).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
  });

  it("puts the grams column last, after the share of the mix", () => {
    const rows = recipeContext.recipes[0].ingredientRows;
    rows[0].name = "Whole Milk";
    rows[0].ingredient = stubIngredient("Whole Milk");
    rows[0].quantity = 50;
    recipeContext.recipes[0].mixTotal = 50;

    const { container } = render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const headers = [...container.querySelectorAll("thead tr:first-child th")].map(
      (th) => th.textContent,
    );
    expect(headers).toEqual(["Ingredient", "Qty (%)", "Qty (g)"]);
    const total = container.querySelector("thead tr:nth-child(2)")!;
    expect(total.querySelector("td:last-child")).toHaveTextContent("50");
    const row = screen.getByTestId("recipe-row-0");
    expect(row.querySelector("td:last-child input")).toBe(screen.getByTestId("recipe-row-0-qty"));
    expect(screen.getByTestId("recipe-row-0-qty")).toHaveClass("filled-input");
  });

  // ---- Add ingredient ---------------------------------------------------------------------------

  it("adds the picked ingredient as a new last row and focuses its grams", async () => {
    const user = userEvent.setup();
    populateRows([["Whole Milk", 500]]);
    const { container } = render(<RecipeEditorWithSpy />);

    await addIngredient(user, "Sucrose");

    expect(getRowNames(container)).toEqual(["Whole Milk", "Sucrose"]);
    expect(recipeContext.recipes[0].ingredientRows[1].name).toBe("Sucrose");
    await waitFor(() => expect(getIngredientQuantityElement(container, 1)).toHaveFocus());
    expect(screen.getByTestId("recipe-row-count")).toHaveTextContent(`2 of ${RECIPE_TOTAL_ROWS}`);
  });

  it("picks the exact name over longer names that start with it", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    await addIngredient(user, "Whole Milk");

    expect(getRowNames(container)).toEqual(["Whole Milk"]);
  });

  it("marks an added ingredient with its category dot", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    await addIngredient(user, "2% Milk");

    const dot = screen.getByTestId("recipe-row-0-name").previousElementSibling as HTMLElement;
    await waitFor(() => expect(dot).toHaveAttribute("data-category", Category.Dairy));
    expect(getRowNames(container)).toEqual(["2% Milk"]);
  });

  it("should update quantity on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    await addRow(user, "2% Milk", "100");

    await waitFor(() => {
      expect(setRecipeContext).toHaveBeenCalled();
      expect(getIngredientQuantityElement(container, 0).value).toBe("100");
    });
    expect(recipeContext.recipes[0].ingredientRows[0].quantity).toBe(100);
  });

  it("asks a phone for a decimal keypad on the grams, keeping a number field", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    await addRow(user, "2% Milk", "100");

    const qty = getIngredientQuantityElement(container, 0);
    expect(qty.type).toBe("number");
    expect(qty.inputMode).toBe("decimal");
  });

  it("lists every ingredient in the picker, recent picks first", async () => {
    const user = userEvent.setup();
    render(<RecipeEditorWithSpy />);
    await addIngredient(user, "Sucrose");

    await user.click(screen.getByTestId("recipe-add-ingredient"));
    // The list is virtual, so only the options in view render; each says how many there are
    const options = (await screen.findAllByTestId("ingredient-picker-option")).sort(
      (a, b) => Number(a.dataset.index) - Number(b.dataset.index),
    );
    expect(Number(options[0].getAttribute("aria-setsize"))).toBeGreaterThanOrEqual(91);
    expect(options[0]).toHaveTextContent("Sucrose");
    expect(options[0]).toHaveTextContent("in recipe");
  });

  it("finds an ingredient by its category", async () => {
    const user = userEvent.setup();
    render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-add-ingredient"));
    await user.type(await screen.findByTestId("ingredient-picker-input"), "stabilizer");

    const options = await screen.findAllByTestId("ingredient-picker-option");
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) expect(option).toHaveTextContent(/stabilizer/i);
  });

  it("opens the picker on Enter in the last row's grams, but not in an earlier row's", async () => {
    const user = userEvent.setup();
    populateRows([
      ["Whole Milk", 500],
      ["Sucrose", 100],
    ]);
    const { container } = render(<RecipeEditorWithSpy />);

    await user.type(getIngredientQuantityElement(container, 0), "{Enter}");
    expect(screen.queryByTestId("ingredient-picker-input")).toBeNull();

    await user.type(getIngredientQuantityElement(container, 1), "{Enter}");
    expect(await screen.findByTestId("ingredient-picker-input")).toHaveFocus();
  });

  it("disables Add ingredient once every row is filled", () => {
    populateRows(Array.from({ length: RECIPE_TOTAL_ROWS }, () => ["Whole Milk", 10]));
    render(<RecipeEditor {...makeRecipeEditorProps([0])} />);

    const add = screen.getByTestId("recipe-add-ingredient");
    expect(add).toBeDisabled();
    expect(add).toHaveTextContent("Recipe is full");
  });

  // ---- Remove, undo, move and replace -----------------------------------------------------------

  /** Fill slot 0 with milk, cream and sucrose, a 700 g recipe */
  function populateThreeRows() {
    populateRows([
      ["Whole Milk", 400],
      ["Whipping Cream", 200],
      ["Sucrose", 100],
    ]);
  }

  it("draws a row's grip over its dot, on hover or focus, taking no space", () => {
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    // Out of the row's flow, so the names start where they would with no grip
    const grip = screen.getByTestId("recipe-row-1-grip");
    expect(grip).toHaveClass("absolute");
    expect(grip.querySelector("svg")).toHaveClass(
      "opacity-0",
      "group-hover:opacity-100",
      "group-focus-visible/grip:opacity-100",
    );

    // The dot gives way to it; on touch, with no hover, the dot stays and is the grip
    const dot = screen.getByTestId("recipe-row-1-expand").querySelector("svg + span");
    expect(dot).toHaveClass(
      "group-hover:invisible",
      "group-has-[[data-row-grip]:focus-visible]:invisible",
    );
  });

  it("keeps the scrollbar's space in the table pane, so opening details shifts nothing", () => {
    render(<RecipeEditorWithSpy />);
    expect(screen.getByTestId("recipe-editor-table-pane")).toHaveClass("scrollbar-gutter-stable");
  });

  it("removes a row with its remove button and shifts the rows below it up", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    const { container } = render(<RecipeEditorWithSpy />);

    // A trashcan, as in the details and the toolbar's clear
    expect(screen.getByTestId("recipe-row-1-remove").querySelector("svg")).toHaveClass(
      "lucide-trash-2",
    );
    await user.click(screen.getByTestId("recipe-row-1-remove"));

    expect(getRowNames(container)).toEqual(["Whole Milk", "Sucrose"]);
    const rows = recipeContext.recipes[0].ingredientRows;
    expect(rows[1].name).toBe("Sucrose");
    expect(rows[1].quantity).toBe(100);
    expect(rows[2].name).toBe("");
    expect(recipeContext.recipes[0].mixTotal).toBe(500);
  });

  it("puts a removed row back where it was on Undo", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    recipeContext.recipes[0].ingredientRows[1].locked = true;
    const { container } = render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-1-remove"));
    const undo = screen.getByTestId("recipe-undo-remove");
    expect(undo).toHaveTextContent("Removed Whipping Cream");

    await user.click(within(undo).getByRole("button", { name: "Undo" }));

    expect(getRowNames(container)).toEqual(["Whole Milk", "Whipping Cream", "Sucrose"]);
    const cream = recipeContext.recipes[0].ingredientRows[1];
    expect(cream.quantity).toBe(200);
    expect(cream.locked).toBe(true);
    expect(screen.queryByTestId("recipe-undo-remove")).toBeNull();
  });

  it("stops offering Undo once the recipe is pasted over", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn(() => Promise.resolve("2% Milk\t100\nSucrose\t50")) },
    });
    render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-1-remove"));
    expect(screen.getByTestId("recipe-undo-remove")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /paste/i }));
    await waitFor(() => expect(screen.queryByTestId("recipe-undo-remove")).toBeNull());

    vi.unstubAllGlobals();
  });

  it("stops offering Undo once the recipe is cleared", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-1-remove"));
    expect(screen.getByTestId("recipe-undo-remove")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear/i }));
    expect(screen.queryByTestId("recipe-undo-remove")).toBeNull();
  });

  it("stops offering Undo after a while", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      populateThreeRows();
      render(<RecipeEditorWithSpy />);

      await user.click(screen.getByTestId("recipe-row-0-remove"));
      expect(screen.getByTestId("recipe-undo-remove")).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(10_000);
      expect(screen.queryByTestId("recipe-undo-remove")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("fires onUserQuantityEdit when a row is removed", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    populateThreeRows();
    render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);

    await user.click(screen.getByTestId("recipe-row-0-remove"));
    expect(onUserQuantityEdit).toHaveBeenCalled();
  });

  it("shows a row's details on its toggle, and hides them on a second press", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    const toggle = screen.getByTestId("recipe-row-0-expand");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);

    const details = screen.getByTestId("recipe-row-0-details");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", details.id);
    expect(within(details).getByText("Dairy")).toBeInTheDocument();
    expect(within(details).getByText("Per 100 g of the ingredient")).toBeInTheDocument();
    // In place, as the app's other links to entry pages open
    expect(within(details).getByRole("link", { name: "Ingredient page" })).not.toHaveAttribute(
      "target",
    );

    await user.click(toggle);
    expect(screen.queryByTestId("recipe-row-0-details")).toBeNull();
  });

  it("shows the figures that matter most for a row's ingredient category, named in full on hover", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    /** Each figure's label, with its full name as its hover title */
    const figuresOf = async (index: number) => {
      await user.click(screen.getByTestId(`recipe-row-${index}-expand`));
      const cells = [...screen.getByTestId(`recipe-row-${index}-figures`).children];
      return cells.map((cell) => [cell.firstElementChild?.textContent, cell.getAttribute("title")]);
    };

    expect(await figuresOf(0)).toEqual([
      ["Fats", "Total Fats"],
      ["MSNF", "Milk Solids Non-Fat"],
      ["Proteins", "Total Proteins"],
      ["Sugars", "Total Sugars"],
      ["PAC", "Total PAC"],
    ]);
    // A sugar has no fat or milk solids, and only its sugars among its sweeteners
    expect(await figuresOf(2)).toEqual([
      ["Solids", "Total Solids"],
      ["Sugars", "Total Sugars"],
      ["POD", "POD"],
      ["PAC", "Total PAC"],
    ]);
  });

  it("stores the recipes as the editor is left, ahead of the periodic store", () => {
    populateThreeRows();
    const { unmount } = render(<RecipeEditorWithSpy />);
    expect(localStorage.getItem(STORAGE_KEYS.recipeStores)).toBeNull();

    // As a link within the app leaves the calculator
    unmount();

    const stored = getRecipeStoresFromStorage()[0].serializedRows;
    expect(stored).toContain("Whole Milk");
    expect(stored).toContain("Sucrose");
  });

  it("stores the recipes as the page is hidden, by a reload or a page loaded anew", () => {
    populateThreeRows();
    render(<RecipeEditorWithSpy />);
    expect(localStorage.getItem(STORAGE_KEYS.recipeStores)).toBeNull();

    fireEvent(window, new Event("pagehide"));

    expect(getRecipeStoresFromStorage()[0].serializedRows).toContain("Whole Milk");
  });

  it("stores nothing over the stored recipes before restoring them, as on StrictMode's remount", () => {
    populateThreeRows();
    render(<RecipeEditorWithSpy />).unmount();
    const stored = localStorage.getItem(STORAGE_KEYS.recipeStores);
    expect(stored).toContain("Whole Milk");

    // StrictMode unmounts and remounts the editor at once, before its restored recipes render
    recipeContext = makeEmptyRecipeContext();
    render(
      <StrictMode>
        <RecipeEditorWithSpy />
      </StrictMode>,
    );

    expect(localStorage.getItem(STORAGE_KEYS.recipeStores)).toBe(stored);
  });

  /**
   * The editor as the calculator mounts it, owning a recipe context of its own, which starts empty
   * and is restored from local storage. With `loaded`, the stores a Load into wrote meanwhile.
   */
  function CalculatorEditor({ loaded }: { loaded?: RecipeStore[] }) {
    useState(() => loaded && setRecipeStoresToStorage(loaded));
    const recipeCtxState = useState(() => makeEmptyRecipeContext());
    const batchSizeState = useState<number | undefined>(undefined);
    return (
      <RecipeEditor
        recipeCtxState={recipeCtxState}
        batchSizeState={batchSizeState}
        persistKey="test-editor"
      />
    );
  }

  /** Store milk, cream and sucrose, then mount {@link CalculatorEditor} on them */
  function renderCalculatorEditorWithThreeRows() {
    populateThreeRows();
    render(<RecipeEditorWithSpy />).unmount();
    return renderWithRetainedState(<CalculatorEditor />);
  }

  it("opens the row whose details showed again on return, though its rows start anew", async () => {
    const user = userEvent.setup();
    const { leaveAndReturn } = renderCalculatorEditorWithThreeRows();
    await user.click(await screen.findByTestId("recipe-row-1-expand"));

    leaveAndReturn();

    const details = await screen.findByTestId("recipe-row-1-details");
    expect(within(details).getByText("Dairy")).toBeInTheDocument();
    expect(screen.queryByTestId("recipe-row-0-details")).toBeNull();
  });

  it("opens no row's details on return when the slot's recipe changed meanwhile", async () => {
    const user = userEvent.setup();
    const { leaveAndReturn } = renderCalculatorEditorWithThreeRows();
    await user.click(await screen.findByTestId("recipe-row-1-expand"));

    const loaded = getRecipeStoresFromStorage();
    loaded[0].serializedRows = loaded[0].serializedRows.replace("Whipping Cream", "Half and Half");
    leaveAndReturn(<CalculatorEditor loaded={loaded} />);

    expect(await screen.findByTestId("recipe-row-1-name")).toHaveTextContent("Half and Half");
    expect(screen.queryByTestId("recipe-row-1-details")).toBeNull();
  });

  it("opens no row's details when none showed as it was left", async () => {
    const { leaveAndReturn } = renderCalculatorEditorWithThreeRows();
    await screen.findByTestId("recipe-row-1-expand");

    leaveAndReturn();

    await screen.findByTestId("recipe-row-1-expand");
    expect(screen.queryAllByTestId(/^recipe-row-\d+-details$/)).toHaveLength(0);
  });

  it("opens a row's details from its name too, the chevron and name being one toggle", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    const toggle = screen.getByTestId("recipe-row-0-expand");
    const name = screen.getByTestId("recipe-row-0-name");
    expect(toggle).toContainElement(name);
    // The chevron leads the toggle, in front of the name, with no column of its own
    expect(toggle.firstElementChild?.tagName.toLowerCase()).toBe("svg");
    expect(screen.getByTestId("recipe-row-0").children).toHaveLength(3);

    await user.click(name);
    expect(screen.getByTestId("recipe-row-0-details")).toBeInTheDocument();
    await user.click(name);
    expect(screen.queryByTestId("recipe-row-0-details")).toBeNull();
  });

  it("lays a row's details out in two lines: Replace, then Lock, Up, Down and Remove last", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);
    await user.click(screen.getByTestId("recipe-row-1-expand"));

    const replace = screen.getByTestId("recipe-row-1-replace");
    const buttons = screen.getByTestId("recipe-row-1-lock").parentElement!;
    expect(buttons).not.toHaveClass("flex-wrap");
    expect(replace).toHaveClass("w-full");
    expect(buttons).not.toContainElement(replace);
    expect([...buttons.children].map((el) => el.getAttribute("data-testid"))).toEqual([
      "recipe-row-1-lock",
      "recipe-row-1-up",
      "recipe-row-1-down",
      "recipe-row-1-details-remove",
    ]);
    // Remove is pinned to the far end, so it stays put whatever the others show
    expect(screen.getByTestId("recipe-row-1-details-remove")).toHaveClass("ml-auto");
    // The buttons keep a name when a narrow panel hides their text for the icon alone
    expect(screen.getByTestId("recipe-row-1-up")).toHaveAccessibleName("Move Whipping Cream up");
  });

  it("moves a row down and up from its details", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    const { container } = render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-0-expand"));
    expect(screen.getByTestId("recipe-row-0-up")).toBeDisabled();
    await user.click(screen.getByTestId("recipe-row-0-down"));

    expect(getRowNames(container)).toEqual(["Whipping Cream", "Whole Milk", "Sucrose"]);
    expect(recipeContext.recipes[0].ingredientRows[1].name).toBe("Whole Milk");
    expect(recipeContext.recipes[0].ingredientRows[1].quantity).toBe(400);

    // The details follow the row to its new place.
    await user.click(screen.getByTestId("recipe-row-1-up"));
    expect(getRowNames(container)).toEqual(["Whole Milk", "Whipping Cream", "Sucrose"]);
    expect(screen.getByTestId("recipe-row-0-details")).toBeInTheDocument();
  });

  it("disables Down on the last row", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-2-expand"));
    expect(screen.getByTestId("recipe-row-2-down")).toBeDisabled();
    expect(screen.getByTestId("recipe-row-2-up")).toBeEnabled();
  });

  it("removes a row from its details too", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    const { container } = render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-0-expand"));
    await user.click(screen.getByTestId("recipe-row-0-details-remove"));

    expect(getRowNames(container)).toEqual(["Whipping Cream", "Sucrose"]);
    expect(screen.queryByTestId("recipe-row-0-details")).toBeNull();
  });

  it("replaces a row's ingredient from its details, keeping its grams", async () => {
    const user = userEvent.setup();
    populateThreeRows();
    const { container } = render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-2-expand"));
    await user.click(screen.getByTestId("recipe-row-2-replace"));
    await user.type(await screen.findByLabelText("Replace with…"), "Dextrose{Enter}");

    await waitFor(() => {
      expect(getRowNames(container)).toEqual(["Whole Milk", "Whipping Cream", "Dextrose"]);
    });
    expect(recipeContext.recipes[0].ingredientRows[2].quantity).toBe(100);
  });

  it("flags a row whose name is not an ingredient, and says so in its details", async () => {
    const user = userEvent.setup();
    recipeContext.recipes[0].ingredientRows[0].name = "Invalid Ingredient";
    recipeContext.recipes[0].ingredientRows[1].name = "2% Milk";
    render(<RecipeEditorWithSpy />);

    expect(screen.getByTestId("recipe-row-0-name")).toHaveClass("text-red-500");
    expect(screen.getByTestId("recipe-row-1-name")).not.toHaveClass("text-red-500");

    await user.click(screen.getByTestId("recipe-row-0-expand"));
    expect(screen.getByTestId("recipe-row-0-details")).toHaveTextContent(
      "No ingredient is named “Invalid Ingredient”",
    );
  });

  // ---- Batch size and Scale ---------------------------------------------------------------------

  describe("Batch size", () => {
    /** Fill rows 0 and 1 with 300 g of milk and 100 g of sucrose, a 400 g recipe */
    function fillRecipe() {
      populateRows([
        ["2% Milk", 300],
        ["Sucrose", 100],
      ]);
    }

    it("draws Batch and Evap as filled fields, like the rows' grams", () => {
      render(<RecipeEditorWithSpy />);

      expect(screen.getByTestId("recipe-batch-size")).toHaveClass("filled-input");
      expect(screen.getByTestId("recipe-evaporation-grams")).toHaveClass("filled-input");
    });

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

    it("shows the recipe's total as a hint until a batch size is entered", () => {
      fillRecipe();
      render(<RecipeEditorWithSpy />);

      const input = screen.getByTestId("recipe-batch-size");
      expect(input).toHaveValue(null);
      expect(input).toHaveAttribute("placeholder", "400");
      expect(screen.getByTestId("recipe-scale-button")).toBeDisabled();
    });

    it("rescales every amount and the evaporation to the batch size on Scale", async () => {
      const user = userEvent.setup();
      fillRecipe();
      const { container } = render(<RecipeEditorWithSpy />);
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
      fillRecipe();
      const { container } = render(<RecipeEditorWithSpy />);

      await user.type(screen.getByTestId("recipe-batch-size"), "200{Enter}");

      expect(getIngredientQuantityElement(container, 0).value).toBe("150");
      expect(getIngredientQuantityElement(container, 1).value).toBe("50");
    });

    it("disables Scale once the recipe makes the batch size", async () => {
      const user = userEvent.setup();
      fillRecipe();
      render(<RecipeEditorWithSpy />);

      await user.type(screen.getByTestId("recipe-batch-size"), "400");
      expect(screen.getByTestId("recipe-scale-button")).toBeDisabled();
    });

    it("does not fire onUserQuantityEdit on Scale, as it only resizes the recipe", async () => {
      const user = userEvent.setup();
      const onUserQuantityEdit = vi.fn();
      fillRecipe();
      render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);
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
    populateRows([["Whole Milk", 500]]);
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

  it("does not fire onUserQuantityEdit when an ingredient is added or moved", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    populateRows([["Whole Milk", 500]]);
    render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);

    await addIngredient(user, "Sucrose");
    await user.click(screen.getByTestId("recipe-row-1-expand"));
    await user.click(screen.getByTestId("recipe-row-1-up"));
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

  /** Show the details of the row at slot `index`, where its lock toggle is */
  async function expandRow(user: ReturnType<typeof userEvent.setup>, index: number) {
    await user.click(screen.getByTestId(`recipe-row-${index}-expand`));
    return screen.getByTestId(`recipe-row-${index}-lock`);
  }

  it("offers no lock for a row with no amount, in its details or in the row", async () => {
    const user = userEvent.setup();
    render(<RecipeEditorWithSpy />);
    await addIngredient(user, "Whole Milk");

    expect(await expandRow(user, 0)).toBeDisabled();
    expect(screen.queryByTestId("recipe-row-0-lock-toggle")).toBeNull();
  });

  it("lets a zero-amount row be locked (locking pins it out of the balance)", async () => {
    const user = userEvent.setup();
    render(<RecipeEditorWithSpy />);
    await addRow(user, "Whole Milk", "0");

    const lockButton = await expandRow(user, 0);
    expect(lockButton).toHaveAttribute("aria-pressed", "false");
    await user.click(lockButton);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
    });
  });

  it("locks a row from its details, shows the lock in the row, and unlocks from there", async () => {
    const user = userEvent.setup();
    populateRows([["Whole Milk", 100]]);
    render(<RecipeEditorWithSpy />);

    const lockButton = await expandRow(user, 0);
    expect(lockButton).toHaveAttribute("aria-pressed", "false");
    expect(lockButton).toHaveTextContent("Lock for balancing");
    const rowLock = screen.getByTestId("recipe-row-0-lock-toggle");
    expect(rowLock).toHaveAttribute("aria-pressed", "false");
    expect(rowLock).toHaveClass("opacity-0", "group-hover:opacity-60", "pointer-coarse:hidden");

    await user.click(lockButton);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "true");
    });
    expect(recipeContext.recipes[0].ingredientRows[0].locked).toBe(true);
    // A locked row shows its lock whether hovered or not, touch included
    expect(rowLock).toHaveAttribute("aria-pressed", "true");
    expect(rowLock).not.toHaveClass("opacity-0");
    expect(rowLock).not.toHaveClass("pointer-coarse:hidden");

    await user.click(rowLock);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock")).toHaveAttribute("aria-pressed", "false");
    });
    expect(rowLock).toHaveAttribute("aria-pressed", "false");
  });

  it("locks and unlocks a row from the lock toggle in the row, details closed", async () => {
    const user = userEvent.setup();
    populateRows([["Whole Milk", 100]]);
    render(<RecipeEditorWithSpy />);

    await user.click(screen.getByTestId("recipe-row-0-lock-toggle"));
    await waitFor(() => {
      expect(recipeContext.recipes[0].ingredientRows[0].locked).toBe(true);
    });
    expect(screen.getByTestId("recipe-row-0-lock-toggle")).toHaveAccessibleName(
      "Unlock Whole Milk",
    );
    expect(screen.queryByTestId("recipe-row-0-details")).toBeNull();

    await user.click(screen.getByTestId("recipe-row-0-lock-toggle"));
    await waitFor(() => {
      expect(recipeContext.recipes[0].ingredientRows[0].locked).toBeFalsy();
    });
  });

  it("offers no lock on a reference recipe's rows", async () => {
    const user = userEvent.setup();
    recipeContext.recipes[1].ingredientRows[0].name = "Whole Milk";
    recipeContext.recipes[1].ingredientRows[0].quantity = 100;
    const { container } = render(<RecipeEditorWithSpy />);
    selectRecipeSlot(container, "Ref A");

    await user.click(screen.getByTestId("recipe-row-0-expand"));
    expect(screen.getByTestId("recipe-row-0-details")).toBeInTheDocument();
    expect(screen.queryByTestId("recipe-row-0-lock")).toBeNull();
  });

  it("does not fire onUserQuantityEdit when a lock is toggled (keeps continuous-balance mode on)", async () => {
    const user = userEvent.setup();
    const onUserQuantityEdit = vi.fn();
    populateRows([["Whole Milk", 100]]);
    render(<RecipeEditorWithSpy onUserQuantityEdit={onUserQuantityEdit} />);

    await user.click(await expandRow(user, 0));
    expect(onUserQuantityEdit).not.toHaveBeenCalled();
  });

  it("shows no lock-all control until at least one row is lockable", () => {
    const { container } = render(<RecipeEditorWithSpy />);
    expect(container.querySelector('[data-testid="recipe-lock-all"]')).toBeNull();
  });

  it("lock-all pins every lockable row, then unlocks them all", async () => {
    const user = userEvent.setup();
    populateRows([
      ["Whole Milk", 100],
      ["Whipping Cream", 100],
    ]);
    render(<RecipeEditorWithSpy />);

    const lockAll = await screen.findByTestId("recipe-lock-all");
    expect(lockAll).toHaveAttribute("aria-pressed", "false");

    await user.click(lockAll);
    await waitFor(() => {
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByTestId("recipe-row-0-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(screen.getByTestId("recipe-row-1-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    await user.click(screen.getByTestId("recipe-lock-all"));
    await waitFor(() => {
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByTestId("recipe-row-0-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(screen.getByTestId("recipe-row-1-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });

  it("lock-all reads unlocked while only some rows are locked, then locks the rest", async () => {
    const user = userEvent.setup();
    populateRows([
      ["Whole Milk", 100],
      ["Whipping Cream", 100],
    ]);
    render(<RecipeEditorWithSpy />);

    await user.click(await expandRow(user, 0)); // lock only row 0
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-0-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
    // Not all rows are locked, so the totals toggle still reads unlocked.
    expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByTestId("recipe-lock-all"));
    await waitFor(() => {
      expect(screen.getByTestId("recipe-row-1-lock-toggle")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(screen.getByTestId("recipe-lock-all")).toHaveAttribute("aria-pressed", "true");
    });
  });

  // ---- Display ----------------------------------------------------------------------------------

  it("should display mix total when ingredients have quantities", () => {
    populateRows([
      ["Whole Milk", 50],
      ["Sucrose", 30],
    ]);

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

  it("outlines an orphan quantity (no valid ingredient) and shows no percentage for it", () => {
    // A quantity on a row whose name is not an ingredient is an orphan: it isn't counted.
    recipeContext.recipes[0].ingredientRows[0].name = "Invalid Ingredient";
    recipeContext.recipes[0].ingredientRows[0].quantity = 50;
    const { container } = render(<RecipeEditorWithSpy />);

    expect(getIngredientQuantityElement(container, 0).className).toContain("outline-red-400");

    const percentageCells = container.querySelectorAll("tbody td.comp-val");
    expect(percentageCells[0].textContent?.trim()).toBe("");
  });

  it("should update and display mix total on input", async () => {
    const user = userEvent.setup();
    const { container } = render(<RecipeEditorWithSpy />);

    // Add each ingredient so its quantity resolves to a valid ingredient and counts in the total.
    await addIngredient(user, "Whole Milk");
    await addIngredient(user, "Sucrose");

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

    expect(getCheckedRecipeSlotLabel(container)).toBe("Recipe");
    await waitFor(() => {
      expect(getRowNames(container)).toEqual(["Ingredient A"]);
      expect(getIngredientQuantityElement(container, 0).value).toBe("10");
    });

    selectRecipeSlot(container, "Ref A");
    expect(getCheckedRecipeSlotLabel(container)).toBe("Ref A");
    await waitFor(() => {
      expect(getRowNames(container)).toEqual(["Ingredient B"]);
      expect(getIngredientQuantityElement(container, 0).value).toBe("20");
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

  // ---- WASM interoperability --------------------------------------------------------------------

  const mockIngredient = new Ingredient("2% Milk", TsCategory.Dairy, new Composition());

  it("should WasmBridge.get_ingredient_by_name when an ingredient is added", async () => {
    const user = userEvent.setup();
    const get_ingredient_by_name_spy = vi.spyOn(wasmResources.wasmBridge, "get_ingredient_by_name");
    get_ingredient_by_name_spy.mockReturnValue(mockIngredient);

    render(<RecipeEditorWithSpy />);
    await addIngredient(user, "2% Milk");

    await waitFor(() => {
      expect(get_ingredient_by_name_spy).toHaveBeenCalledWith("2% Milk");
      expect(recipeContext.recipes[0].ingredientRows[0].ingredient).toBe(mockIngredient);
    });
  });

  it("should not set WASM object in context in a bad state", async () => {
    const user = userEvent.setup();
    vi.mocked(into_ingredient_from_spec).mockReturnValue(mockIngredient);

    const { container } = render(<RecipeEditorWithSpy />);
    await addRow(user, "2% Milk", "100");

    await waitFor(() => {
      expect(getIngredientQuantityElement(container, 0).value).toBe("100");
    });

    // If we got here without "null pointer passed to rust", the test passes
    expect(getRowNames(container)).toEqual(["2% Milk"]);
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
