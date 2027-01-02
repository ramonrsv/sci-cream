"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useSession } from "next-auth/react";
import { OnConflict } from "@workspace/sci-cream";

import { fetchAllUserIngredientSpecs, type IngredientTransfer } from "@/lib/data/ingredients";
import { fetchAllUserSavedRecipes, type SavedRecipeJson } from "@/lib/data/recipes";
import { fetchAllUserBatches, type SavedBatchJson } from "@/lib/data/batches";
import { makeWasmResources, makeWasmResourcesFromEmbeddedData } from "@/lib/resources/wasm";
import { SessionResourcesContext, type SessionResources } from "@/lib/resources/session";
import type { Result } from "@/lib/result";

/**
 * Apply a cache fetch, or keep what is already loaded when it is refused.
 *
 * These reads refuse only with `Unauthenticated`, so past the `email` gate a refusal means the
 * session lapsed mid-flight. Blanking a cache would read as "you have none" — and would strip the
 * user's specs from the bridge — so the stale copy stands until NextAuth re-gates the UI.
 */
async function applyFetch<T>(
  name: string,
  fetch: () => Promise<Result<T[]>>,
  apply: (rows: T[]) => void,
): Promise<void> {
  const result = await fetch();
  if (!result.ok) {
    console.error(`${name} refresh refused:`, result.error);
    return;
  }
  apply(result.value);
}

/**
 * Provides the session-scoped {@link SessionResources}: the single WASM bridge (seeded from
 * embedded data, then reseeded with the user's specs) and the user's recipe/ingredient caches.
 *
 * Both caches are fetched once when the session email becomes available and refreshed explicitly
 * via {@link SessionResources.refreshUserRecipes} / {@link SessionResources.refreshUserIngredients}
 * after mutations. The bridge object identity is stable across reseeds — only the `WasmResources`
 * wrapper changes — so it is never `.free()`d here.
 */
export function SessionResourcesProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const email = session?.user?.email;

  const wasmResourcesState = useState(makeWasmResourcesFromEmbeddedData);
  const [resources, setResources] = wasmResourcesState;

  // The bridge identity never changes (reseeds mutate it in place), so capturing it once is safe
  // and keeps it out of the refresh callback's deps, avoiding a re-fetch loop on each reseed.
  const bridgeRef = useRef(resources.wasmBridge);

  const [userIngredientSpecs, setUserIngredientSpecs] = useState<IngredientTransfer[]>([]);
  const [userIngredientSpecsLoaded, setUserIngredientSpecsLoaded] = useState(false);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipeJson[]>([]);
  const [savedRecipesLoaded, setSavedRecipesLoaded] = useState(false);
  const [savedBatches, setSavedBatches] = useState<SavedBatchJson[]>([]);
  const [savedBatchesLoaded, setSavedBatchesLoaded] = useState(false);

  /** Cache the user's specs, then rebuild the bridge: embedded baseline, their specs over it. */
  const applyUserIngredients = useCallback(
    (rows: IngredientTransfer[]) => {
      setUserIngredientSpecs(rows);
      setUserIngredientSpecsLoaded(true);

      const bridge = bridgeRef.current;
      bridge.clear();
      bridge.seed_from_embedded_data(OnConflict.Reject);
      bridge.seed_from_specs(
        rows.map((row) => row.spec),
        OnConflict.Overwrite,
      );

      // Re-wrap the bridge: the new object is how consumers see the reseed.
      setResources((prev) => makeWasmResources(prev.wasmBridge));
    },
    [setResources],
  );

  const refreshUserIngredients = useCallback(async () => {
    if (!email) return;
    await applyFetch("ingredients", fetchAllUserIngredientSpecs, applyUserIngredients);
  }, [email, applyUserIngredients]);

  const refreshUserRecipes = useCallback(async () => {
    if (!email) return;
    await applyFetch("recipes", fetchAllUserSavedRecipes, (rows) => {
      setSavedRecipes(rows);
      setSavedRecipesLoaded(true);
    });
  }, [email]);

  const refreshUserBatches = useCallback(async () => {
    if (!email) return;
    await applyFetch("batches", fetchAllUserBatches, (rows) => {
      setSavedBatches(rows);
      setSavedBatchesLoaded(true);
    });
  }, [email]);

  // Fetch once per session, keyed on email so a flickering `useSession` can't re-fire the effect.
  // Ingredients go first: the bridge depends on them, and server actions run serially.
  const loadedForEmailRef = useRef<string | undefined>(undefined);

  // The refresh callbacks set state only after awaiting their fetch, not synchronously here.
  useEffect(() => {
    if (!email || loadedForEmailRef.current === email) return;
    loadedForEmailRef.current = email;
    void refreshUserIngredients();
    void refreshUserRecipes();
    void refreshUserBatches();
  }, [email, refreshUserIngredients, refreshUserRecipes, refreshUserBatches]);

  const value: SessionResources = {
    wasmResourcesState,
    savedRecipes,
    savedRecipesLoaded,
    savedBatches,
    savedBatchesLoaded,
    userIngredientSpecs,
    userIngredientSpecsLoaded,
    refreshUserRecipes,
    refreshUserBatches,
    refreshUserIngredients,
  };

  return <SessionResourcesContext value={value}>{children}</SessionResourcesContext>;
}
