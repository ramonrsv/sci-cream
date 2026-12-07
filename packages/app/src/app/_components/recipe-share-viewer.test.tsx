import "@testing-library/jest-dom/vitest";

import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act, within } from "@testing-library/react";

import { allRecipeEntries, recipeEntryId, type LightRecipe } from "@workspace/sci-cream";

import { ShareViewer } from "./recipe-share-viewer";
import { recipeIdxKey } from "@/app/_elements/selects/recipe-select";
import { USER_DEFINED_FRUCTOSE_SPEC } from "@/__tests__/seed-assets";
import { selectOptionByLabel } from "@/__tests__/unit/select";
import { RetainedStateContext } from "@/lib/hooks/use-retained-state";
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
async function renderWithHash(encoded: string, ui = <ShareViewer />) {
  window.location.hash = `#${encoded}`;
  return render(ui);
}

/** Point the already-rendered viewer at a new payload by changing the fragment. */
async function changeHash(encoded: string) {
  await act(async () => {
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
      await renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));

      expect(await screen.findByRole("heading", { name: "Shared Base" })).toBeVisible();
      const wholeMilk = screen.getByRole("cell", { name: "Whole Milk" });
      expect(wholeMilk).toBeVisible();
      // Scoped to the ingredient table, as the properties table has a "Sucrose" row too
      const recipeTable = wholeMilk.closest("table")!;
      expect(within(recipeTable).getByRole("cell", { name: "Sucrose" })).toBeVisible();
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
      expect(screen.queryByTestId("share-unresolved-warning")).not.toBeInTheDocument();
      expect(screen.queryByTestId("share-error")).not.toBeInTheDocument();
    });

    it("renders shared comments read-only beneath the body", async () => {
      const payload = makeSharePayload("With Notes", ROWS, undefined, "Ripen overnight.");
      await renderWithHash(await encodeSharePayload(payload));

      expect(await screen.findByText("Ripen overnight.")).toBeVisible();
    });

    it("resolves rows against a valid inlined user-defined spec", async () => {
      const rows: LightRecipe = [...ROWS, [USER_DEFINED_FRUCTOSE_SPEC.name, 25]];
      const payload = makeSharePayload("With Spec", rows, undefined, undefined, [
        USER_DEFINED_FRUCTOSE_SPEC,
      ]);
      await renderWithHash(await encodeSharePayload(payload));

      await screen.findByRole("heading", { name: "With Spec" });
      expect(screen.queryByTestId("share-unresolved-warning")).not.toBeInTheDocument();
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
    });

    it("re-decodes when the fragment changes without a remount", async () => {
      await renderWithHash(await encodeSharePayload(makeSharePayload("First", ROWS)));
      await screen.findByRole("heading", { name: "First" });

      await changeHash(await encodeSharePayload(makeSharePayload("Second", ROWS)));
      expect(await screen.findByRole("heading", { name: "Second" })).toBeVisible();
    });
  });

  describe("unresolved rows", () => {
    const rows: LightRecipe = [
      ["Whole Milk", 500],
      ["Not A Real Ingredient", 25],
    ];

    it("warns, flags the row, and still shows properties from the rows that resolve", async () => {
      await renderWithHash(await encodeSharePayload(makeSharePayload("Partly Unknown", rows)));

      expect(await screen.findByTestId("share-unresolved-warning")).toBeVisible();
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
      expect(screen.getByRole("cell", { name: "Not A Real Ingredient" })).toHaveClass(
        /outline-red-400/,
      );
    });
  });

  describe("mixError degradation", () => {
    // The WASM calc throws by design here, logging an expected `share:` error; swallow it.
    let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => consoleErrorSpy.mockRestore());

    it("flags the evaporation readout red instead of failing the link", async () => {
      // Evaporation far exceeding the mix's water: the WASM calculation throws
      const payload = makeSharePayload("Evap Overflow", [["Sucrose", 100]], 500);
      await renderWithHash(await encodeSharePayload(payload));

      await screen.findByRole("heading", { name: "Evap Overflow" });
      const readout = screen.getByTitle(/Invalid evaporation/);
      expect(readout).toBeInTheDocument();
      expect(readout).toHaveClass("outline-red-400");
      expect(readout).toHaveTextContent("500");
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
      expect(screen.queryByTestId("share-error")).not.toBeInTheDocument();
    });
  });

  describe("error states", () => {
    // Every case drives a failure path that logs an expected `share:` error; swallow it.
    let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => consoleErrorSpy.mockRestore());

    it("shows the Invalid message for a corrupted fragment", async () => {
      await renderWithHash("not-a-valid-payload");
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/invalid or corrupted/);
    });

    it("shows the UnknownVersion message for a newer payload version", async () => {
      const future = {
        ...makeSharePayload("Future", ROWS),
        v: SHARE_PAYLOAD_VERSION + 1,
      } as unknown as SharePayload;
      await renderWithHash(await encodeSharePayload(future));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/newer version/);
    });

    it("shows the TooLarge message for an over-long fragment", async () => {
      await renderWithHash("A".repeat(MAX_ENCODED_CHARS + 1));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/maximum supported size/);
    });

    it("shows the InvalidSpec message when an inlined spec fails to seed", async () => {
      const payload = makeSharePayload("Bad Spec", ROWS, undefined, undefined, [
        { NotASpecKind: { nonsense: true } },
      ]);
      await renderWithHash(await encodeSharePayload(payload));
      expect(await screen.findByTestId("share-error")).toHaveTextContent(/invalid ingredient spec/);
    });
  });

  describe("open in calculator", () => {
    it("writes the recipe store to the chosen slot and navigates", async () => {
      const payload = makeSharePayload("To Calculator", ROWS, 50);
      await renderWithHash(await encodeSharePayload(payload));

      fireEvent.click(await screen.findByRole("button", { name: "Open in calculator" }));

      expect(routerPush).toHaveBeenCalledWith("/calculator");
      const stores = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores) ?? "[]");
      expect(stores[0]).toEqual({
        name: "To Calculator",
        serializedRows: "Whole Milk\t500\nSucrose\t100",
        evaporation: 50,
      });
    });

    it("opens the calculator's editor on the slot it loaded into", async () => {
      const store = new Map<string, unknown>();
      const encoded = await encodeSharePayload(makeSharePayload("To Ref B", ROWS));
      await renderWithHash(
        encoded,
        <RetainedStateContext value={store}>
          <ShareViewer />
        </RetainedStateContext>,
      );
      await screen.findByRole("button", { name: "Open in calculator" });
      await selectOptionByLabel("Target slot", "Ref B");

      fireEvent.click(screen.getByRole("button", { name: "Open in calculator" }));

      const stores = JSON.parse(localStorage.getItem(STORAGE_KEYS.recipeStores) ?? "[]");
      expect(stores[2].name).toBe("To Ref B");
      expect(store.get(recipeIdxKey(STORAGE_KEYS.recipeEditorPanel))).toBe(2);
    });
  });

  describe("embed variant", () => {
    it("replaces the calculator handoff with a full-view link", async () => {
      const encoded = await encodeSharePayload(makeSharePayload("Embedded", ROWS));
      await renderWithHash(encoded, <ShareViewer embed />);

      await screen.findByRole("heading", { name: "Embedded" });
      expect(screen.queryByRole("button", { name: "Open in calculator" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
        "href",
        `/share#${encoded}`,
      );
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
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
    });

    it("shows its data file's intro, collapsed", () => {
      render(<ShareViewer builtIn={STANDARD_BASE} />);

      const intro = screen.getByText("About Underbelly Recipes").closest("details");
      expect(intro).toBeInTheDocument();
      expect(intro).not.toHaveAttribute("open");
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

    it("leaves the intro and the link to the search off a shared recipe", async () => {
      await renderWithHash(await encodeSharePayload(makeSharePayload("Shared Base", ROWS)));

      await screen.findByRole("heading", { name: "Shared Base" });
      expect(screen.queryByText(/^About /)).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "All recipes" })).not.toBeInTheDocument();
    });
  });

  describe("embed of a built-in recipe by name", () => {
    /** Open the viewer on `url`, whose params and fragment it reads on mount. */
    function renderAt(url: string, ui = <ShareViewer embed />) {
      window.history.replaceState(null, "", url);
      return render(ui);
    }

    afterEach(() => {
      window.history.replaceState(null, "", "/");
    });

    it("shows the built-in recipe the params name, with its author and tag", async () => {
      renderAt("/share/embed?name=Standard+Base&author=Underbelly");

      expect(await screen.findByRole("heading", { name: "Standard Base" })).toBeVisible();
      expect(screen.getByText("Underbelly")).toBeVisible();
      expect(screen.getByText("built-in")).toBeVisible();
      expect(screen.queryByText("shared recipe")).not.toBeInTheDocument();
      expect(screen.getByRole("cell", { name: "Skimmed Milk Powder" })).toBeVisible();
    });

    it("tags a recipe from a payload as shared, not built-in", async () => {
      const encoded = await encodeSharePayload(makeSharePayload("Embedded", ROWS));
      renderAt(`/share/embed#${encoded}`);

      expect(await screen.findByRole("heading", { name: "Embedded" })).toBeVisible();
      expect(screen.getByText("shared recipe")).toBeVisible();
      expect(screen.queryByText("built-in")).not.toBeInTheDocument();
    });

    it("links the full recipe to its page", async () => {
      renderAt("/share/embed?name=Standard+Base&author=Underbelly");

      await screen.findByRole("heading", { name: "Standard Base" });
      expect(screen.getByRole("link", { name: "View full recipe" })).toHaveAttribute(
        "href",
        "/recipes/underbelly/standard-base",
      );
    });

    it("tells of params naming no built-in recipe", async () => {
      renderAt("/share/embed?name=Standard+Base&author=Nobody");

      expect(await screen.findByTestId("share-error")).toHaveTextContent(
        'No built-in recipe named "Standard Base" by Nobody.',
      );
    });

    it("leaves the full-page viewer to its fragment, whatever the params", async () => {
      const encoded = await encodeSharePayload(makeSharePayload("Shared Base", ROWS));
      renderAt(`/share?name=Standard+Base&author=Underbelly#${encoded}`, <ShareViewer />);

      expect(await screen.findByRole("heading", { name: "Shared Base" })).toBeVisible();
    });
  });

  describe("WASM lifetime (StrictMode)", () => {
    it("survives a StrictMode mount cycle and a payload replacement", async () => {
      await renderWithHash(
        await encodeSharePayload(makeSharePayload("First", ROWS)),
        <StrictMode>
          <ShareViewer />
        </StrictMode>,
      );
      await screen.findByRole("heading", { name: "First" });

      // Replacing the payload frees the previous bridge and MixProperties via useFreeOnReplace;
      // the re-render must read only live objects.
      await changeHash(await encodeSharePayload(makeSharePayload("Second", ROWS)));
      await screen.findByRole("heading", { name: "Second" });
      expect(screen.getByTestId("properties-table-pane")).toBeInTheDocument();
    });
  });
});
