import "@testing-library/jest-dom/vitest";

import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

import {
  makeEmptyRecipeContext,
  type RecipeContext,
  RecipeContextState,
} from "@/lib/recipe/recipe";
import { makeWasmResourcesFromEmbeddedData, WasmResources } from "@/lib/resources/wasm";
import { useSessionResources, type SessionResources } from "@/lib/resources/session";
import { RecipeEditorPanel } from "./recipe-editor-panel";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
}));

vi.mock("@/lib/data/recipes", () => ({ upsertUserRecipe: vi.fn() }));

vi.mock("@/lib/resources/session", () => ({ useSessionResources: vi.fn() }));

describe("RecipeEditorPanel", () => {
  let recipeContext: RecipeContext;
  let wasmResources: WasmResources;

  beforeEach(() => {
    vi.clearAllMocks();
    setupVitestCanvasMock();
    localStorage.clear();

    recipeContext = makeEmptyRecipeContext();
    wasmResources = makeWasmResourcesFromEmbeddedData();

    vi.mocked(useSessionResources).mockReturnValue({
      wasmResourcesState: [wasmResources, vi.fn()],
      savedRecipes: [],
      userIngredientSpecs: [],
      refreshUserRecipes: vi.fn().mockResolvedValue(undefined),
      refreshUserIngredients: vi.fn().mockResolvedValue(undefined),
      savedBatches: [],
      userIngredientSpecsLoaded: true,
      savedBatchesLoaded: true,
      savedRecipesLoaded: true,
      refreshUserBatches: vi.fn().mockResolvedValue(undefined),
    } satisfies SessionResources);
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  const makePanelProps = () => ({
    recipeCtxState: [recipeContext, vi.fn()] as RecipeContextState,
    batchSizeState: [undefined, vi.fn()] as [number | undefined, () => void],
  });

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const { container } = render(<RecipeEditorPanel {...makePanelProps()} />);
      expect(container.querySelector("#recipe-editor-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const { container } = render(<RecipeEditorPanel {...makePanelProps()} />);
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const { container } = render(<RecipeEditorPanel {...makePanelProps()} />);
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });
  });
});
