import "@testing-library/jest-dom/vitest";

import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";
import { render, screen, cleanup, fireEvent, act, within } from "@testing-library/react";

import { allRecipeEntries, recipeEntryId, type LightRecipe } from "@workspace/sci-cream";

import { ShareViewer } from "./recipe-share-viewer";
import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { USER_DEFINED_FRUCTOSE_SPEC } from "@/__tests__/seed-assets";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";
import type { RecipeStore } from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import {
  MAX_ENCODED_CHARS,
  SHARE_PAYLOAD_VERSION,
  encodeSharePayload,
  makeSharePayload,
  type SharePayload,
} from "@/lib/recipe/share";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const routerPush = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: routerPush }) }));

// `tables/recipe` is in this tree and imports the saved-recipe actions. Stubbing them draws the
// boundary Next.js would around a `"use server"` module; the runner otherwise loads NextAuth.
vi.mock("@/lib/data/recipes", () => ({
  createUserRecipe: vi.fn(),
  createUserRecipeVersion: vi.fn(),
  renameUserRecipe: vi.fn(),
  updateUserRecipeVersion: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Fixtures and helpers
// ---------------------------------------------------------------------------

const ROWS: LightRecipe = [
  ["Whole Milk", 500],
  ["Sucrose", 100],
];

/** Set the URL fragment and render the viewer; decoding is async, so callers must `find*`. */
function renderWithHash(encoded: string, ui = <ShareViewer />) {
  window.location.hash = `#${encoded}`;
  return render(ui);
}

/** Point the already-rendered viewer at a new payload by changing the fragment. */
function changeHash(encoded: string) {
  act(() => {
    window.location.hash = `#${encoded}`;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("ShareViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.location.hash = "";
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  describe("ready state", () => {
    it("renders the recipe name, rows, and mix properties for a valid link", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));

      expect(await screen.findByRole("heading", { name: "Shared Base" })).toBeVisible();
      const wholeMilk = screen.getByRole("cell", { name: "Whole Milk" });
      expect(wholeMilk).toBeVisible();
      // Scoped to the ingredient table, as the properties may have a "Sucrose" row too
      const recipeTable = wholeMilk.closest("table")!;
      expect(within(recipeTable).getByRole("cell", { name: "Sucrose" })).toBeVisible();
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
      expect(screen.queryByTestId("share-unresolved-warning")).not.toBeInTheDocument();
      expect(screen.queryByTestId("share-error")).not.toBeInTheDocument();
    });

    it("renders shared comments read-only beneath the body", async () => {
      const payload = makeSharePayload("With Notes", ROWS, undefined, "Ripen overnight.");
      renderWithHash(await encodeSharePayload(payload));

      expect(await screen.findByText("Ripen overnight.")).toBeVisible();
    });

    it("resolves rows against a valid inlined user-defined spec", async () => {
      const rows: LightRecipe = [...ROWS, [USER_DEFINED_FRUCTOSE_SPEC.name, 25]];
      const payload = makeSharePayload("With Spec", rows, undefined, undefined, [
        USER_DEFINED_FRUCTOSE_SPEC,
      ]);
      renderWithHash(await encodeSharePayload(payload));

      await screen.findByRole("heading", { name: "With Spec" });
      expect(screen.queryByTestId("share-unresolved-warning")).not.toBeInTheDocument();
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
    });

    it("links a built-in ingredient to its page, in place", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));

      const link = await screen.findByRole("link", { name: "Whole Milk" });
      expect(link).toHaveAttribute("href", "/ingredients/whole-milk");
      expect(link).not.toHaveAttribute("target");
    });

    it("links no ingredient the link's own specs define, a built-in's name or not", async () => {
      // A spec named as a built-in replaces it in the calculation, so its page would mislead
      const ownSucrose = { ...USER_DEFINED_FRUCTOSE_SPEC, name: "Sucrose" };
      const rows: LightRecipe = [...ROWS, [USER_DEFINED_FRUCTOSE_SPEC.name, 25]];
      const payload = makeSharePayload("With Spec", rows, undefined, undefined, [
        USER_DEFINED_FRUCTOSE_SPEC,
        ownSucrose,
      ]);
      renderWithHash(await encodeSharePayload(payload));

      await screen.findByRole("heading", { name: "With Spec" });
      expect(screen.getByRole("link", { name: "Whole Milk" })).toBeInTheDocument();
      for (const name of ["Sucrose", USER_DEFINED_FRUCTOSE_SPEC.name]) {
        expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
      }
    });

    it("re-decodes when the fragment changes without a remount", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("First", ROWS)));
      await screen.findByRole("heading", { name: "First" });

      changeHash(await encodeSharePayload(makeSharePayload("Second", ROWS)));
      expect(await screen.findByRole("heading", { name: "Second" })).toBeVisible();
    });
  });

  describe("unresolved rows", () => {
    const rows: LightRecipe = [
      ["Whole Milk", 500],
      ["Not A Real Ingredient", 25],
    ];

    it("warns, flags the row, and still shows properties from the rows that resolve", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Partly Unknown", rows)));

      expect(await screen.findByTestId("share-unresolved-warning")).toBeVisible();
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
      expect(screen.getByRole("cell", { name: "Not A Real Ingredient" })).toHaveClass(
        /outline-red-400/,
      );
    });
  });

  describe("mixError degradation", () => {
    // The WASM calc throws by design here, logging an expected `share:` error; swallow it.
    let consoleErrorSpy: MockInstance<typeof console.error>;
    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => consoleErrorSpy.mockRestore());

    it("flags the evaporation readout red instead of failing the link", async () => {
      // Evaporation far exceeding the mix's water: the WASM calculation throws
      const payload = makeSharePayload("Evap Overflow", [["Sucrose", 100]], 500);
      renderWithHash(await encodeSharePayload(payload));

      await screen.findByRole("heading", { name: "Evap Overflow" });
      const readout = screen.getByTitle(/Invalid evaporation/);
      expect(readout).toBeInTheDocument();
      expect(readout).toHaveClass("outline-red-400");
      expect(readout).toHaveTextContent("500");
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
      expect(screen.queryByTestId("share-error")).not.toBeInTheDocument();
    });
  });

  describe("error states", () => {
    // Every case drives a failure path that logs an expected `share:` error; swallow it.
    let consoleErrorSpy: MockInstance<typeof console.error>;
    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => consoleErrorSpy.mockRestore());

    it("shows the Invalid message for a corrupted fragment", async () => {
      renderWithHash("not-a-valid-payload");
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/invalid or corrupted/);
    });

    it("shows the UnknownVersion message for a newer payload version", async () => {
      const future = {
        ...makeSharePayload("Future", ROWS),
        v: SHARE_PAYLOAD_VERSION + 1,
      } as unknown as SharePayload;
      renderWithHash(await encodeSharePayload(future));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/newer version/);
    });

    it("shows the TooLarge message for an over-long fragment", async () => {
      renderWithHash("A".repeat(MAX_ENCODED_CHARS + 1));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/maximum supported size/);
    });

    it("shows the InvalidSpec message when an inlined spec fails to seed", async () => {
      const payload = makeSharePayload("Bad Spec", ROWS, undefined, undefined, [
        { NotASpecKind: { nonsense: true } },
      ]);
      renderWithHash(await encodeSharePayload(payload));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/invalid ingredient spec/);
    });
  });

  describe("open in calculator", () => {
    it("writes the recipe store to the chosen slot and navigates", async () => {
      const payload = makeSharePayload("To Calculator", ROWS, 50);
      renderWithHash(await encodeSharePayload(payload));

      fireEvent.click(await screen.findByRole("button", { name: "Open in calculator as Recipe" }));

      expect(routerPush).toHaveBeenCalledWith("/calculator");
      const stores = JSON.parse(
        localStorage.getItem(STORAGE_KEYS.recipeStores) ?? "[]",
      ) as RecipeStore[];
      expect(stores[0]).toEqual({
        name: "To Calculator",
        serializedRows: "Whole Milk\t500\nSucrose\t100",
        evaporation: 50,
      });
    });

    it("opens the calculator's editor on the slot it loaded into", async () => {
      const store = new Map<string, unknown>();
      const encoded = await encodeSharePayload(makeSharePayload("To Ref B", ROWS));
      renderWithHash(
        encoded,
        <RetainedStateContext value={store}>
          <ShareViewer />
        </RetainedStateContext>,
      );
      fireEvent.click(await screen.findByRole("button", { name: "Open in calculator as Ref B" }));

      const stores = JSON.parse(
        localStorage.getItem(STORAGE_KEYS.recipeStores) ?? "[]",
      ) as RecipeStore[];
      expect(stores[2].name).toBe("To Ref B");
      expect(store.get(recipeIdxKey(STORAGE_KEYS.recipeEditorPanel))).toBe(2);
    });

    it("leaves the calculator's profile for a shared recipe, which has none", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Shared", ROWS)));

      fireEvent.click(await screen.findByRole("button", { name: "Open in calculator as Recipe" }));

      expect(localStorage.getItem(STORAGE_KEYS.calculatorProfile)).toBeNull();
    });
  });

  // Under jsdom's viewport, which reads as a phone
  describe("tabs on a phone", () => {
    it("opens on the ingredients, with the properties and the comments in tabs", async () => {
      const payload = makeSharePayload("With Notes", ROWS, undefined, "Ripen overnight.");
      renderWithHash(await encodeSharePayload(payload));

      expect(await screen.findByRole("tab", { selected: true })).toHaveTextContent("Ingredients");
      fireEvent.click(screen.getByRole("tab", { name: "Comments" }));
      const comments = screen.getByRole("tabpanel", { name: "Comments" });
      expect(within(comments).getByText("Ripen overnight.")).toBeInTheDocument();
    });

    it("grays out the comments when the recipe has none", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));
      expect(await screen.findByRole("tab", { name: "Comments" })).toBeDisabled();
    });

    it("has no tabs in an embed, whose frame can fit both columns", async () => {
      const payload = makeSharePayload("Embedded", ROWS, undefined, "Ripen overnight.");
      renderWithHash(await encodeSharePayload(payload), <ShareViewer embed />);

      expect(await screen.findByText("Ripen overnight.")).toBeVisible();
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });
  });

  describe("embed variant", () => {
    it("replaces the calculator handoff with a full-view link", async () => {
      const encoded = await encodeSharePayload(makeSharePayload("Embedded", ROWS));
      renderWithHash(encoded, <ShareViewer embed />);

      await screen.findByRole("heading", { name: "Embedded" });
      expect(
        screen.queryByRole("group", { name: "Open in calculator as" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
        "href",
        `/share#${encoded}`,
      );
    });

    it("tags a recipe from a payload as shared, not built-in", async () => {
      renderWithHash(
        await encodeSharePayload(makeSharePayload("Embedded", ROWS)),
        <ShareViewer embed />,
      );

      expect(await screen.findByRole("heading", { name: "Embedded" })).toBeVisible();
      expect(screen.getByText("shared recipe")).toBeVisible();
      expect(screen.queryByText("built-in")).not.toBeInTheDocument();
    });

    it("opens the comments' links to the app in a new tab, as the frame can't be left", async () => {
      const comments = "Mind its [POD](/docs/reference/sweeteners#pod).";
      renderWithHash(
        await encodeSharePayload(makeSharePayload("Embedded", ROWS, undefined, comments)),
        <ShareViewer embed />,
      );

      const link = await screen.findByRole("link", { name: "POD" });
      expect(link).toHaveAttribute("href", "/docs/reference/sweeteners#pod");
      expect(link).toHaveAttribute("target", "_blank");
    });

    it("opens the comments' links to the app in place outside an embed", async () => {
      const comments = "Mind its [POD](/docs/reference/sweeteners#pod).";
      renderWithHash(
        await encodeSharePayload(makeSharePayload("Shared", ROWS, undefined, comments)),
      );

      expect(await screen.findByRole("link", { name: "POD" })).not.toHaveAttribute("target");
    });
  });

  describe("a built-in recipe its page gives", () => {
    const STANDARD_BASE = allRecipeEntries.find(
      (entry) => recipeEntryId(entry) === "Underbelly: Standard Base",
    )!;

    it("holds the recipe in its server render, before any effect runs", () => {
      const html = renderToString(<ShareViewer builtIn={STANDARD_BASE} />);

      expect(html).toContain("Standard Base");
      expect(html).toContain("Skimmed Milk Powder");
      expect(html).not.toContain("Loading shared recipe");
    });

    it("shows the recipe, with its author and tag", () => {
      render(<ShareViewer builtIn={STANDARD_BASE} />);

      expect(screen.getByRole("heading", { name: "Standard Base" })).toBeVisible();
      expect(screen.getByRole("link", { name: "Underbelly" })).toHaveAttribute(
        "href",
        "/recipes/underbelly",
      );
      expect(screen.getByText("built-in")).toBeVisible();
      expect(screen.getByRole("cell", { name: "Skimmed Milk Powder" })).toBeVisible();
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
    });

    it("grades it against its own profile, shown read-only", () => {
      const whiteCream = allRecipeEntries.find(
        (entry) => recipeEntryId(entry) === "Corvitto: White Cream, -11°C",
      )!;
      render(<ShareViewer builtIn={whiteCream} />);

      expect(screen.getByText("Gelato · White")).toBeVisible();
      expect(screen.queryByTestId("profile-editor")).not.toBeInTheDocument();
    });

    it("has the calculator grade it as its own style, opened in the main slot", () => {
      const whiteCream = allRecipeEntries.find(
        (entry) => recipeEntryId(entry) === "Corvitto: White Cream, -11°C",
      )!;
      render(<ShareViewer builtIn={whiteCream} />);

      fireEvent.click(screen.getByRole("button", { name: "Open in calculator as Recipe" }));

      expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.calculatorProfile)!)).toEqual({
        style: "Gelato",
        base: "auto",
        flavors: "auto",
      });
    });

    it("shows its data file's intro, collapsed", () => {
      render(<ShareViewer builtIn={STANDARD_BASE} />);

      const intro = screen.getByText("About Underbelly Recipes").closest("details");
      expect(intro).toBeInTheDocument();
      expect(intro).not.toHaveAttribute("open");
    });

    it("links its ingredients to their pages, in place", () => {
      render(<ShareViewer builtIn={STANDARD_BASE} />);

      const link = screen.getByRole("link", { name: "Skimmed Milk Powder" });
      expect(link).toHaveAttribute("href", "/ingredients/skimmed-milk-powder");
      expect(link).not.toHaveAttribute("target");
    });

    it("links back to the recipe search", () => {
      render(<ShareViewer builtIn={STANDARD_BASE} />);

      expect(screen.getByRole("link", { name: "All recipes" })).toHaveAttribute("href", "/recipes");
    });

    it("in the embed, links the full recipe to its page, and shows the author and intro", () => {
      render(<ShareViewer embed builtIn={STANDARD_BASE} />);

      expect(screen.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
        "href",
        "/recipes/underbelly/standard-base",
      );
      expect(screen.queryByRole("link", { name: "All recipes" })).not.toBeInTheDocument();
      expect(screen.getByText("Underbelly")).not.toHaveAttribute("href");
      expect(screen.getByText("About Underbelly Recipes").closest("details")).not.toHaveAttribute(
        "open",
      );
    });

    it("in the embed, opens its ingredients' and notes' links in a new tab", () => {
      render(<ShareViewer embed builtIn={STANDARD_BASE} />);

      const row = screen.getByRole("link", { name: "Skimmed Milk Powder" });
      expect(row).toHaveAttribute("href", "/ingredients/skimmed-milk-powder");
      // The notes link 'Egg Yolk' too, beside its row, across a line break a browser would collapse
      const eggYolk = screen.getAllByRole("link", { name: /^Egg\s+Yolk$/ });
      expect(eggYolk).toHaveLength(2);
      for (const link of [row, ...eggYolk]) expect(link).toHaveAttribute("target", "_blank");
    });

    it("in the embed, opens its intro's links to the app in a new tab", () => {
      // Dana Cree's intro links the Reference and the API docs
      const cree = allRecipeEntries.find((entry) => entry.author === "Dana Cree")!;
      render(<ShareViewer embed builtIn={cree} />);

      const intro = screen.getByText("About Dana Cree Recipes").closest("details")!;
      const appLinks = [...intro.querySelectorAll('a[href^="/"]')];
      expect(appLinks.length).toBeGreaterThan(0);
      for (const link of appLinks) expect(link).toHaveAttribute("target", "_blank");
    });

    it("leaves the intro and the link to the search off a shared recipe", async () => {
      renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));

      await screen.findByRole("heading", { name: "Shared Base" });
      expect(screen.queryByText(/^About /)).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "All recipes" })).not.toBeInTheDocument();
    });
  });

  describe("WASM lifetime (StrictMode)", () => {
    it("survives a StrictMode mount cycle and a payload replacement", async () => {
      renderWithHash(
        await encodeSharePayload(makeSharePayload("First", ROWS)),
        <StrictMode>
          <ShareViewer />
        </StrictMode>,
      );
      await screen.findByRole("heading", { name: "First" });

      // Replacing the payload frees the previous bridge and MixProperties via useFreeOnReplace;
      // the re-render must read only live objects.
      changeHash(await encodeSharePayload(makeSharePayload("Second", ROWS)));
      await screen.findByRole("heading", { name: "Second" });
      expect(screen.getByTestId("overview-rows")).toBeInTheDocument();
    });
  });
});
