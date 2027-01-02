import "@testing-library/jest-dom/vitest";

import { StrictMode } from "react";
import { setupVitestCanvasMock } from "vitest-canvas-mock";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, act } from "@testing-library/react";

import type { IngredientSpecJson, SpecEntryJson } from "@workspace/sci-cream";
import { makeWasmResources, useSeededWasmResources } from "@/lib/resources/wasm";
import { IngredientSearch, countByCategory, ingredientMatchesQuery } from "./ingredient-search";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { setKeyFilterSelect } from "@/__tests__/unit/util";
import { getSelectedOptionLabel } from "@/__tests__/unit/select";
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

const MOCK_EMBEDDED_ENTRIES = vi.hoisted((): SpecEntryJson[] => [
  { name: "1% Milk", category: "Dairy", DairySimpleSpec: { fat: 1 } },
  { name: "3.25% Milk", category: "Dairy", DairySimpleSpec: { fat: 3.25 } },
  { name: "Sucrose", category: "Sweetener" },
  {
    name: "Sealtest 3.25% Milk",
    category: "Dairy",
    DairyLabelSpec: { fat: 3.25 },
    comments: "Nutrition facts: https://example.com/sealtest",
  },
  { alias: "Whole Milk", for: "3.25% Milk" },
  // From `chocolates.md`, whose file intro the real lookup finds by these names
  {
    name: "70% Dark Chocolate",
    category: "Chocolate",
    ChocolateSpec: { cocoa_solids: 70 },
    comments: "Notes on this chocolate.",
  },
  { name: "50% Dark Chocolate", category: "Chocolate", ChocolateSpec: { cocoa_solids: 50 } },
]);

vi.mock("@workspace/sci-cream", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/sci-cream")>();
  return { ...actual, allSpecEntries: MOCK_EMBEDDED_ENTRIES };
});

vi.mock("@/lib/resources/wasm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/resources/wasm")>();
  return { ...actual, useSeededWasmResources: vi.fn() };
});

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const savedFructose: IngredientSpecJson = {
  name: "Fructose",
  category: "Sweetener",
  SweetenerSpec: { sweetness: 1.7 },
};

/**
 * The detail panel's JSON spec viewer, picked first where the spec opens as a list. Its
 * `textContent` runs the tokens together; `"name":"x"`with no space — since the viewer spaces them
 * with margins rather than text.
 */
function specTree(container: HTMLElement): HTMLElement {
  const jsonButton = screen.queryByRole("radio", { name: "JSON" });
  if (jsonButton) fireEvent.click(jsonButton);
  return container.querySelector(".search-detail-panel [role='tree']") as HTMLElement;
}

// ---------------------------------------------------------------------------
// ingredientMatchesQuery
// ---------------------------------------------------------------------------

describe("ingredientMatchesQuery", () => {
  it("matches an IngredientSpec by name, case-insensitively", () => {
    const entry: SpecEntryJson = { name: "Sucrose", category: "Sweetener" };
    expect(ingredientMatchesQuery(entry, "sucr")).toBe(true);
    expect(ingredientMatchesQuery(entry, "SUCROSE")).toBe(false); // q is already lowercased
  });

  it("matches an IngredientSpec by category", () => {
    const entry: SpecEntryJson = { name: "Heavy Cream", category: "Dairy" };
    expect(ingredientMatchesQuery(entry, "dairy")).toBe(true);
  });

  it("matches an AliasSpec by its alias name", () => {
    const entry: SpecEntryJson = { alias: "Whole Milk", for: "3.25% Milk" };
    expect(ingredientMatchesQuery(entry, "whole")).toBe(true);
  });

  it("matches an AliasSpec by its target name", () => {
    const entry: SpecEntryJson = { alias: "Whole Milk", for: "3.25% Milk" };
    expect(ingredientMatchesQuery(entry, "3.25")).toBe(true);
  });

  it("does not match an AliasSpec by category (aliases have no category field)", () => {
    const entry: SpecEntryJson = { alias: "Whole Milk", for: "3.25% Milk" };
    expect(ingredientMatchesQuery(entry, "dairy")).toBe(false);
  });

  it("returns false when no field matches", () => {
    const entry: SpecEntryJson = { name: "Sucrose", category: "Sweetener" };
    expect(ingredientMatchesQuery(entry, "zzz-nope")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// IngredientSearch
// ---------------------------------------------------------------------------

describe("countByCategory", () => {
  it("counts entries per category, an alias under its target's category", () => {
    const entries: SpecEntryJson[] = [
      { name: "1% Milk", category: "Dairy" },
      { name: "Sucrose", category: "Sweetener" },
      { alias: "Whole Milk", for: "3.25% Milk" },
    ];
    expect(countByCategory(entries)).toEqual({ Dairy: 2, Sweetener: 1 });
  });
});

describe("IngredientSearch", () => {
  // The two-column layout; `entity-search.test.tsx` covers the phone one, alike for every search,
  // and "tabs on a phone" the open ingredient's own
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
    it("renders the #ingredient-search container", () => {
      const { container } = render(<IngredientSearch />);
      expect(container.querySelector("#ingredient-search")).toBeInTheDocument();
    });

    it("renders the search input with the ingredient placeholder", () => {
      render(<IngredientSearch />);
      expect(screen.getByPlaceholderText("Search by name or category…")).toBeInTheDocument();
    });

    it("renders All, Built-in, and Saved source filter buttons", () => {
      render(<IngredientSearch />);
      expect(screen.getByRole("radio", { name: "All" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Built-in" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Saved" })).toBeInTheDocument();
    });

    it("shows the empty-state prompt when no ingredient is selected", () => {
      render(<IngredientSearch />);
      expect(screen.getByText("Select an ingredient to see details")).toBeInTheDocument();
    });

    it("renders embedded ingredient and alias names in the list", () => {
      render(<IngredientSearch />);
      expect(screen.getByText("1% Milk")).toBeInTheDocument();
      expect(screen.getByText("Sucrose")).toBeInTheDocument();
      expect(screen.getByText("Whole Milk")).toBeInTheDocument();
    });

    it("renders a saved ingredient name when provided", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      expect(screen.getByText("Fructose")).toBeInTheDocument();
    });
  });

  describe("list subtitles", () => {
    it("shows the category as the subtitle for an IngredientSpec", () => {
      render(<IngredientSearch />);
      const item = screen.getByText("Sucrose").closest("button")!;
      expect(within(item).getByText("Sweetener")).toBeInTheDocument();
    });

    it("shows the target's category and an 'Alias' badge as the subtitle for an AliasSpec", () => {
      render(<IngredientSearch />);
      const item = screen.getByText("Whole Milk").closest("button")!;
      // "Whole Milk" aliases "3.25% Milk", whose category is "Dairy"
      expect(within(item).getByText("Dairy")).toBeInTheDocument();
      expect(within(item).getByText("Alias")).toBeInTheDocument();
    });

    it("does not show an 'Alias' badge in the subtitle for a non-alias IngredientSpec", () => {
      render(<IngredientSearch />);
      const item = screen.getByText("Sucrose").closest("button")!;
      expect(within(item).queryByText("Alias")).not.toBeInTheDocument();
    });
  });

  describe("detail panel — IngredientSpec", () => {
    it("shows the ingredient name as a heading after selecting an entry", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      expect(screen.getByRole("heading", { name: "Sucrose" })).toBeInTheDocument();
    });

    it("shows the 'built-in' badge for an embedded entry", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("built-in")).toBeInTheDocument();
    });

    it("shows the 'saved' badge for a saved entry", () => {
      const { container } = render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("saved")).toBeInTheDocument();
    });

    it("shows the category meta-tag in the detail header", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      // "Sweetener" should appear in the header (it also appears in the subtitle on the list,
      // but the detail panel scope ensures we're checking the right one)
      expect(within(detailPanel).getByText("Sweetener")).toBeInTheDocument();
    });

    it("renders the JSON spec in the viewer tree (without _source)", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      const tree = specTree(container);
      expect(tree).toBeInTheDocument();
      expect(tree.textContent).toContain('"name":"1% Milk"');
      expect(tree.textContent).toContain('"DairySimpleSpec"');
      expect(tree.textContent).not.toContain("_source");
    });

    it("links the spec type to the crate docs, and its chapters to the Reference", () => {
      const { container } = render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      const typeLink = within(detailPanel).getByRole("link", { name: /SweetenerSpec/ });
      expect(typeLink).toHaveAttribute(
        "href",
        "/rustdoc/sci_cream/specs/sweetener/struct.SweetenerSpec.html",
      );
      // Both are in the app shell, the API docs in its frame, so both open in place
      expect(typeLink).not.toHaveAttribute("target");

      const learnMore = within(detailPanel).getByRole("region", { name: "Learn more" });
      const chapterLink = within(learnMore).getByRole("link", { name: /^Sweeteners/ });
      expect(chapterLink).toHaveTextContent("What they do, and how sweetness is measured");
      expect(chapterLink).toHaveAttribute("href", "/docs/reference/sweeteners");
      expect(chapterLink).not.toHaveAttribute("target");
    });

    it("shows the spec type's link alone when no chapter applies", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;

      expect(within(detailPanel).getByRole("link", { name: /AliasSpec/ })).toBeVisible();
      expect(within(detailPanel).queryByText("Learn more")).not.toBeInTheDocument();
    });

    it("renders the CompositionView alongside the spec", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      // CompositionView heads its table with a panel header named Composition
      const frame = within(detailPanel).getByTestId("ingredient-composition-frame");
      expect(within(frame).getByTestId("panel-title")).toHaveTextContent("Composition");
    });

    it("links a saved blend's ingredients, but not those that the user has a spec of", () => {
      const savedBlend = {
        name: "My Blend",
        category: "Dairy",
        CompositeSpec: {
          ByParts: [
            ["1% Milk", 3],
            [savedFructose.name, 1],
          ],
        },
      } as unknown as IngredientSpecJson;
      const savedMilk = { ...savedFructose, name: "1% Milk" };

      const { rerender } = render(<IngredientSearch savedSpecs={[savedFructose, savedBlend]} />);
      fireEvent.click(screen.getByRole("button", { name: /My Blend/ }));
      const list = screen.getByTestId("spec-list");
      expect(
        within(list)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["1% Milk"]);

      rerender(<IngredientSearch savedSpecs={[savedFructose, savedBlend, savedMilk]} />);
      expect(within(list).queryByRole("link")).not.toBeInTheDocument();
    });

    it("keeps the spec's list or JSON, as picked, from one entry to the next", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      expect(screen.getByTestId("spec-list")).toHaveTextContent("Fat1 %");

      fireEvent.click(screen.getByRole("radio", { name: "JSON" }));
      fireEvent.click(screen.getByRole("button", { name: /70% Dark Chocolate/ }));
      expect(screen.queryByTestId("spec-list")).not.toBeInTheDocument();
      expect(screen.getByTestId("ingredient-spec")).toHaveTextContent('"cocoa_solids":70');
    });
  });

  describe("comments rendering", () => {
    it("does not render the comments field inside the JSON spec viewer", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      const tree = specTree(container);
      expect(tree.textContent).not.toContain("comments");
      expect(tree.textContent).not.toContain("https://example.com/sealtest");
    });

    it("renders the raw comments text as a paragraph below the body", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText(/Nutrition facts:/)).toBeInTheDocument();
    });

    it("autoLinks URLs in the comments paragraph", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const link = within(detailPanel).getByRole("link", { name: "https://example.com/sealtest" });
      expect(link).toHaveAttribute("href", "https://example.com/sealtest");
    });

    it("does not render a comments paragraph for entries with no comments field", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      // The viewer keeps no `comments` key at all when the source entry has none
      expect(specTree(container).textContent).not.toContain("comments");
    });

    it("does not render an editable comments textarea (read-only)", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).queryByRole("textbox")).not.toBeInTheDocument();
    });
  });

  describe("data file intro", () => {
    it("shows a built-in entry's file intro, collapsed, above its comments", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /70% Dark Chocolate/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const intro = within(detailPanel).getByText("About Chocolates").closest("details");
      expect(intro).not.toBeNull();
      expect(intro).not.toHaveAttribute("open");
      const comments = within(detailPanel).getByText("Notes on this chocolate.");
      expect((intro as HTMLElement).compareDocumentPosition(comments)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it("starts collapsed again for another entry of the same file", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /70% Dark Chocolate/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const summary = within(detailPanel).getByText("About Chocolates");
      (summary.closest("details") as HTMLDetailsElement).open = true;

      fireEvent.click(screen.getByRole("button", { name: /50% Dark Chocolate/ }));
      const intro = within(detailPanel).getByText("About Chocolates").closest("details");
      expect(intro).not.toHaveAttribute("open");
    });

    it("shows none for an entry whose file has only a title", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(detailPanel.querySelector("details")).toBeNull();
    });

    it("shows none for a saved entry, even one named like a built-in", () => {
      const savedChocolate: IngredientSpecJson = {
        name: "70% Dark Chocolate",
        category: "Chocolate",
        ChocolateSpec: { cocoa_solids: 70 },
      };
      const { container } = render(<IngredientSearch savedSpecs={[savedChocolate]} />);
      fireEvent.click(screen.getByRole("radio", { name: "Saved" }));
      fireEvent.click(screen.getByRole("button", { name: /70% Dark Chocolate/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("saved")).toBeInTheDocument();
      expect(detailPanel.querySelector("details")).toBeNull();
    });
  });

  describe("tabs on a phone", () => {
    beforeEach(unstubWideViewport);

    /** An ingredient with comments, and its neighbors with none, as the phone lists them. */
    const MILK = "3.25% Milk";
    const SEALTEST = "Sealtest 3.25% Milk";
    const SUCROSE = "Sucrose";

    const open = (name: string) =>
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
    const step = (way: "Next" | "Previous") =>
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${way}: `) }));
    const tab = (name: string) => screen.getByRole("tab", { name });
    const selectedTab = () => screen.getByRole("tab", { selected: true }).textContent;

    /** The tabs whose part CSS leaves showing on a phone; jsdom applies none of it. */
    const shownParts = () =>
      screen
        .getAllByRole("tabpanel")
        .filter((panel) => !panel.closest("[class~='max-md:hidden']"))
        .map(
          (panel) => document.getElementById(panel.getAttribute("aria-labelledby")!)?.textContent,
        );

    it("gives the spec, the composition and the comments a tab each", () => {
      render(<IngredientSearch />);
      open(SEALTEST);

      expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
        "Specification",
        "Composition",
        "Comments",
      ]);
      for (const name of ["Specification", "Composition", "Comments"]) {
        fireEvent.click(tab(name));
        expect(shownParts()).toEqual([name]);
      }
      const part = (name: string) => within(screen.getByRole("tabpanel", { name }));
      expect(part("Specification").getByTestId("ingredient-spec")).toBeInTheDocument();
      expect(part("Composition").getByTestId("ingredient-composition-frame")).toBeInTheDocument();
      expect(part("Comments").getByText(/Nutrition facts:/)).toBeInTheDocument();
    });

    it("has no tabs in two columns", () => {
      stubWideViewport();
      render(<IngredientSearch />);
      open(SEALTEST);
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(screen.queryByRole("tabpanel")).not.toBeInTheDocument();
    });

    it("grays out the comments of an ingredient with none", () => {
      render(<IngredientSearch />);
      open(SUCROSE);
      expect(tab("Comments")).toBeDisabled();
    });

    it("opens the comments for a data file's intro alone", () => {
      render(<IngredientSearch />);
      open("50% Dark Chocolate");
      expect(tab("Comments")).toBeEnabled();
    });

    it("keeps the tab through the arrows, and in an ingredient opened from the list", () => {
      render(<IngredientSearch />);
      open(SEALTEST);
      fireEvent.click(tab("Composition"));

      step("Next");
      expect(screen.queryByRole("heading", { name: SEALTEST })).not.toBeInTheDocument();
      expect(selectedTab()).toBe("Composition");

      open(MILK);
      expect(screen.getByRole("heading", { name: MILK })).toBeInTheDocument();
      expect(selectedTab()).toBe("Composition");
    });

    it("shows the spec of an ingredient with no comments, then the next one's comments", () => {
      render(<IngredientSearch />);
      open(SEALTEST);
      fireEvent.click(tab("Comments"));

      step("Next");
      expect(selectedTab()).toBe("Specification");
      expect(shownParts()).toEqual(["Specification"]);

      step("Previous");
      expect(screen.getByRole("heading", { name: SEALTEST })).toBeInTheDocument();
      expect(selectedTab()).toBe("Comments");
    });

    it("keeps the tab after leaving and returning", () => {
      const { leaveAndReturn } = renderWithRetainedState(<IngredientSearch />);
      open(SEALTEST);
      fireEvent.click(tab("Composition"));

      leaveAndReturn();

      expect(selectedTab()).toBe("Composition");
    });
  });

  describe("detail panel — AliasSpec", () => {
    it("shows the alias name as the heading", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      expect(screen.getByRole("heading", { name: "Whole Milk" })).toBeInTheDocument();
    });

    it("shows an 'Alias' badge in the detail header", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("Alias")).toBeInTheDocument();
    });

    it("resolves and shows the target's category meta-tag in the header", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).getByText("Dairy")).toBeInTheDocument();
    });

    it("does not show the literal 'alias for X' text in the detail header", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      expect(within(detailPanel).queryByText(/alias for/i)).not.toBeInTheDocument();
    });

    it("links the alias to the entry it stands for, in the detail header", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      // The header's meta row, which the source tag ends
      const meta = within(detailPanel).getByText("built-in").parentElement!;
      const link = within(meta).getByRole("link", { name: "3.25% Milk" });
      expect(link).toHaveAttribute("href", "/ingredients/3-25-milk");
      expect(link).not.toHaveAttribute("target");
    });

    it("links no entry from the header of an ingredient that is no alias", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      const detailPanel = container.querySelector(".search-detail-panel") as HTMLElement;
      const meta = within(detailPanel).getByText("built-in").parentElement!;
      expect(within(meta).queryAllByRole("link")).toEqual([]);
    });

    it("renders the alias JSON ({ alias, for }) without _source", () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Whole Milk/ }));
      const tree = specTree(container);
      expect(tree.textContent).toContain('"alias":"Whole Milk"');
      expect(tree.textContent).toContain('"for":"3.25% Milk"');
      expect(tree.textContent).not.toContain("_source");
    });
  });

  describe("read-only by design", () => {
    it("does not render a Load button (no onLoad prop)", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));
      expect(screen.queryByRole("button", { name: "Load" })).not.toBeInTheDocument();
    });

    it("does not render a Delete button (no onDelete prop)", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      expect(screen.queryByLabelText(/Delete/i)).not.toBeInTheDocument();
    });

    it("does not render a comments textarea (no onUpdateComments prop)", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });
  });

  describe("links", () => {
    it("shares a built-in ingredient by a link to its page", async () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      fireEvent.click(screen.getByTestId("share-ingredient-button"));

      const link = await screen.findByTestId<HTMLInputElement>("share-link");
      expect(link.value).toBe(`${window.location.origin}/ingredients/sealtest-3-25-milk`);
    });

    it("offers no share action for a saved spec", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      expect(screen.queryByTestId("share-ingredient-button")).not.toBeInTheDocument();
    });

    it("links a built-in ingredient to its page", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sealtest 3.25% Milk/ }));
      expect(screen.getByRole("link", { name: "Open ingredient page" })).toHaveAttribute(
        "href",
        "/ingredients/sealtest-3-25-milk",
      );
    });

    it("links a saved spec to no page", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.click(screen.getByRole("button", { name: /Fructose/ }));
      expect(screen.queryByRole("link", { name: "Open ingredient page" })).not.toBeInTheDocument();
    });
  });

  describe("search filtering", () => {
    it("narrows the list by name", () => {
      render(<IngredientSearch />);
      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "sucrose" },
      });
      expect(screen.getByText("Sucrose")).toBeInTheDocument();
      expect(screen.queryByText("1% Milk")).not.toBeInTheDocument();
    });

    it("narrows the list by category", () => {
      render(<IngredientSearch />);
      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "sweetener" },
      });
      expect(screen.getByText("Sucrose")).toBeInTheDocument();
      expect(screen.queryByText("1% Milk")).not.toBeInTheDocument();
    });

    it("shows the empty-results message when no entries match", () => {
      render(<IngredientSearch />);
      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "zzz-nope" },
      });
      expect(screen.getByText("No ingredients found.")).toBeInTheDocument();
    });

    it("says 'Loading saved ingredients…' instead while the saved ones are pending", () => {
      render(<IngredientSearch savedSpecsPending />);
      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "zzz-no-match" },
      });
      expect(screen.getByText("Loading saved ingredients…")).toBeInTheDocument();
    });

    it("keeps the query after leaving and returning", () => {
      const placeholder = "Search by name or category…";
      const { leaveAndReturn } = renderWithRetainedState(<IngredientSearch />);
      fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: "sucrose" } });

      leaveAndReturn();

      expect(screen.getByPlaceholderText(placeholder)).toHaveValue("sucrose");
      expect(screen.getByText("Sucrose")).toBeInTheDocument();
      expect(screen.queryByText("1% Milk")).not.toBeInTheDocument();
    });

    it("keeps the selected ingredient after leaving and returning", () => {
      const { leaveAndReturn } = renderWithRetainedState(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /Sucrose/ }));

      leaveAndReturn();

      expect(screen.getByRole("heading", { name: "Sucrose" })).toBeInTheDocument();
    });
  });

  describe("list count", () => {
    it("heads the list with the total, built-in and saved", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      expect(screen.getByTestId("list-count")).toHaveTextContent("8 total · 7 built-in, 1 saved");
    });
  });

  describe("category filter", () => {
    const listItem = (name: string) => screen.queryByRole("button", { name: new RegExp(name) });

    it("counts each category's entries, aliases under their target's category", () => {
      render(<IngredientSearch />);
      expect(screen.getByRole("button", { name: "Dairy (4)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Sweetener (1)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Chocolate (2)" })).toBeInTheDocument();
    });

    it("narrows the list to the categories turned on", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: "Sweetener (1)" }));
      expect(listItem("Sucrose")).toBeInTheDocument();
      expect(listItem("1% Milk")).not.toBeInTheDocument();
      expect(screen.getByTestId("list-count")).toHaveTextContent("1 of 7 · 1 built-in, 0 saved");

      fireEvent.click(screen.getByRole("button", { name: "Chocolate (2)" }));
      expect(listItem("70% Dark Chocolate")).toBeInTheDocument();
      expect(listItem("Sucrose")).toBeInTheDocument();
      expect(screen.getByTestId("list-count")).toHaveTextContent("3 of 7 · 3 built-in, 0 saved");
    });

    it("shows an alias under its target's category", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: "Dairy (4)" }));
      expect(listItem("Whole Milk")).toBeInTheDocument();
      expect(listItem("Sucrose")).not.toBeInTheDocument();
    });

    it("counts only what the query and the source let through", () => {
      render(<IngredientSearch savedSpecs={[savedFructose]} />);
      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "milk" },
      });
      expect(screen.getByRole("button", { name: "Dairy (4)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Sweetener (0)" })).toBeDisabled();

      fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
        target: { value: "" },
      });
      fireEvent.click(screen.getByRole("radio", { name: "Saved" }));
      expect(screen.getByRole("button", { name: "Sweetener (1)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Dairy (0)" })).toBeDisabled();
    });

    it("shows every entry again after Clear", () => {
      render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: "Sweetener (1)" }));
      fireEvent.click(screen.getByRole("button", { name: "Clear category filter" }));
      expect(listItem("1% Milk")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Sweetener (1)" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });

    it("keeps the categories turned on after leaving and returning", () => {
      const { leaveAndReturn } = renderWithRetainedState(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: "Sweetener (1)" }));

      leaveAndReturn();

      expect(screen.getByRole("button", { name: "Sweetener (1)" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(listItem("1% Milk")).not.toBeInTheDocument();
    });
  });

  describe("Select persistence", () => {
    const FILTER_KEY = `${STORAGE_KEYS.ingredientSearchCompositionView}:filter`;

    it("writes the KeyFilter leaf key when the select changes", async () => {
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      await act(async () => {});

      await setKeyFilterSelect(container, KeyFilter.All);
      await act(async () => {});

      expect(localStorage.getItem(FILTER_KEY)).toBe(JSON.stringify(KeyFilter.All));
    });

    it("restores the KeyFilter value on remount", async () => {
      localStorage.setItem(FILTER_KEY, JSON.stringify(KeyFilter.All));
      const { container } = render(<IngredientSearch />);
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.All);
    });
  });

  describe("Ingredient WASM lifetime (StrictMode)", () => {
    it("does not crash on re-render after a StrictMode mount cycle", () => {
      // StrictMode's setup → cleanup → setup mount cycle frees the live Ingredient under the old
      // effect-cleanup code; a bare render() runs the effect once, so the other tests never hit it.
      render(
        <StrictMode>
          <IngredientSearch />
        </StrictMode>,
      );
      fireEvent.click(screen.getByRole("button", { name: /1% Milk/ }));

      // Typing re-renders the detail body, re-reading `ingredient.composition`; before the fix that
      // hit the freed object and threw "null pointer passed to rust".
      expect(() =>
        fireEvent.change(screen.getByPlaceholderText("Search by name or category…"), {
          target: { value: "1% Mil" },
        }),
      ).not.toThrow();

      // Composition table re-rendered, proving the read hit a live object.
      const detailPanel = document.querySelector(".search-detail-panel") as HTMLElement;
      const frame = within(detailPanel).getByTestId("ingredient-composition-frame");
      expect(within(frame).getByTestId("panel-title")).toHaveTextContent("Composition");
    });
  });
});
