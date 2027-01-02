import "@testing-library/jest-dom/vitest";

import { StrictMode } from "react";
import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, act, waitFor } from "@testing-library/react";

import { type RecipeEntryJson } from "@workspace/sci-cream";
import { makeWasmResources, useSeededWasmResources } from "@/lib/resources/wasm";
import {
  RecipeSearch,
  adaptEmbeddedToGrouped,
  recipeMatchesQuery,
  type GroupedRecipe,
} from "./recipe-search";
import type { SavedRecipeJson } from "@/lib/data/recipes";
import type { IngredientTransfer } from "@/lib/data/ingredients";
import { SessionResourcesContext, type SessionResources } from "@/lib/resources/session";
import { RATING_GLYPHS, Rating } from "@/lib/rating";
import {
  getSelectOptionLabelsByLabel,
  getSelectedOptionLabel,
  getSelectedOptionLabelByLabel,
  selectOptionByLabel,
} from "@/__tests__/unit/select";
import { QtyToggle, QTY_TOGGLE_SHORT_LABELS } from "@/app/_elements/selects/qty-toggle-select";
import {
  RATING_FILTER_SHORT_LABELS,
  RatingFilter,
} from "@/app/_elements/selects/rating-filter-select";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { setQtyToggle } from "@/__tests__/unit/util";
import { renderWithRetainedState } from "@/__tests__/unit/retained-state";
import { stubWideViewport, unstubWideViewport } from "@/__tests__/unit/wide-viewport";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
}));

vi.mock("@/lib/data/ingredients", () => ({
  fetchAllUserIngredientSpecs: vi.fn().mockResolvedValue([]),
}));

// `tables/recipe` is in this tree and imports the saved-recipe actions. Stubbing them draws the
// boundary Next.js would around a `"use server"` module; the runner otherwise loads NextAuth.
vi.mock("@/lib/data/recipes", () => ({
  createUserRecipe: vi.fn(),
  createUserRecipeVersion: vi.fn(),
  renameUserRecipe: vi.fn(),
  updateUserRecipeVersion: vi.fn(),
}));

const MOCK_EMBEDDED_ENTRIES = vi.hoisted((): RecipeEntryJson[] => [
  {
    name: "Standard Base",
    author: "Alice",
    recipe: [
      ["Heavy Cream", 500],
      ["Sucrose", 100],
    ],
    comments: "A classic base recipe.",
  },
  {
    name: "Chocolate Mix",
    author: "Carol",
    recipe: [
      ["Whole Milk", 400],
      ["Cocoa Powder, 22/24% Fat", 50],
    ],
    evaporation: 150,
  },
  // From `underbelly.md`, whose file intro the real lookup finds by these recipe IDs
  {
    name: "French Variation",
    author: "Underbelly",
    recipe: [
      ["Whole Milk", 600],
      ["Sucrose", 150],
    ],
    comments: "Notes on this variation.",
  },
  {
    name: "Light Variation",
    author: "Underbelly",
    recipe: [
      ["Whole Milk", 700],
      ["Sucrose", 120],
    ],
  },
]);

vi.mock("@workspace/sci-cream", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/sci-cream")>();
  return { ...actual, allRecipeEntries: MOCK_EMBEDDED_ENTRIES };
});

vi.mock("@/lib/resources/wasm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/resources/wasm")>();
  return { ...actual, useSeededWasmResources: vi.fn() };
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const groupedEmbedded1: GroupedRecipe = {
  id: "Alice: Standard Base",
  name: "Standard Base",
  author: "Alice",
  versions: [
    {
      version: 1,
      recipe: [
        ["Heavy Cream", 500],
        ["Sucrose", 100],
      ],
      createdAt: "",
    },
  ],
};

const groupedEmbedded2: GroupedRecipe = {
  id: "Chocolate Mix",
  name: "Chocolate Mix",
  versions: [
    {
      version: 1,
      recipe: [
        ["Whole Milk", 400],
        ["Cocoa Powder, 22/24% Fat", 50],
      ],
      createdAt: "",
    },
  ],
};

// ---------------------------------------------------------------------------
// recipeMatchesQuery
// ---------------------------------------------------------------------------

describe("recipeMatchesQuery", () => {
  it("matches name (case-insensitive against the entry side)", () => {
    expect(recipeMatchesQuery(groupedEmbedded1, "standard")).toBe(true);
  });

  it("matches a partial name", () => {
    expect(recipeMatchesQuery(groupedEmbedded2, "choc")).toBe(true);
  });

  it("matches author", () => {
    expect(recipeMatchesQuery(groupedEmbedded1, "alice")).toBe(true);
  });

  it("does not match an author query against an entry with no author field", () => {
    expect(recipeMatchesQuery(groupedEmbedded2, "alice")).toBe(false);
  });

  it("matches an ingredient name across any version", () => {
    expect(recipeMatchesQuery(groupedEmbedded2, "cocoa")).toBe(true);
  });

  it("matches a partial ingredient name", () => {
    expect(recipeMatchesQuery(groupedEmbedded1, "crea")).toBe(true);
  });

  it("returns false when no field matches", () => {
    expect(recipeMatchesQuery(groupedEmbedded1, "zzz-no-match")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// adaptEmbeddedToGrouped
// ---------------------------------------------------------------------------

describe("adaptEmbeddedToGrouped", () => {
  it("carries an embedded entry's evaporation onto its single version", () => {
    const grouped = adaptEmbeddedToGrouped({
      name: "Chocolate Ice Cream",
      recipe: [["Whole Milk", 1000]],
      evaporation: 150,
    });
    expect(grouped.versions[0].evaporation).toBe(150);
  });

  it("omits evaporation for an entry without any", () => {
    const grouped = adaptEmbeddedToGrouped({ name: "Plain", recipe: [["Whole Milk", 1000]] });
    expect("evaporation" in grouped.versions[0]).toBe(false);
  });

  it("attaches the intro of the data file a built-in recipe comes from", () => {
    const grouped = adaptEmbeddedToGrouped({
      name: "Standard Base",
      author: "Underbelly",
      recipe: [["Whole Milk", 1000]],
    });
    expect(grouped.intro?.title).toBe("Underbelly Recipes");
  });

  it("omits the intro for an entry from no data file", () => {
    const grouped = adaptEmbeddedToGrouped({ name: "Plain", recipe: [["Whole Milk", 1000]] });
    expect("intro" in grouped).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// RecipeSearch
// ---------------------------------------------------------------------------

describe("RecipeSearch", () => {
  // The two-column layout; `entity-search.test.tsx` covers the phone one, alike for every search,
  // and "tabs on a phone" the open recipe's own
  beforeEach(stubWideViewport);
  afterEach(unstubWideViewport);

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    setupVitestCanvasMock();

    const { Bridge, new_ingredient_database_seeded_from_embedded_data } =
      await import("@workspace/sci-cream");
    const bridge = new Bridge(new_ingredient_database_seeded_from_embedded_data());
    const resources = makeWasmResources(bridge);
    vi.mocked(useSeededWasmResources).mockReturnValue([resources, vi.fn()]);
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  describe("initial render", () => {
    it("renders the #recipe-search container", () => {
      const { container } = render(<RecipeSearch />);
      expect(container.querySelector("#recipe-search")).toBeInTheDocument();
    });

    it("renders the search input", () => {
      render(<RecipeSearch />);
      expect(
        screen.getByPlaceholderText("Search by name, author, or ingredient…"),
      ).toBeInTheDocument();
    });

    it("renders All, Built-in, and Saved source filter buttons", () => {
      render(<RecipeSearch />);
      expect(screen.getByRole("radio", { name: "All" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Built-in" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Saved" })).toBeInTheDocument();
    });

    it("shows the empty state prompt when no recipe is selected", () => {
      render(<RecipeSearch />);
      expect(screen.getByText("Select a recipe to see details")).toBeInTheDocument();
    });

    it("renders the embedded recipe names in the list", () => {
      render(<RecipeSearch />);
      expect(screen.getByText("Standard Base")).toBeInTheDocument();
      expect(screen.getByText("Chocolate Mix")).toBeInTheDocument();
    });
  });

  describe("recipe selection", () => {
    it("shows the recipe name as a heading in the detail panel after selecting an entry", () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.getByRole("heading", { name: "Standard Base" })).toBeInTheDocument();
    });

    it("shows the 'built-in' badge when an embedded entry is selected", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("built-in")).toBeInTheDocument();
    });

    it("shows the 'saved' badge when a saved entry is selected", () => {
      const savedEntry: SavedRecipeJson = {
        id: 42,
        name: "Strawberry Gelato",
        versions: [{ version: 1, recipe: [["Whole Milk", 300]], createdAt: "" }],
      };
      const { container } = render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("saved")).toBeInTheDocument();
    });

    it("shows the author in the detail panel when the selected entry has one", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("Alice")).toBeInTheDocument();
    });

    it("does not show an author in the detail panel for a saved entry, which has none", () => {
      const savedEntry: SavedRecipeJson = {
        id: 42,
        name: "Strawberry Gelato",
        versions: [{ version: 1, recipe: [["Whole Milk", 300]], createdAt: "" }],
      };
      const { container } = render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      // The source tag is all its header's meta row holds
      expect(within(detailPanel).getByText("saved").parentElement).toHaveTextContent(/^saved$/);
    });

    it("links a built-in to its page, and its author to theirs", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByRole("link", { name: "Open recipe page" })).toHaveAttribute(
        "href",
        "/recipes/alice/standard-base",
      );
      expect(within(detailPanel).getByRole("link", { name: "Alice" })).toHaveAttribute(
        "href",
        "/recipes/alice",
      );
    });

    it("links a saved entry to no page", () => {
      const savedEntry: SavedRecipeJson = {
        id: 42,
        name: "Strawberry Gelato",
        versions: [{ version: 1, recipe: [["Whole Milk", 300]], createdAt: "" }],
      };
      const { container } = render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(
        within(detailPanel).queryByRole("link", { name: "Open recipe page" }),
      ).not.toBeInTheDocument();
    });

    it("links each built-in ingredient in the table to its page", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      expect(within(detailPanel).getByRole("link", { name: "Heavy Cream" })).toHaveAttribute(
        "href",
        "/ingredients/heavy-cream",
      );
      expect(within(detailPanel).getByRole("link", { name: "Sucrose" })).toHaveAttribute(
        "href",
        "/ingredients/sucrose",
      );
    });

    it("links no ingredient that is no built-in one", () => {
      const savedEntry: SavedRecipeJson = {
        id: 7,
        name: "Berry Gelato",
        versions: [
          {
            version: 1,
            recipe: [
              ["Whole Milk", 300],
              ["My Own Berry Puree", 100],
            ],
            createdAt: "",
          },
        ],
      };
      const { container } = render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Berry Gelato/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      expect(within(detailPanel).getByRole("link", { name: "Whole Milk" })).toBeInTheDocument();
      expect(
        within(detailPanel).queryByRole("link", { name: "My Own Berry Puree" }),
      ).not.toBeInTheDocument();
    });

    it("links no ingredient the user's own specs define, as they replace the built-in", () => {
      const session: SessionResources = {
        wasmResourcesState: vi.mocked(useSeededWasmResources)(),
        userIngredientSpecs: [{ name: "Heavy Cream" }] as unknown as IngredientTransfer[],
        savedRecipes: [],
        savedBatches: [],
        userIngredientSpecsLoaded: true,
        savedBatchesLoaded: true,
        savedRecipesLoaded: true,
        refreshUserIngredients: () => Promise.resolve(),
        refreshUserRecipes: () => Promise.resolve(),
        refreshUserBatches: () => Promise.resolve(),
      };
      const { container } = render(
        <SessionResourcesContext value={session}>
          <RecipeSearch />
        </SessionResourcesContext>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      expect(
        within(detailPanel).queryByRole("link", { name: "Heavy Cream" }),
      ).not.toBeInTheDocument();
      expect(within(detailPanel).getByRole("link", { name: "Sucrose" })).toBeInTheDocument();
    });

    it("shows the version's comments when the selected entry has them (embedded)", () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.getByText(/A classic base recipe/)).toBeInTheDocument();
    });

    it("does not show a comments paragraph when the version has none", () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Chocolate Mix/ }));
      expect(screen.queryByText(/A classic base recipe/)).not.toBeInTheDocument();
    });

    it("surfaces the evaporation readout and the resulting yield for an evaporated recipe", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Chocolate Mix/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      // Both figures show inline in the table's Total row: the evaporated amount and the
      // resulting yield (450 - 150 = 300 g).
      expect(within(detailPanel).getByTitle(/water evaporated/)).toHaveTextContent("150");
      expect(within(detailPanel).getByTitle(/Yield/)).toHaveTextContent("300");
    });

    it("shows no evaporation readout for a recipe without evaporation", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).queryByTitle(/water evaporated/)).not.toBeInTheDocument();
      expect(within(detailPanel).queryByTitle(/Yield/)).not.toBeInTheDocument();
    });
  });

  describe("data file intro", () => {
    it("shows a built-in recipe's file intro, collapsed, above its comments", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /French Variation/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const intro = within(detailPanel).getByText("About Underbelly Recipes").closest("details");
      expect(intro).not.toBeNull();
      expect(intro).not.toHaveAttribute("open");
      const comments = within(detailPanel).getByText("Notes on this variation.");
      expect((intro as HTMLElement).compareDocumentPosition(comments)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it("starts collapsed again for another recipe of the same file", () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /French Variation/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const summary = within(detailPanel).getByText("About Underbelly Recipes");
      (summary.closest("details") as HTMLDetailsElement).open = true;

      fireEvent.click(screen.getByRole("button", { name: /Light Variation/ }));
      const intro = within(detailPanel).getByText("About Underbelly Recipes").closest("details");
      expect(intro).not.toHaveAttribute("open");
    });
  });

  describe("tabs on a phone", () => {
    beforeEach(unstubWideViewport);

    /** The recipes as the phone lists them, in the order the arrows step through. */
    const CHOCOLATE = "Chocolate Mix";
    const FRENCH = "French Variation";
    const LIGHT = "Light Variation";
    const STANDARD = "Standard Base";

    const open = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
    const step = (way: "Next" | "Previous") =>
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${way}: `) }));
    const tab = (name: string | RegExp) => screen.getByRole("tab", { name });
    const selectedTab = () => screen.getByRole("tab", { selected: true }).textContent;

    /** The tabs whose part CSS leaves showing on a phone; jsdom applies none of it. */
    const shownParts = () =>
      screen
        .getAllByRole("tabpanel")
        .filter((panel) => !panel.closest("[class~='max-md:hidden']"))
        .map(
          (panel) => document.getElementById(panel.getAttribute("aria-labelledby")!)?.textContent,
        );

    it("gives the ingredients, the properties and the comments a tab each", () => {
      render(<RecipeSearch />);
      open(STANDARD);

      expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
        "Ingredients",
        "Properties",
        "Comments",
      ]);
      for (const name of ["Ingredients", "Properties", "Comments"]) {
        fireEvent.click(tab(name));
        expect(shownParts()).toEqual([name]);
      }
      expect(
        within(screen.getByRole("tabpanel", { name: "Comments" })).getByText(
          "A classic base recipe.",
        ),
      ).toBeInTheDocument();
    });

    it("has no tabs in two columns", () => {
      stubWideViewport();
      render(<RecipeSearch />);
      open(STANDARD);
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(screen.queryByRole("tabpanel")).not.toBeInTheDocument();
    });

    it("grays out the comments of a recipe with none", () => {
      render(<RecipeSearch />);
      open(CHOCOLATE);
      expect(tab("Comments")).toBeDisabled();
    });

    it("opens the comments for a data file's intro alone", () => {
      render(<RecipeSearch />);
      open(LIGHT);
      expect(tab("Comments")).toBeEnabled();
    });

    it("keeps the tab through the arrows, and in a recipe opened from the list", () => {
      render(<RecipeSearch />);
      open(FRENCH);
      fireEvent.click(tab("Properties"));

      step("Next");
      expect(screen.getByRole("heading", { name: LIGHT })).toBeInTheDocument();
      expect(selectedTab()).toBe("Properties");

      open(STANDARD);
      expect(screen.getByRole("heading", { name: STANDARD })).toBeInTheDocument();
      expect(selectedTab()).toBe("Properties");
    });

    it("shows the ingredients of a recipe with no comments, then the next one's comments", () => {
      render(<RecipeSearch />);
      open(FRENCH);
      fireEvent.click(tab("Comments"));

      step("Previous");
      expect(screen.getByRole("heading", { name: CHOCOLATE })).toBeInTheDocument();
      expect(selectedTab()).toBe("Ingredients");
      expect(shownParts()).toEqual(["Ingredients"]);

      step("Next");
      expect(selectedTab()).toBe("Comments");
    });

    it("keeps the tab after leaving and returning", () => {
      const { leaveAndReturn } = renderWithRetainedState(<RecipeSearch />);
      open(FRENCH);
      fireEvent.click(tab("Properties"));

      leaveAndReturn();

      expect(selectedTab()).toBe("Properties");
    });

    it("marks the comments tab while a saved recipe's edits aren't saved, and keeps them", () => {
      localStorage.setItem(`${STORAGE_KEYS.recipeSearchComments}:mode`, JSON.stringify("source"));
      const savedRecipe: SavedRecipeJson = {
        id: 42,
        name: "Strawberry Gelato",
        versions: [
          { version: 1, recipe: [["Whole Milk", 300]], createdAt: "2026-05-01T00:00:00.000Z" },
        ],
      };
      render(<RecipeSearch savedRecipes={[savedRecipe]} onUpdateSavedRecipeVersion={vi.fn()} />);
      open("Strawberry Gelato");
      // Enabled with no comments yet, as this is where they are written
      fireEvent.click(tab("Comments"));
      const commentsBox = () => screen.getByLabelText<HTMLTextAreaElement>("Recipe comments");
      fireEvent.change(commentsBox(), { target: { value: "Less sugar." } });

      fireEvent.click(tab("Ingredients"));
      expect(tab(/^Comments\s*Unsaved changes$/)).toBeInTheDocument();
      expect(commentsBox().value).toBe("Less sugar.");

      fireEvent.change(commentsBox(), { target: { value: "" } });
      expect(tab("Comments")).toBeInTheDocument();
    });
  });

  describe("evaporation mixError handling", () => {
    // A saved version whose evaporation far exceeds the mix's available water: the WASM
    // calculation throws, and makeRecipeFromRows must degrade to an error rather than crash.
    const overflowEntry: SavedRecipeJson = {
      id: 7,
      name: "Evap Overflow",
      versions: [{ version: 1, recipe: [["Sucrose", 100]], evaporation: 500, createdAt: "" }],
    };

    it("flags the evaporation readout red with the calc error as its tooltip, not crashing", () => {
      const { container } = render(<RecipeSearch savedRecipes={[overflowEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Evap Overflow/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      // The panel still mounts (heading + mix properties render) despite the thrown calc; the
      // evaporated-amount cell carries the error as its tooltip and the invalid-value outline.
      expect(within(detailPanel).getByRole("heading", { name: "Evap Overflow" })).toBeVisible();
      expect(within(detailPanel).getByTestId("overview-rows")).toBeInTheDocument();
      const readout = within(detailPanel).getByTitle(/Invalid evaporation/);
      expect(readout).toHaveTextContent("500");
      expect(readout).toHaveClass("outline-red-400");
    });

    it("leaves the evaporation readout unflagged when the amount is valid", () => {
      const validEntry: SavedRecipeJson = {
        id: 8,
        name: "Evap Valid",
        versions: [{ version: 1, recipe: [["Whole Milk", 400]], evaporation: 50, createdAt: "" }],
      };
      const { container } = render(<RecipeSearch savedRecipes={[validEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Evap Valid/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      // Success path: no mixError, so the cell keeps the neutral tooltip and no invalid outline.
      const readout = within(detailPanel).getByTitle(
        "Grams of water evaporated during preparation",
      );
      expect(readout).toHaveTextContent("50");
      expect(readout).not.toHaveClass("outline-red-400");
    });
  });

  describe("links", () => {
    it("shares a built-in recipe by name", async () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      fireEvent.click(screen.getByTestId("share-recipe-button"));

      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      expect(link.value).toBe(`${window.location.origin}/recipes/alice/standard-base`);
    });

    it("shares a saved recipe self-contained, with no links by name", async () => {
      const savedEntry: SavedRecipeJson = {
        id: 42,
        name: "Strawberry Gelato",
        versions: [{ version: 1, recipe: [["Whole Milk", 300]], createdAt: "" }],
      };
      render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      fireEvent.click(screen.getByTestId("share-recipe-button"));

      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      expect(link.value).toMatch(/\/share#.+/);
      expect(screen.queryByRole("button", { name: "By name" })).not.toBeInTheDocument();
    });
  });

  describe("load button", () => {
    it("renders the Load buttons when onLoadRecipe is provided", () => {
      render(<RecipeSearch onLoadRecipe={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.getByRole("group", { name: "Load into" })).toBeInTheDocument();
    });

    it("does not render the Load buttons when onLoadRecipe is not provided", () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.queryByRole("group", { name: "Load into" })).not.toBeInTheDocument();
    });

    it("calls onLoadRecipe with the selected entry, version, and default slot on click", () => {
      const onLoadRecipe = vi.fn();
      render(<RecipeSearch onLoadRecipe={onLoadRecipe} slots={[0]} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      fireEvent.click(screen.getByRole("button", { name: "Load into Recipe" }));
      expect(onLoadRecipe).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Standard Base" }),
        expect.objectContaining({ version: 1 }),
        0,
      );
    });
  });

  describe("slot buttons", () => {
    it("shows only the recipe's button when only one slot is provided", () => {
      render(<RecipeSearch onLoadRecipe={vi.fn()} slots={[0]} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.getByRole("button", { name: "Load into Recipe" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Load into Ref A" })).not.toBeInTheDocument();
    });

    it("shows a button per slot when multiple slots are provided", () => {
      render(<RecipeSearch onLoadRecipe={vi.fn()} slots={[0, 1, 2]} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      for (const name of ["Recipe", "Ref A", "Ref B"]) {
        expect(screen.getByRole("button", { name: `Load into ${name}` })).toBeInTheDocument();
      }
    });

    it("calls onLoadRecipe with the slot of the button pressed", () => {
      const onLoadRecipe = vi.fn();
      render(<RecipeSearch onLoadRecipe={onLoadRecipe} slots={[0, 1, 2]} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      fireEvent.click(screen.getByRole("button", { name: "Load into Ref A" }));
      expect(onLoadRecipe).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Standard Base" }),
        expect.objectContaining({ version: 1 }),
        1,
      );
    });

    it("keeps no slot choice in storage", () => {
      renderWithRetainedState(<RecipeSearch onLoadRecipe={vi.fn()} slots={[0, 1, 2]} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      fireEvent.click(screen.getByRole("button", { name: "Load into Ref A" }));

      expect(Object.keys(localStorage).some((key) => key.endsWith(":slot"))).toBe(false);
    });
  });

  describe("search input", () => {
    it("hides non-matching recipes when a query is typed", () => {
      render(<RecipeSearch />);
      fireEvent.change(screen.getByPlaceholderText("Search by name, author, or ingredient…"), {
        target: { value: "chocolate" },
      });
      expect(screen.queryByText("Standard Base")).not.toBeInTheDocument();
      expect(screen.getByText("Chocolate Mix")).toBeInTheDocument();
    });

    it("shows 'No recipes found.' when the query matches nothing", () => {
      render(<RecipeSearch />);
      fireEvent.change(screen.getByPlaceholderText("Search by name, author, or ingredient…"), {
        target: { value: "zzz-no-match" },
      });
      expect(screen.getByText("No recipes found.")).toBeInTheDocument();
    });

    it("says 'Loading saved recipes…' instead while the saved ones are pending", () => {
      render(<RecipeSearch savedRecipesPending />);
      fireEvent.change(screen.getByPlaceholderText("Search by name, author, or ingredient…"), {
        target: { value: "zzz-no-match" },
      });
      expect(screen.getByText("Loading saved recipes…")).toBeInTheDocument();
    });

    it("keeps the query after leaving and returning", () => {
      const placeholder = "Search by name, author, or ingredient…";
      const { leaveAndReturn } = renderWithRetainedState(<RecipeSearch />);
      fireEvent.change(screen.getByPlaceholderText(placeholder), {
        target: { value: "chocolate" },
      });

      leaveAndReturn();

      expect(screen.getByPlaceholderText(placeholder)).toHaveValue("chocolate");
      expect(screen.queryByText("Standard Base")).not.toBeInTheDocument();
      expect(screen.getByText("Chocolate Mix")).toBeInTheDocument();
    });
  });

  describe("delete button", () => {
    const savedEntry: SavedRecipeJson = {
      id: 42,
      name: "Strawberry Gelato",
      versions: [{ version: 1, recipe: [["Whole Milk", 300]], createdAt: "" }],
    };

    it("shows the Delete button on a selected saved entry when onDeleteSavedRecipe is provided", () => {
      render(<RecipeSearch savedRecipes={[savedEntry]} onDeleteSavedRecipe={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      expect(screen.getByLabelText("Delete saved recipe")).toBeInTheDocument();
    });

    it("does not show the Delete button on a built-in entry", () => {
      render(<RecipeSearch onDeleteSavedRecipe={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.queryByLabelText("Delete saved recipe")).not.toBeInTheDocument();
    });

    it("does not show the Delete button when onDeleteSavedRecipe is not provided", () => {
      render(<RecipeSearch savedRecipes={[savedEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      expect(screen.queryByLabelText("Delete saved recipe")).not.toBeInTheDocument();
    });

    it("calls onDeleteSavedRecipe with the entry when confirm() returns true", () => {
      const onDelete = vi.fn();
      vi.spyOn(window, "confirm").mockReturnValue(true);
      render(<RecipeSearch savedRecipes={[savedEntry]} onDeleteSavedRecipe={onDelete} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      fireEvent.click(screen.getByLabelText("Delete saved recipe"));
      expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ name: "Strawberry Gelato" }));
    });

    it("does not call onDeleteSavedRecipe when confirm() returns false", () => {
      const onDelete = vi.fn();
      vi.spyOn(window, "confirm").mockReturnValue(false);
      render(<RecipeSearch savedRecipes={[savedEntry]} onDeleteSavedRecipe={onDelete} />);
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      fireEvent.click(screen.getByLabelText("Delete saved recipe"));
      expect(onDelete).not.toHaveBeenCalled();
    });
  });

  describe("version selector", () => {
    const multiVersionEntry: SavedRecipeJson = {
      id: 42,
      name: "Iterated Recipe",
      versions: [
        { version: 1, recipe: [["Whole Milk", 100]], createdAt: "2026-05-01T00:00:00.000Z" },
        {
          version: 2,
          recipe: [["Whole Milk", 110]],
          comments: "Bumped milk a bit.",
          label: "milk bump",
          createdAt: "2026-05-10T00:00:00.000Z",
        },
      ],
    };

    it("shows the version selector when more than one version exists", () => {
      render(<RecipeSearch savedRecipes={[multiVersionEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      expect(screen.getByLabelText("Recipe version")).toBeInTheDocument();
    });

    it("puts the version toolbar under the mix bar, right above the table", () => {
      render(<RecipeSearch savedRecipes={[multiVersionEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      const mix = screen.getByTestId("category-mix");
      const toolbar = screen.getByTestId("recipe-toolbar");
      expect(toolbar).toContainElement(screen.getByLabelText("Recipe version"));
      expect(mix.nextElementSibling).toBe(toolbar);
      // The table sits in the `@container` its share lines measure against.
      expect(toolbar.nextElementSibling?.firstElementChild?.tagName).toBe("TABLE");
    });

    it("does not show the version selector for a single-version entry", () => {
      const single: SavedRecipeJson = {
        id: 1,
        name: "Single",
        versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
      };
      render(<RecipeSearch savedRecipes={[single]} />);
      fireEvent.click(screen.getByRole("button", { name: /Single/ }));
      expect(screen.queryByLabelText("Recipe version")).not.toBeInTheDocument();
    });

    it("defaults to the latest version (last in the list)", () => {
      render(<RecipeSearch savedRecipes={[multiVersionEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      // The latest version (v2) is selected, shown as the trigger label with the "latest" marker.
      const selectedLabel = getSelectedOptionLabelByLabel("Recipe version");
      expect(selectedLabel).toContain("v2");
      expect(selectedLabel).toContain("latest");
    });

    it("lists versions newest first (reverse chronological)", async () => {
      render(<RecipeSearch savedRecipes={[multiVersionEntry]} />);
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      const labels = await getSelectOptionLabelsByLabel("Recipe version");
      expect(labels[0]).toContain("v2");
      expect(labels[1]).toContain("v1");
    });

    it("loads the selected version when Load is clicked", async () => {
      const onLoadRecipe = vi.fn();
      render(
        <RecipeSearch savedRecipes={[multiVersionEntry]} onLoadRecipe={onLoadRecipe} slots={[0]} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);
      fireEvent.click(screen.getByRole("button", { name: "Load into Recipe" }));
      expect(onLoadRecipe).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Iterated Recipe" }),
        expect.objectContaining({ version: 1 }),
        0,
      );
    });

    it("shows the version-delete button only when more than one version exists", () => {
      render(
        <RecipeSearch savedRecipes={[multiVersionEntry]} onDeleteSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      expect(screen.getByLabelText("Delete this version")).toBeInTheDocument();
    });

    it("clamps to the new latest version when the selected version is deleted out from under it", () => {
      const threeVersions: SavedRecipeJson = {
        id: 42,
        name: "Iterated Recipe",
        versions: [
          { version: 1, recipe: [["Whole Milk", 100]], createdAt: "2026-05-01T00:00:00.000Z" },
          { version: 2, recipe: [["Whole Milk", 110]], createdAt: "2026-05-10T00:00:00.000Z" },
          { version: 3, recipe: [["Whole Milk", 120]], createdAt: "2026-05-20T00:00:00.000Z" },
        ],
      };
      const { rerender } = render(<RecipeSearch savedRecipes={[threeVersions]} />);
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      expect(getSelectedOptionLabelByLabel("Recipe version")).toContain("v3");

      // Same recipe id, but v3 (the previously selected, latest version) is now gone — the
      // stored index would otherwise point past the end of the shrunk versions array.
      const versionDeleted: SavedRecipeJson = {
        ...threeVersions,
        versions: threeVersions.versions.slice(0, 2),
      };
      rerender(<RecipeSearch savedRecipes={[versionDeleted]} />);

      const selectedLabel = getSelectedOptionLabelByLabel("Recipe version");
      expect(selectedLabel).toContain("v2");
      expect(selectedLabel).toContain("latest");
    });

    it("keeps the selected recipe and version after leaving and returning", async () => {
      const { leaveAndReturn } = renderWithRetainedState(
        <RecipeSearch savedRecipes={[multiVersionEntry]} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);

      leaveAndReturn();

      expect(screen.getByRole("heading", { name: "Iterated Recipe" })).toBeInTheDocument();
      expect(getSelectedOptionLabelByLabel("Recipe version")).toContain("v1");
    });

    it("returns to the latest version when one was added since leaving", async () => {
      const { leaveAndReturn } = renderWithRetainedState(
        <RecipeSearch savedRecipes={[multiVersionEntry]} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);

      const withNewVersion: SavedRecipeJson = {
        ...multiVersionEntry,
        versions: [
          ...multiVersionEntry.versions,
          { version: 3, recipe: [["Whole Milk", 120]], createdAt: "2026-05-20T00:00:00.000Z" },
        ],
      };
      leaveAndReturn(<RecipeSearch savedRecipes={[withNewVersion]} />);

      const selectedLabel = getSelectedOptionLabelByLabel("Recipe version");
      expect(selectedLabel).toContain("v3");
      expect(selectedLabel).toContain("latest");
    });

    it("resets to the latest version when switching to a different entry", async () => {
      const other: SavedRecipeJson = {
        id: 7,
        name: "Other Recipe",
        versions: [{ version: 1, recipe: [["Whole Milk", 50]], createdAt: "" }],
      };
      render(<RecipeSearch savedRecipes={[multiVersionEntry, other]} />);

      // Select the multi-version entry and pick a non-latest version.
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);
      expect(getSelectedOptionLabelByLabel("Recipe version")).toContain("v1");

      // Switch away and back; the selection must return to the latest version, not persist v1.
      fireEvent.click(screen.getByRole("button", { name: /Other Recipe/ }));
      fireEvent.click(screen.getByRole("button", { name: /Iterated Recipe/ }));
      const selectedLabel = getSelectedOptionLabelByLabel("Recipe version");
      expect(selectedLabel).toContain("v2");
      expect(selectedLabel).toContain("latest");
    });
  });

  describe("editable version details (per-version)", () => {
    // The comments' markdown source is a plain textarea, which jsdom can type into and read back
    beforeEach(() => {
      localStorage.setItem(`${STORAGE_KEYS.recipeSearchComments}:mode`, JSON.stringify("source"));
    });

    const savedWithVersions: SavedRecipeJson = {
      id: 42,
      name: "Strawberry Gelato",
      versions: [
        {
          version: 1,
          recipe: [["Whole Milk", 300]],
          comments: "Tart but smooth.",
          createdAt: "2026-05-01T00:00:00.000Z",
        },
        {
          version: 2,
          recipe: [["Whole Milk", 310]],
          comments: "After sweetener tweak.",
          versionName: "3.1",
          label: "sweeter",
          createdAt: "2026-05-10T00:00:00.000Z",
        },
      ],
    };

    /** Open the version-details popup and wait for its fields to be present. */
    async function openVersionDetailsPopup() {
      fireEvent.click(screen.getByLabelText("Edit version details"));
      await screen.findByLabelText("Version name");
    }

    it("seeds the comments box from the latest version by default", () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      expect(screen.getByLabelText<HTMLTextAreaElement>("Recipe comments").value).toBe(
        "After sweetener tweak.",
      );
    });

    it("seeds the name and label popup from the latest version by default", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await openVersionDetailsPopup();
      expect(screen.getByLabelText<HTMLInputElement>("Version name").value).toBe("3.1");
      expect(screen.getByLabelText<HTMLInputElement>("Version label").value).toBe("sweeter");
    });

    it("shows the version name (not the integer) in the dropdown option label", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      const labels = await getSelectOptionLabelsByLabel("Recipe version");
      expect(labels[0]).toContain("v3.1"); // named v2 renders its name
      expect(labels[1]).toContain("v1"); // unnamed v1 keeps its integer
    });

    it("re-seeds the comments box when switching versions", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);
      expect(screen.getByLabelText<HTMLTextAreaElement>("Recipe comments").value).toBe(
        "Tart but smooth.",
      );
    });

    it("re-seeds the name and label popup when switching versions", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await selectOptionByLabel("Recipe version", /^v1\b/);
      await openVersionDetailsPopup();
      expect(screen.getByLabelText<HTMLInputElement>("Version name").value).toBe("");
    });

    it("saves the edited name and label as their own meta object, independent of comments", async () => {
      const onUpdate = vi.fn().mockResolvedValue(undefined);
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={onUpdate} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await openVersionDetailsPopup();
      fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "3.2" } });
      fireEvent.change(screen.getByLabelText("Version label"), { target: { value: "final" } });
      fireEvent.click(screen.getByRole("button", { name: "Save details" }));
      await waitFor(() =>
        expect(onUpdate).toHaveBeenCalledWith(
          expect.objectContaining({ name: "Strawberry Gelato" }),
          expect.objectContaining({ version: 2 }),
          { versionName: "3.2", label: "final" },
        ),
      );
    });

    it("saves edited comments as their own meta object, independent of name/label", () => {
      const onUpdate = vi.fn().mockResolvedValue(undefined);
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={onUpdate} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      fireEvent.change(screen.getByLabelText("Recipe comments"), {
        target: { value: "Now with sprinkles." },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save comments" }));
      expect(onUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Strawberry Gelato" }),
        expect.objectContaining({ version: 2 }),
        { comments: "Now with sprinkles." },
      );
    });

    it("maps cleared name/label to null so they opt back out", async () => {
      const onUpdate = vi.fn().mockResolvedValue(undefined);
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={onUpdate} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await openVersionDetailsPopup();
      fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "  " } });
      fireEvent.change(screen.getByLabelText("Version label"), { target: { value: "" } });
      fireEvent.click(screen.getByRole("button", { name: "Save details" }));
      await waitFor(() =>
        expect(onUpdate).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ version: 2 }),
          { versionName: null, label: null },
        ),
      );
    });

    it("maps cleared comments to null so they opt back out", () => {
      const onUpdate = vi.fn().mockResolvedValue(undefined);
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={onUpdate} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      fireEvent.change(screen.getByLabelText("Recipe comments"), { target: { value: "" } });
      fireEvent.click(screen.getByRole("button", { name: "Save comments" }));
      expect(onUpdate).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ version: 2 }),
        { comments: null },
      );
    });

    it("disables Save on an invalid version name", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await openVersionDetailsPopup();
      fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "not valid" } });
      expect(screen.getByRole("button", { name: "Save details" })).toBeDisabled();
    });

    it("disables Save when the name duplicates another version's name", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      // Switch to the unnamed v1 and try to reuse v2's name "3.1"
      await selectOptionByLabel("Recipe version", /^v1\b/);
      await openVersionDetailsPopup();
      fireEvent.change(screen.getByLabelText("Version name"), { target: { value: "3.1" } });
      expect(screen.getByRole("button", { name: "Save details" })).toBeDisabled();
    });

    it("disables the name/label Save until something changes", async () => {
      render(
        <RecipeSearch savedRecipes={[savedWithVersions]} onUpdateSavedRecipeVersion={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Strawberry Gelato/ }));
      await openVersionDetailsPopup();
      expect(screen.getByRole("button", { name: "Save details" })).toBeDisabled();
    });

    it("shows the edit-version-details button even for a single-version saved entry", () => {
      const single: SavedRecipeJson = {
        id: 99,
        name: "Single Version Recipe",
        versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
      };
      render(<RecipeSearch savedRecipes={[single]} onUpdateSavedRecipeVersion={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /Single Version Recipe/ }));
      expect(screen.getByLabelText("Edit version details")).toBeInTheDocument();
      expect(screen.queryByLabelText("Recipe version")).not.toBeInTheDocument();
    });

    it("shows a read-only comments paragraph for a built-in entry", () => {
      render(<RecipeSearch onUpdateSavedRecipeVersion={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      expect(screen.queryByLabelText("Recipe comments")).not.toBeInTheDocument();
      expect(screen.getByText(/A classic base recipe/)).toBeInTheDocument();
    });
  });

  describe("Select persistence", () => {
    const QTY_KEY = `${STORAGE_KEYS.recipeSearchPropertiesView}:qty`;
    const SHOWN_AS_KEY = `${STORAGE_KEYS.recipeSearchPropertiesView}:shown-as`;

    it("shows the Overview first, and remembers a switch to the table", async () => {
      render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      await act(async () => {});

      expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Overview" })).toHaveAttribute(
        "aria-checked",
        "true",
      );

      fireEvent.click(screen.getByRole("radio", { name: "Table" }));
      await act(async () => {});

      expect(screen.getByRole("heading", { name: "Properties" })).toBeInTheDocument();
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
      expect(localStorage.getItem(SHOWN_AS_KEY)).toBe(JSON.stringify("table"));
    });

    it("writes the QtyToggle leaf key when the PropertiesView select changes", async () => {
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      await act(async () => {});
      fireEvent.click(screen.getByRole("radio", { name: "Table" }));
      await act(async () => {});

      await setQtyToggle(container, QtyToggle.Quantity);
      await act(async () => {});

      expect(localStorage.getItem(QTY_KEY)).toBe(JSON.stringify(QtyToggle.Quantity));
    });

    it("restores the QtyToggle value in PropertiesView on remount", async () => {
      localStorage.setItem(QTY_KEY, JSON.stringify(QtyToggle.Quantity));
      localStorage.setItem(SHOWN_AS_KEY, JSON.stringify("table"));
      const { container } = render(<RecipeSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#qty-toggle-select")).toBe(
        QTY_TOGGLE_SHORT_LABELS[QtyToggle.Quantity],
      );
    });
  });

  describe("MixProperties WASM lifetime (StrictMode)", () => {
    it("does not crash on re-render after a StrictMode mount cycle", () => {
      // StrictMode's setup → cleanup → setup mount cycle frees the live mixProperties under the old
      // effect-cleanup code; a bare render() runs the effect once, so the other tests never hit it.
      render(
        <StrictMode>
          <RecipeSearch />
        </StrictMode>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));

      // Typing re-renders the properties, re-reading recipe.mixProperties; before the fix that hit
      // the freed object and threw "null pointer passed to rust" (the reported crash).
      expect(() =>
        fireEvent.change(screen.getByPlaceholderText("Search by name, author, or ingredient…"), {
          target: { value: "stand" },
        }),
      ).not.toThrow();

      // The Overview's rows re-rendered, reading each value, proving a live object.
      const detailPanel = document.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByTestId("overview-rows")).toBeInTheDocument();
    });
  });

  // -------------------------------------------------------------------------
  // Quality signals: the favourite star and the version rating
  // -------------------------------------------------------------------------

  describe("quality signals", () => {
    const starred: SavedRecipeJson = {
      id: 1,
      name: "Starred Gelato",
      favourite: true,
      versions: [
        { version: 1, recipe: [["Whole Milk", 300]], rating: Rating.Bad, createdAt: "" },
        { version: 2, recipe: [["Whole Milk", 320]], rating: Rating.Great, createdAt: "" },
      ],
    };

    const plain: SavedRecipeJson = {
      id: 2,
      name: "Plain Sorbet",
      versions: [{ version: 1, recipe: [["Water", 300]], createdAt: "" }],
    };

    const bothSaved = [starred, plain];

    /** The names of the entries currently listed, in list order. */
    function listedNames(): string[] {
      return [starred.name, plain.name, "Standard Base"].filter((name) =>
        screen.queryByRole("button", { name: new RegExp(name) }),
      );
    }

    describe("favourite star", () => {
      it("marks a favourited entry in the list", () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        expect(screen.getAllByTestId("favourite-marker")).toHaveLength(1);
      });

      it("shows the star toggle on a saved entry when the handler is provided", () => {
        render(<RecipeSearch savedRecipes={bothSaved} onToggleSavedRecipeFavourite={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        expect(screen.getByTestId("favourite-toggle")).toHaveAttribute("aria-pressed", "true");
      });

      it("does not show the star toggle on a built-in entry", () => {
        render(<RecipeSearch onToggleSavedRecipeFavourite={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
        expect(screen.queryByTestId("favourite-toggle")).not.toBeInTheDocument();
      });

      it("asks to clear the star on an already-favourited recipe", () => {
        const onToggle = vi.fn();
        render(<RecipeSearch savedRecipes={bothSaved} onToggleSavedRecipeFavourite={onToggle} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        fireEvent.click(screen.getByTestId("favourite-toggle"));
        expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ recipeId: 1 }), false);
      });
    });

    describe("favourites filter", () => {
      it("lists both saved recipes and the built-ins while off", () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        expect(listedNames()).toEqual(["Starred Gelato", "Plain Sorbet", "Standard Base"]);
      });

      it("narrows to the favourited recipe when switched on", () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        fireEvent.click(screen.getByTestId("favourites-filter"));
        expect(listedNames()).toEqual(["Starred Gelato"]);
      });

      it("restores the full list when switched back off", () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        fireEvent.click(screen.getByTestId("favourites-filter"));
        fireEvent.click(screen.getByTestId("favourites-filter"));
        expect(listedNames()).toEqual(["Starred Gelato", "Plain Sorbet", "Standard Base"]);
      });
    });

    describe("rating filter", () => {
      /** Choose a filter by its short label, which carries a glyph alongside the word. */
      const setRatingFilter = (filter: RatingFilter) =>
        selectOptionByLabel("Filter by rating", RATING_FILTER_SHORT_LABELS[filter]);

      it("keeps a recipe whose best version clears the bar, not just its latest", async () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        await setRatingFilter(RatingFilter.Great);
        expect(listedNames()).toEqual(["Starred Gelato"]);
      });

      // The same recipe holds a Bad v1 and a Great v2, so "any version matches" must admit both.
      it("keeps a recipe matched only by an older, worse-rated version", async () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        await setRatingFilter(RatingFilter.Bad);
        expect(listedNames()).toEqual(["Starred Gelato"]);
      });

      it("drops every unrated recipe under Rated", async () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        await setRatingFilter(RatingFilter.Rated);
        expect(listedNames()).toEqual(["Starred Gelato"]);
      });

      it("lists everything again under Any", async () => {
        render(<RecipeSearch savedRecipes={bothSaved} />);
        await setRatingFilter(RatingFilter.Great);
        await setRatingFilter(RatingFilter.Any);
        expect(listedNames()).toEqual(["Starred Gelato", "Plain Sorbet", "Standard Base"]);
      });
    });

    describe("rating toggle", () => {
      it("shows the selected version's rating", () => {
        render(<RecipeSearch savedRecipes={bothSaved} onUpdateSavedRecipeVersion={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        // The latest version (v2, Great) is selected by default.
        expect(screen.getByTestId("rating-toggle")).toHaveAttribute("data-rating", Rating.Great);
      });

      it("saves a new rating against the selected version", async () => {
        const onUpdate = vi.fn();
        render(<RecipeSearch savedRecipes={bothSaved} onUpdateSavedRecipeVersion={onUpdate} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        fireEvent.click(screen.getByTestId("rating-trigger"));
        fireEvent.click(await screen.findByTestId("rating-bad"));
        expect(onUpdate).toHaveBeenCalledWith(
          expect.objectContaining({ recipeId: 1 }),
          expect.objectContaining({ version: 2 }),
          { rating: Rating.Bad },
        );
      });

      it("clears the rating when the active choice is made again", async () => {
        const onUpdate = vi.fn();
        render(<RecipeSearch savedRecipes={bothSaved} onUpdateSavedRecipeVersion={onUpdate} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        fireEvent.click(screen.getByTestId("rating-trigger"));
        fireEvent.click(await screen.findByTestId("rating-great"));
        expect(onUpdate).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
          rating: null,
        });
      });

      it("does not show the rating toggle on a built-in entry", () => {
        render(<RecipeSearch onUpdateSavedRecipeVersion={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /Standard Base/ }));
        expect(screen.queryByTestId("rating-toggle")).not.toBeInTheDocument();
      });

      it("labels the rated versions in the version dropdown", async () => {
        render(<RecipeSearch savedRecipes={bothSaved} onUpdateSavedRecipeVersion={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: /Starred Gelato/ }));
        const labels = await getSelectOptionLabelsByLabel("Recipe version");
        expect(labels.some((l) => l.includes(RATING_GLYPHS[Rating.Great]))).toBe(true);
        expect(labels.some((l) => l.includes(RATING_GLYPHS[Rating.Bad]))).toBe(true);
      });
    });
  });

  // -------------------------------------------------------------------------
  // Version count marker
  // -------------------------------------------------------------------------

  describe("version count marker", () => {
    const multi: SavedRecipeJson = {
      id: 3,
      name: "Revised Custard",
      versions: [
        { version: 1, recipe: [["Whole Milk", 300]], createdAt: "" },
        { version: 2, recipe: [["Whole Milk", 310]], createdAt: "" },
        { version: 3, recipe: [["Whole Milk", 320]], createdAt: "" },
      ],
    };

    const single: SavedRecipeJson = {
      id: 4,
      name: "One Shot Sorbet",
      versions: [{ version: 1, recipe: [["Water", 300]], createdAt: "" }],
    };

    it("counts every version, not just the rated or latest ones", () => {
      render(<RecipeSearch savedRecipes={[multi]} />);
      expect(screen.getByTestId("version-count-marker")).toHaveTextContent("3 versions");
    });

    it("stays off a recipe with a single version, where the count says nothing", () => {
      render(<RecipeSearch savedRecipes={[single]} />);
      expect(screen.queryByTestId("version-count-marker")).not.toBeInTheDocument();
    });

    // Built-ins are adapted to exactly one version, so the marker must never appear on them.
    it("stays off built-in entries", () => {
      render(<RecipeSearch savedRecipes={[]} />);
      expect(screen.queryByTestId("version-count-marker")).not.toBeInTheDocument();
    });

    it("marks only the multi-version recipe when both are listed", () => {
      render(<RecipeSearch savedRecipes={[multi, single]} />);
      expect(screen.getAllByTestId("version-count-marker")).toHaveLength(1);
    });
  });
});
