"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  recipeEntryIntro,
  specEntryName,
  type Profile,
  type RecipeEntryJson,
  type SpecEntryJson,
} from "@workspace/sci-cream";

import { LoadAction } from "@/app/_components/detail-panel";
import { FileIntro } from "@/app/_elements/file-intro";
import { RecipeComments, RecipeDetailBody } from "@/app/_elements/recipe-detail-body";
import { bridgeIngredientCategory } from "@/app/_elements/category-dot";
import { VersionBadge } from "@/app/_elements/version-badge";
import { builtInAuthorPath, builtInRecipePath } from "@/lib/entry-paths";
import { useOpenCalculator } from "@/lib/hooks/use-open-calculator";
import { NAV_ITEMS } from "@/lib/nav";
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
import { setCalculatorProfileToStorage } from "@/lib/sci-cream/profile";
import { MAX_RECIPES } from "@/lib/styles/sizes";

/** Where the shown recipe comes from: a payload in the URL's fragment, or a built-in entry. */
type RecipeSource =
  | { kind: "payload"; encoded: string }
  | { kind: "built-in"; entry: RecipeEntryJson };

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

/** The state for a built-in recipe, as the payload sharing it would carry. */
function builtInState(entry: RecipeEntryJson): ViewerState {
  const comments = entry.comments as string | undefined;
  return {
    status: "ready",
    payload: makeSharePayload(entry.name, entry.recipe, entry.evaporation, comments),
    source: { kind: "built-in", entry },
  };
}

/** Error state of the share viewer: a friendly message shown in place of any recipe content. */
function ShareErrorNotice({ message }: { message: string }) {
  return (
    <div className="page-gutters page-margins mx-auto max-w-2xl">
      <p className="msg-error p-3" data-testid="share-error">
        {message}
      </p>
    </div>
  );
}

/**
 * Read-only viewer for a `/share#<payload>` link, or for the built-in recipe `builtIn` its page
 * gives: recipe name and rows, and mix properties, computed on an isolated per-recipe WASM bridge
 * (never the shared session bridge). A built-in shows its data file's intro, collapsed.
 *
 * `embed` renders the compact iframe variant: "Open in calculator" (meaningless without the
 * recipient's localStorage origin) is replaced by a "View full recipe" link opening in a new tab.
 */
export function ShareViewer({
  embed = false,
  builtIn,
}: {
  embed?: boolean;
  builtIn?: RecipeEntryJson;
}) {
  const openCalculator = useOpenCalculator();
  const [loaded, setLoaded] = useState<ViewerState>({ status: "loading" });

  // Ready from the first render, so the server's HTML holds the recipe
  const state = useMemo(
    () => (builtIn === undefined ? loaded : builtInState(builtIn)),
    [builtIn, loaded],
  );

  // Load the recipe on mount and on each fragment change, as fragment edits don't remount.
  useEffect(() => {
    if (builtIn !== undefined) return;
    let cancelled = false;

    const load = async () => {
      const next = await decodeFragment(window.location.hash.slice(1));
      if (!cancelled) setLoaded(next);
    };

    void load();
    const onHashChange = () => void load();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [builtIn]);

  const shared = useMemo(
    () => (state.status === "ready" ? makeSharedRecipe(state.payload) : undefined),
    [state],
  );

  const resolved = shared?.status === "ready" ? shared : undefined;

  // Free the previous payload's WASM objects once a new one replaces them (hashchange)
  useFreeOnReplace(resolved?.bridge);
  useFreeOnReplace(resolved?.recipe.mixProperties);

  /**
   * Write the shared recipe anonymously into the chosen slot and open the calculator on it; a
   * built-in's `profile`, loaded into the main slot, has the calculator grade it as its style.
   */
  const openInCalculator = (payload: SharePayload, slot: number, profile?: Profile) => {
    const stores = getRecipeStoresFromStorage();
    stores[slot] = {
      name: payload.n,
      serializedRows: payload.r.map(([name, quantity]) => `${name}\t${quantity}`).join("\n"),
      ...(payload.e ? { evaporation: payload.e } : {}),
    };
    setRecipeStoresToStorage(stores);
    if (slot === 0 && profile !== undefined) setCalculatorProfileToStorage(profile);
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
    ? builtInRecipePath(source.entry)
    : makeShareUrl(source.encoded, "");
  const intro = isBuiltIn ? recipeEntryIntro(source.entry) : undefined;
  const hasNotes = !!intro || !!payload.c;

  // The link's own specs replace the built-ins of the same name in its bridge (`makeSharedRecipe`)
  const userDefinedNames = new Set(
    (payload.s ?? []).map((spec) => specEntryName(spec as SpecEntryJson)),
  );

  return (
    <div
      className={`flex flex-col gap-3 ${embed ? "p-2" : "page-gutters page-margins mx-auto max-w-3xl gap-4"}`}
      data-testid="share-viewer"
    >
      {isBuiltIn && !embed && (
        <Link href={NAV_ITEMS.recipes.href} className="quiet-link w-fit">
          All recipes
        </Link>
      )}

      {/* Header: name + source badge on the left; open-in-calculator / full-view on the right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-primary text-base font-semibold">{payload.n || "Shared recipe"}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {isBuiltIn &&
              (embed ? (
                <span className="text-secondary text-sm">{source.entry.author}</span>
              ) : (
                <Link href={builtInAuthorPath(source.entry)} className="quiet-link">
                  {source.entry.author}
                </Link>
              ))}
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
              onLoad={(slot) =>
                openInCalculator(payload, slot, isBuiltIn ? source.entry.profile : undefined)
              }
              slots={Array.from({ length: MAX_RECIPES }, (_, idx) => idx)}
              slotLabel={makeRecipeId}
              label="Open in calculator as"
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

      {/* Body: ingredient table + mix properties + intro and comments, shared with recipe-search.
          In an embed, a link to the app opens in a new tab, as the frame can't navigate away. */}
      <RecipeDetailBody
        recipe={recipe}
        profile={isBuiltIn ? source.entry.profile : undefined}
        isValidIngredient={(name) => bridge.has_ingredient(name)}
        ingredientCategory={(name) => bridgeIngredientCategory(bridge, name)}
        userDefinedNames={userDefinedNames}
        persistKey={embed ? undefined : STORAGE_KEYS.recipeSharePropertiesView}
        linksInNewTab={embed}
        comments={
          hasNotes && (
            <>
              {intro && <FileIntro intro={intro} linksInNewTab={embed} />}
              {payload.c && <RecipeComments text={payload.c} linksInNewTab={embed} />}
            </>
          )
        }
        // An embed is always as narrow as a phone, but shows both columns where its frame fits them
        phoneTabs={!embed}
      />
    </div>
  );
}
