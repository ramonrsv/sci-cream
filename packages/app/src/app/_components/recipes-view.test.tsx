import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

import { GelatoBase, Style } from "@workspace/sci-cream";

import { MAX_RECIPES } from "@/lib/styles/sizes";
import {
  RecipeSearch,
  type GroupedRecipe,
  type RecipeSearchProps,
} from "@/app/_components/recipe-search";
import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { useSession } from "next-auth/react";
import {
  deleteUserRecipe,
  deleteUserRecipeVersion,
  updateUserRecipeVersion,
  type SavedRecipeJson,
  type SavedRecipeVersionJson,
} from "@/lib/data/recipes";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";
import { useSessionResources, type SessionResources } from "@/lib/resources/session";
import type { WasmResourcesState } from "@/lib/resources/wasm";

import { RecipesView } from "./recipes-view";
import type { RecipeStore } from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: vi.fn(() => ({ push: mockPush })) }));
vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
}));
// These tests assert the wiring, not the payload, so every action reports a bare success.
// Written out rather than shared, the factory being hoisted above any top-level binding.
vi.mock("@/lib/data/recipes", () => ({
  deleteUserRecipe: vi.fn().mockResolvedValue({ ok: true, value: null }),
  deleteUserRecipeVersion: vi.fn().mockResolvedValue({ ok: true, value: null }),
  updateUserRecipeVersion: vi.fn().mockResolvedValue({ ok: true, value: null }),
  setUserRecipeFavourite: vi.fn().mockResolvedValue({ ok: true, value: null }),
}));
vi.mock("@/lib/resources/session", () => ({ useSessionResources: vi.fn() }));
vi.mock("@/app/_components/recipe-search", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/_components/recipe-search")>();
  return { ...actual, RecipeSearch: vi.fn(() => null) };
});

/** Spy for the shared-cache refresh the page invokes after a recipe mutation. */
const refreshUserRecipes = vi.fn().mockResolvedValue(undefined);

/** Drive the page's saved-recipes source via the (mocked) session-resources context. */
function mockSessionResources(savedRecipes: SavedRecipeJson[] = [], savedRecipesLoaded = true) {
  vi.mocked(useSessionResources).mockReturnValue({
    // The recipes page only reads the saved recipes, whether loaded, and the refresh.
    wasmResourcesState: [] as unknown as WasmResourcesState,
    savedRecipes,
    savedRecipesLoaded,
    userIngredientSpecs: [],
    refreshUserRecipes,
    refreshUserIngredients: vi.fn().mockResolvedValue(undefined),
    savedBatches: [],
    userIngredientSpecsLoaded: true,
    savedBatchesLoaded: true,
    refreshUserBatches: vi.fn().mockResolvedValue(undefined),
  } satisfies SessionResources);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns the props passed to the most recent RecipeSearch render */
function capturedProps(): RecipeSearchProps {
  return vi.mocked(RecipeSearch).mock.calls.at(-1)![0];
}

const version: SavedRecipeVersionJson = {
  version: 1,
  recipe: [
    ["Heavy Cream", 500],
    ["Sucrose", 100],
  ],
  createdAt: "2026-05-17T00:00:00.000Z",
};

const entry: GroupedRecipe = {
  id: "saved-42",
  recipeId: 42,
  name: "Standard Base",
  author: "Underbelly",
  versions: [version],
};

// ---------------------------------------------------------------------------
// RecipesView
// ---------------------------------------------------------------------------

describe("RecipesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockSessionResources();
    // mockReturnValue overrides persist across tests; reset to the unauthenticated default
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "unauthenticated",
      update: vi.fn(),
    });
  });

  afterEach(cleanup);

  it("renders a RecipeSearch component", () => {
    render(<RecipesView />);
    expect(RecipeSearch).toHaveBeenCalledTimes(1);
  });

  it("passes all slot indices (0..MAX_RECIPES-1) to RecipeSearch", () => {
    render(<RecipesView />);
    expect(capturedProps().slots).toEqual(Array.from({ length: MAX_RECIPES }, (_, i) => i));
  });

  it.each([
    { status: "loading", loaded: false, pending: true },
    { status: "authenticated", loaded: false, pending: true },
    { status: "authenticated", loaded: true, pending: false },
    { status: "unauthenticated", loaded: false, pending: false },
  ])(
    "passes savedRecipesPending $pending when $status with recipes loaded $loaded",
    ({ status, loaded, pending }) => {
      vi.mocked(useSession).mockReturnValue({ status } as ReturnType<typeof useSession>);
      mockSessionResources([], loaded);
      render(<RecipesView />);
      expect(capturedProps().savedRecipesPending).toBe(pending);
    },
  );

  describe("onDeleteSavedRecipe wiring", () => {
    it("does not pass an onDeleteSavedRecipe when the user is not signed in", () => {
      render(<RecipesView />);
      expect(capturedProps().onDeleteSavedRecipe).toBeUndefined();
    });

    it("passes an onDeleteSavedRecipe when the user is signed in", () => {
      vi.mocked(useSession).mockReturnValueOnce({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });
      render(<RecipesView />);
      expect(capturedProps().onDeleteSavedRecipe).toBeDefined();
    });

    it("invoking onDeleteSavedRecipe calls deleteUserRecipe with the recipe id, then refreshes the shared cache", async () => {
      vi.mocked(useSession).mockReturnValue({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });

      render(<RecipesView />);
      await capturedProps().onDeleteSavedRecipe!(entry);

      expect(deleteUserRecipe).toHaveBeenCalledWith(42);
      expect(refreshUserRecipes).toHaveBeenCalled();
    });
  });

  describe("onDeleteSavedRecipeVersion wiring", () => {
    it("invoking onDeleteSavedRecipeVersion calls deleteUserRecipeVersion with id+version", async () => {
      vi.mocked(useSession).mockReturnValue({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });

      render(<RecipesView />);
      await capturedProps().onDeleteSavedRecipeVersion!(entry, version);

      expect(deleteUserRecipeVersion).toHaveBeenCalledWith(42, 1);
    });
  });

  describe("onUpdateSavedRecipeVersion wiring", () => {
    it("does not pass an onUpdateSavedRecipeVersion when the user is not signed in", () => {
      render(<RecipesView />);
      expect(capturedProps().onUpdateSavedRecipeVersion).toBeUndefined();
    });

    it("passes an onUpdateSavedRecipeVersion when the user is signed in", () => {
      vi.mocked(useSession).mockReturnValueOnce({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });
      render(<RecipesView />);
      expect(capturedProps().onUpdateSavedRecipeVersion).toBeDefined();
    });

    it("forwards the meta to updateUserRecipeVersion, then refreshes the shared cache", async () => {
      vi.mocked(useSession).mockReturnValue({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });

      render(<RecipesView />);
      await capturedProps().onUpdateSavedRecipeVersion!(entry, version, {
        versionName: "3.1",
        label: "first cut",
        comments: "Tasty.",
      });

      expect(updateUserRecipeVersion).toHaveBeenCalledWith(42, 1, {
        versionName: "3.1",
        label: "first cut",
        comments: "Tasty.",
      });
      expect(refreshUserRecipes).toHaveBeenCalled();
    });

    it("forwards nulls unchanged (the editor already maps cleared fields to null)", async () => {
      vi.mocked(useSession).mockReturnValue({
        data: { user: { email: "a@b.c" }, expires: "" },
        status: "authenticated",
        update: vi.fn(),
      });

      render(<RecipesView />);
      await capturedProps().onUpdateSavedRecipeVersion!(entry, version, {
        versionName: null,
        label: null,
        comments: null,
      });

      expect(updateUserRecipeVersion).toHaveBeenCalledWith(42, 1, {
        versionName: null,
        label: null,
        comments: null,
      });
    });
  });

  describe("handleLoadRecipe", () => {
    it("writes the recipe to the target slot in localStorage with recipeId + versionNumber", () => {
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(entry, version, 1);

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores)!) as RecipeStore[];
      expect(stored[1].serializedRows).toBe("Heavy Cream\t500\nSucrose\t100");
      expect(stored[1].savedRef).toEqual({ recipeId: 42, versionNumber: 1 });
    });

    it("uses the entry name as the stored recipe name", () => {
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(entry, version, 0);

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores)!) as RecipeStore[];
      expect(stored[0].name).toBe("Standard Base");
    });

    it("omits recipeId/versionNumber for embedded entries", () => {
      const embedded: GroupedRecipe = {
        id: "Embedded",
        name: "Embedded",
        versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
      };
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(embedded, embedded.versions[0], 0);

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores)!) as RecipeStore[];
      expect(stored[0].savedRef).toBeUndefined();
    });

    it("has the calculator grade a built-in loaded into the main slot as its own style", () => {
      const gelato: GroupedRecipe = {
        id: "Corvitto: White Cream",
        name: "White Cream",
        profile: { style: Style.Gelato, base: GelatoBase.White, flavors: [] },
        versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
      };
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(gelato, gelato.versions[0], 0);

      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.calculatorProfile)!)).toEqual({
        style: Style.Gelato,
        base: "auto",
        flavors: "auto",
      });
    });

    it("leaves the calculator's profile when a built-in loads into a reference slot", () => {
      const gelato: GroupedRecipe = {
        id: "Corvitto: White Cream",
        name: "White Cream",
        profile: { style: Style.Gelato, base: GelatoBase.White, flavors: [] },
        versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
      };
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(gelato, gelato.versions[0], 1);

      expect(localStorage.getItem(STORAGE_KEYS.calculatorProfile)).toBeNull();
    });

    it("does not modify other slots", () => {
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(entry, version, 1);

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores)!) as RecipeStore[];
      expect(stored[0].serializedRows).toBe("");
      expect(stored[2].serializedRows).toBe("");
    });

    it("navigates to /calculator, leaving the slot out of the URL", () => {
      render(<RecipesView />);
      capturedProps().onLoadRecipe!(entry, version, 2);
      expect(mockPush).toHaveBeenCalledWith("/calculator");
    });

    it("opens the calculator's editor on the slot it loaded into", () => {
      const store = new Map<string, unknown>();
      render(
        <RetainedStateContext value={store}>
          <RecipesView />
        </RetainedStateContext>,
      );

      capturedProps().onLoadRecipe!(entry, version, 2);

      expect(store.get(recipeIdxKey(STORAGE_KEYS.recipeEditorPanel))).toBe(2);
    });

    it("serializes each recipe row as name<tab>quantity", () => {
      const multiRowVersion: SavedRecipeVersionJson = {
        version: 1,
        recipe: [
          ["Whole Milk", 700],
          ["Skimmed Milk Powder", 80],
          ["Sucrose", 120],
        ],
        createdAt: "",
      };
      const multiRowEntry: GroupedRecipe = {
        id: "Test",
        name: "Test",
        versions: [multiRowVersion],
      };

      render(<RecipesView />);
      capturedProps().onLoadRecipe!(multiRowEntry, multiRowVersion, 0);

      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores)!) as RecipeStore[];
      expect(stored[0].serializedRows).toBe(
        "Whole Milk\t700\nSkimmed Milk Powder\t80\nSucrose\t120",
      );
    });
  });
});
