import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";

import { useSession } from "next-auth/react";
import { fetchAllUserIngredientSpecs } from "@/lib/data/ingredients";
import { fetchAllUserSavedRecipes, type SavedRecipeJson } from "@/lib/data/recipes";
import { fetchAllUserBatches } from "@/lib/data/batches";
import { fetchUnreadNotificationCount } from "@/lib/data/notifications";

import { SessionResourcesProvider } from "./session-resources-provider";
import { NotificationBell } from "@/app/_elements/notification-bell";
import { useSessionResources } from "@/lib/resources/session";
import { DataError } from "@/lib/result";

// ---------------------------------------------------------------------------
// Mocks — the real WASM module is used so the provider builds a genuine bridge.
// ---------------------------------------------------------------------------

vi.mock("next-auth/react", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/data/recipes", () => ({
  fetchAllUserSavedRecipes: vi.fn().mockResolvedValue({ ok: true, value: [] }),
}));
vi.mock("@/lib/data/ingredients", () => ({
  fetchAllUserIngredientSpecs: vi.fn().mockResolvedValue({ ok: true, value: [] }),
}));
vi.mock("@/lib/data/batches", () => ({
  fetchAllUserBatches: vi.fn().mockResolvedValue({ ok: true, value: [] }),
}));
vi.mock("@/lib/data/notifications", () => ({
  fetchUnreadNotificationCount: vi.fn().mockResolvedValue({ ok: true, value: 0 }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));

// Spy on the embedded-data seeder (wrapping the real one) so we can assert the provider seeds the
// shared bridge specifically from embedded data — not via some other seeding path.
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Mock a signed-in session for the next render. */
function mockSignedIn(email = "a@b.c") {
  vi.mocked(useSession).mockReturnValue({
    data: { user: { email }, expires: "" },
    status: "authenticated",
    update: vi.fn(),
  });
}

/** Mock a signed-out session for the next render. */
function mockSignedOut() {
  vi.mocked(useSession).mockReturnValue({ data: null, status: "unauthenticated", update: vi.fn() });
}

/** Test consumer that surfaces the shared saved-recipes count and a refresh trigger. */
function Consumer() {
  const { savedRecipes, refreshUserRecipes } = useSessionResources();
  return (
    <button type="button" onClick={() => void refreshUserRecipes()}>
      recipes:{savedRecipes.length}
    </button>
  );
}

/** Test consumer that surfaces whether the saved batches have been fetched yet. */
function BatchesConsumer() {
  const { savedBatches, savedBatchesLoaded } = useSessionResources();
  return (
    <p>
      batches:{savedBatches.length}:{savedBatchesLoaded ? "loaded" : "pending"}
    </p>
  );
}

/** Test consumer that surfaces whether the saved recipes have been fetched yet. */
function RecipesConsumer() {
  const { savedRecipes, savedRecipesLoaded } = useSessionResources();
  return (
    <p>
      recipes:{savedRecipes.length}:{savedRecipesLoaded ? "loaded" : "pending"}
    </p>
  );
}

/** Render the provider wrapping the test consumer. */
function renderProvider() {
  return render(
    <SessionResourcesProvider>
      <Consumer />
    </SessionResourcesProvider>,
  );
}

const savedRecipe: SavedRecipeJson = {
  id: 42,
  name: "Standard Base",
  versions: [{ version: 1, recipe: [["Whole Milk", 100]], createdAt: "" }],
};

// ---------------------------------------------------------------------------
// SessionResourcesProvider
// ---------------------------------------------------------------------------

describe("SessionResourcesProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchAllUserSavedRecipes).mockResolvedValue({ ok: true, value: [] });
    vi.mocked(fetchAllUserIngredientSpecs).mockResolvedValue({ ok: true, value: [] });
    vi.mocked(fetchAllUserBatches).mockResolvedValue({ ok: true, value: [] });
    mockSignedOut();
  });

  afterEach(cleanup);

  it("seeds the shared bridge from embedded data on mount", async () => {
    const { new_ingredient_database_seeded_from_embedded_data } =
      await import("@workspace/sci-cream");
    renderProvider();
    expect(new_ingredient_database_seeded_from_embedded_data).toHaveBeenCalled();
  });

  it("does not fetch user data when signed out", async () => {
    renderProvider();
    // Let any pending effects/microtasks flush before asserting nothing was fetched.
    await waitFor(() => expect(screen.getByRole("button")).toBeInTheDocument());
    expect(fetchAllUserSavedRecipes).not.toHaveBeenCalled();
    expect(fetchAllUserIngredientSpecs).not.toHaveBeenCalled();
    expect(fetchAllUserBatches).not.toHaveBeenCalled();
  });

  it("fetches saved recipes and ingredient specs once on mount when signed in", async () => {
    mockSignedIn();
    renderProvider();

    await waitFor(() => {
      expect(fetchAllUserSavedRecipes).toHaveBeenCalledWith();
      expect(fetchAllUserIngredientSpecs).toHaveBeenCalledWith();
      expect(fetchAllUserBatches).toHaveBeenCalledWith();
    });
  });

  it("marks the saved batches loaded only once their fetch has resolved", async () => {
    mockSignedIn();
    let resolveFetch: (value: Awaited<ReturnType<typeof fetchAllUserBatches>>) => void = () => {};
    vi.mocked(fetchAllUserBatches).mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    render(
      <SessionResourcesProvider>
        <BatchesConsumer />
      </SessionResourcesProvider>,
    );

    // Fetch in flight: an empty list here means "not here yet", not "none".
    await waitFor(() => expect(fetchAllUserBatches).toHaveBeenCalled());
    expect(screen.getByText("batches:0:pending")).toBeInTheDocument();

    resolveFetch({ ok: true, value: [] });
    expect(await screen.findByText("batches:0:loaded")).toBeInTheDocument();
  });

  it("marks the saved recipes loaded only once their fetch has resolved", async () => {
    mockSignedIn();
    type FetchResult = Awaited<ReturnType<typeof fetchAllUserSavedRecipes>>;
    let resolveFetch: (value: FetchResult) => void = () => {};
    vi.mocked(fetchAllUserSavedRecipes).mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    render(
      <SessionResourcesProvider>
        <RecipesConsumer />
      </SessionResourcesProvider>,
    );

    await waitFor(() => expect(fetchAllUserSavedRecipes).toHaveBeenCalled());
    expect(screen.getByText("recipes:0:pending")).toBeInTheDocument();

    resolveFetch({ ok: true, value: [] });
    expect(await screen.findByText("recipes:0:loaded")).toBeInTheDocument();
  });

  it("leaves the saved batches unloaded when their fetch is refused", async () => {
    mockSignedIn();
    vi.mocked(fetchAllUserBatches).mockResolvedValue({
      ok: false,
      error: DataError.Unauthenticated,
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <SessionResourcesProvider>
        <BatchesConsumer />
      </SessionResourcesProvider>,
    );

    await waitFor(() => expect(fetchAllUserBatches).toHaveBeenCalled());
    expect(screen.getByText("batches:0:pending")).toBeInTheDocument();
  });

  // Server actions run serially, so a count sent first would hold up the user's ingredients.
  it.each([
    { outcome: "returned", result: { ok: true as const, value: [] }, checks: 1 },
    {
      outcome: "refused",
      result: { ok: false as const, error: DataError.Unauthenticated },
      checks: 0,
    },
  ])(
    "checks notifications only once the ingredients have loaded: $outcome",
    async ({ result, checks }) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      let resolveFetch: (value: typeof result) => void = () => {};
      vi.mocked(fetchAllUserIngredientSpecs).mockReturnValue(
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
      );
      const ui = () => (
        <SessionResourcesProvider>
          <NotificationBell />
        </SessionResourcesProvider>
      );
      const { rerender } = render(ui());
      mockSignedIn();
      rerender(ui());

      await waitFor(() => expect(fetchAllUserBatches).toHaveBeenCalled());
      expect(fetchAllUserIngredientSpecs).toHaveBeenCalledOnce();
      expect(fetchUnreadNotificationCount).not.toHaveBeenCalled();

      await act(async () => {
        resolveFetch(result);
        await Promise.resolve();
      });
      expect(fetchUnreadNotificationCount).toHaveBeenCalledTimes(checks);
    },
  );

  it("refreshUserRecipes re-fetches into the shared saved-recipes cache", async () => {
    mockSignedIn();
    renderProvider();

    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("recipes:0"));

    vi.mocked(fetchAllUserSavedRecipes).mockResolvedValue({ ok: true, value: [savedRecipe] });
    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("recipes:1"));
  });
});
