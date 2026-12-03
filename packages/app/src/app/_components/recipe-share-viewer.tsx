"use client";

import { useEffect, useMemo, useState } from "react";

import { allRecipeEntries, recipeEntryId } from "@workspace/sci-cream";

import { LoadAction } from "@/app/_components/detail-panel";
import { RecipeComments, RecipeDetailBody } from "@/app/_elements/recipe-detail-body";
import { VersionBadge } from "@/app/_elements/version-badge";
import {
  builtInRecipeUrl,
  parseBuiltInRecipeLink,
  type BuiltInLink,
  type BuiltInRecipeRef,
} from "@/lib/built-in-link";
import { useOpenCalculator } from "@/lib/hooks/use-open-calculator";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import {
  getRecipeStoresFromStorage,
  makeRecipeId,
  setRecipeStoresToStorage,
} from "@/lib/recipe/recipe";
import {
  SHARE_ERROR_MESSAGES,
  ShareError,
  ShareErrorKind,
  makeShareUrl,
  makeSharePayload,
  makeSharedRecipe,
  decodeSharePayload,
  type SharePayload,
} from "@/lib/recipe/share";
import { useFreeOnReplace } from "@/lib/resources/wasm";
import { MAX_RECIPES } from "@/lib/styles/sizes";

/** Where the shown recipe comes from: a payload in the URL's fragment, or a built-in it names. */
type RecipeSource =
  | { kind: "payload"; encoded: string }
  | { kind: "built-in"; recipe: BuiltInRecipeRef };

/** Progress loading the shown recipe; `ready` carries it as a payload, and where it came from */
type ViewerState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; payload: SharePayload; source: RecipeSource };

/** The state for the payload in a URL fragment, or for why it can't be read. */
async function decodeFragment(encoded: string): Promise<ViewerState> {
  try {
    const payload = await decodeSharePayload(encoded);
    return { status: "ready", payload, source: { kind: "payload", encoded } };
  } catch (err) {
    console.error("share: decoding failed:", err);
    const message =
      err instanceof ShareError ? err.message : SHARE_ERROR_MESSAGES[ShareErrorKind.Invalid];
    return { status: "error", message };
  }
}

/** The state for the built-in recipe a link names, as the payload sharing it would carry. */
function builtInState(link: BuiltInLink): ViewerState {
  const entry = allRecipeEntries.find((e) => recipeEntryId(e) === link.id);
  if (entry === undefined) return { status: "error", message: link.notFoundText };

  const comments = entry.comments as string | undefined;
  return {
    status: "ready",
    payload: makeSharePayload(entry.name, entry.recipe, entry.evaporation, comments),
    source: { kind: "built-in", recipe: { name: entry.name, author: entry.author } },
  };
}

/** Error state of the share viewer: a friendly message shown in place of any recipe content. */
function ShareErrorNotice({ message }: { message: string }) {
  return (
    <div className="page-gutters mx-auto mt-4 max-w-2xl">
      <p className="msg-error p-3" data-testid="share-error">
        {message}
      </p>
    </div>
  );
}

/**
 * Read-only viewer for a `/share#<payload>` link: recipe name and rows, mix properties, and the
 * FPD graph, computed on an isolated per-payload WASM bridge (never the shared session bridge).
 *
 * `embed` renders the compact iframe variant: "Open in calculator" (meaningless without the
 * recipient's localStorage origin) is replaced by a "View full recipe" link opening in a new tab.
 * The embed also shows a built-in recipe its URL's params name, whose full page is `/recipes`.
 */
export function ShareViewer({ embed = false }: { embed?: boolean }) {
  const openCalculator = useOpenCalculator();
  const [state, setState] = useState<ViewerState>({ status: "loading" });

  // Load the recipe on mount and on each fragment change, as fragment edits don't remount.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const link = embed
        ? parseBuiltInRecipeLink(new URLSearchParams(window.location.search))
        : undefined;
      const next =
        link === undefined
          ? await decodeFragment(window.location.hash.slice(1))
          : builtInState(link);
      if (!cancelled) setState(next);
    };

    void load();
    const onHashChange = () => void load();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [embed]);

  const shared = useMemo(
    () => (state.status === "ready" ? makeSharedRecipe(state.payload) : undefined),
    [state],
  );

  const resolved = shared?.status === "ready" ? shared : undefined;

  // Free the previous payload's WASM objects once a new one replaces them (hashchange)
  useFreeOnReplace(resolved?.bridge);
  useFreeOnReplace(resolved?.recipe.mixProperties);

  /** Write the shared recipe anonymously into the chosen slot and open the calculator on it */
  const openInCalculator = (payload: SharePayload, slot: number) => {
    const stores = getRecipeStoresFromStorage();
    stores[slot] = {
      name: payload.n,
      serializedRows: payload.r.map(([name, quantity]) => `${name}\t${quantity}`).join("\n"),
      ...(payload.e ? { evaporation: payload.e } : {}),
    };
    setRecipeStoresToStorage(stores);
    openCalculator(slot);
  };

  if (state.status === "loading") {
    return <p className="text-secondary p-4 text-sm">Loading shared recipe…</p>;
  }

  if (state.status === "error") return <ShareErrorNotice message={state.message} />;
  if (shared?.status === "error") return <ShareErrorNotice message={shared.message} />;

  const { payload, source } = state;
  const { recipe, bridge, allResolved } = resolved!;
  const isBuiltIn = source.kind === "built-in";
  const fullRecipeUrl = isBuiltIn
    ? builtInRecipeUrl(source.recipe, "")
    : makeShareUrl(source.encoded, "");

  return (
    <div
      className={`flex flex-col gap-3 ${embed ? "p-2" : "page-gutters mx-auto mt-4 max-w-3xl gap-4"}`}
      data-testid="share-viewer"
    >
      {/* Header: name + source badge on the left; open-in-calculator / full-view on the right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-primary text-base font-semibold">{payload.n || "Shared recipe"}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {isBuiltIn && source.recipe.author && (
              <span className="text-secondary text-sm">{source.recipe.author}</span>
            )}
            <span className="meta-tag">{isBuiltIn ? "built-in" : "shared recipe"}</span>
            {payload.vn !== undefined && <VersionBadge version={payload.vn} />}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {embed ? (
            <a
              href={fullRecipeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="action-button px-2 py-0.5 text-sm"
            >
              View full recipe
            </a>
          ) : (
            <LoadAction
              onLoad={(slot) => openInCalculator(payload, slot)}
              slots={Array.from({ length: MAX_RECIPES }, (_, idx) => idx)}
              slotLabel={makeRecipeId}
              label="Open in calculator"
              persistKey={STORAGE_KEYS.recipeShareLoadAction}
            />
          )}
        </div>
      </div>

      {/* Unresolved rows are flagged in the table and excluded from the calculated mix */}
      {!allResolved && (
        <p className="msg-warning p-3" data-testid="share-unresolved-warning">
          Some ingredients in this recipe are not included in the link (highlighted below); mix
          properties exclude them. You can still open the recipe and substitute your own.
        </p>
      )}

      {/* Body: ingredient table + mix properties + comments, shared with recipe-search */}
      <RecipeDetailBody
        recipe={recipe}
        isValidIngredient={(name) => bridge.has_ingredient(name)}
        persistKey={embed ? undefined : STORAGE_KEYS.recipeSharePropertiesView}
        comments={payload.c && <RecipeComments text={payload.c} />}
      />
    </div>
  );
}
