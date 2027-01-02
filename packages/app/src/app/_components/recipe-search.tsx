"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import {
  allRecipeEntries,
  type DataFileIntro,
  type RecipeEntryJson,
  recipeEntryId,
  recipeEntryIntro,
  Bridge as WasmBridge,
  MixProperties,
  type LightRecipe,
  type Profile,
} from "@workspace/sci-cream";

import { builtInAuthorPath, builtInRecipePath } from "@/lib/entry-paths";
import { makeRecipeId, type Recipe } from "@/lib/recipe/recipe";
import { displayVersionName, formatVersionOption, validateVersionName } from "@/lib/recipe/version";
import { useResetOnChange } from "@/lib/hooks/use-reset-on-change";
import { FavouriteToggle } from "@/app/_elements/favourite-toggle";
import { FavouritesFilter, useFavouritesFilterState } from "@/app/_elements/favourites-filter";
import { RatingIcon, RatingToggle } from "@/app/_elements/rating-toggle";
import { RATING_LABELS, bestRating } from "@/lib/rating";
import {
  RatingFilter,
  RatingFilterSelect,
  ratingMatchesFilter,
  useRatingFilterState,
} from "@/app/_elements/selects/rating-filter-select";
import { Select, type SelectOption } from "@/app/_elements/selects/select";
import { FileIntro } from "@/app/_elements/file-intro";
import { RecipeComments, RecipeDetailBody } from "@/app/_elements/recipe-detail-body";
import { bridgeIngredientCategory } from "@/app/_elements/category-dot";
import { ShareRecipeAction } from "@/app/_elements/recipe-share-dialog";
import {
  DETAIL_PANEL_ACTION_ICON_SIZE,
  LIST_ITEM_MARKER_ICON_SIZE,
  RECIPE_COMMENTS_BOX_H,
} from "@/lib/styles/sizes";
import { leafKey, STORAGE_KEYS } from "@/lib/storage-keys";
import { useFreeOnReplace, useSeededWasmResources } from "@/lib/resources/wasm";
import { useSessionResources } from "@/lib/resources/session";
import { STATE_VAL } from "@/lib/util";
import {
  EntitySearch,
  EntitySource,
  filterTaggedEntries,
  Tagged,
  getTaggedEntryKey,
} from "@/app/_components/entity-search";
import {
  DeleteAction,
  DetailPanelHeader,
  EditableComments,
  EditVersionDetailsAction,
  LoadAction,
  OpenPageAction,
} from "@/app/_components/detail-panel";
import type {
  RecipeVersionMeta,
  SavedRecipeJson,
  SavedRecipeVersionJson,
} from "@/lib/data/recipes";

/** Sources of recipes; re-export of {@link EntitySource} for backwards compatibility */
export const RecipeSource = EntitySource;
export type RecipeSource = EntitySource;

/**
 * Wire-shape for a recipe surfaced by the search: a single identity (with optional `author`) and
 * one or more versions in ascending order. Embedded entries are adapted to single-version groups;
 * saved entries flow through with their server-supplied `id`/`versions`.
 */
export type GroupedRecipe = {
  /** Stable identifier within the search; for embedded, its {@link recipeEntryId} */
  id: string;
  /** Server-side recipe id (only present for saved recipes) */
  recipeId?: number;
  name: string;
  author?: string;
  /** Starred by its owner; only ever set for saved recipes, since built-ins are not owned */
  favourite?: boolean;
  /** The intro of the data file a built-in recipe comes from, if that file has one */
  intro?: DataFileIntro;
  /** A built-in recipe's profile, as its source gives it; saved recipes have none yet */
  profile?: Profile;
  versions: SavedRecipeVersionJson[];
};

/** A grouped recipe tagged with its source */
export type TaggedGroupedRecipe = Tagged<GroupedRecipe>;

/** Case-insensitive match against name, author, or any ingredient name in any version */
export function recipeMatchesQuery(entry: GroupedRecipe, q: string): boolean {
  if (entry.name.toLowerCase().includes(q)) return true;
  if (entry.author?.toLowerCase().includes(q)) return true;
  return entry.versions.some((v) => v.recipe.some(([name]) => name.toLowerCase().includes(q)));
}

/** Adapt a flat `RecipeEntryJson` to a single-version {@link GroupedRecipe} */
export function adaptEmbeddedToGrouped(entry: RecipeEntryJson): GroupedRecipe {
  const comments = entry.comments as string | undefined;
  const intro = recipeEntryIntro(entry);
  return {
    id: recipeEntryId(entry),
    name: entry.name,
    ...(entry.author !== undefined && { author: entry.author }),
    ...(intro !== undefined && { intro }),
    ...(entry.profile !== undefined && { profile: entry.profile }),
    versions: [
      {
        version: 1,
        recipe: entry.recipe,
        ...(comments != null && { comments }),
        ...(entry.evaporation ? { evaporation: entry.evaporation } : {}),
        createdAt: "",
      },
    ],
  };
}

/** Adapt a server `SavedRecipeJson` to a {@link GroupedRecipe}; preserves the server-side id */
export function adaptSavedToGrouped(entry: SavedRecipeJson): GroupedRecipe {
  return {
    id: `saved-${entry.id}`,
    recipeId: entry.id,
    name: entry.name,
    ...(entry.favourite && { favourite: true }),
    versions: entry.versions,
  };
}

/**
 * True when a recipe passes the filters: starred if `favouritesOnly`, and holding a version that
 * satisfies `ratingFilter`. Any version counts, since the list shows one item per recipe.
 */
export function recipeMatchesFilters(
  entry: GroupedRecipe,
  { favouritesOnly, ratingFilter }: { favouritesOnly: boolean; ratingFilter: RatingFilter },
): boolean {
  if (favouritesOnly && !entry.favourite) return false;
  if (ratingFilter === RatingFilter.Any) return true;
  return entry.versions.some((v) => ratingMatchesFilter(v.rating, ratingFilter));
}

/** Props for {@link RecipeSearch} */
export interface RecipeSearchProps {
  /**
   * Called when the user clicks "Load" on a recipe version. `slotIndex` is the target slot, and
   * `version` identifies the chosen version (its `version` field). For embedded entries `recipeId`
   * is undefined; for saved entries it's the server-side recipe id.
   */
  onLoadRecipe?: (entry: GroupedRecipe, version: SavedRecipeVersionJson, slotIndex: number) => void;
  /** User-saved recipes from an external source such as a database */
  savedRecipes?: SavedRecipeJson[];
  /** Whether `savedRecipes` are yet to load, so that an empty list says so */
  savedRecipesPending?: boolean;
  /** Enabled slot indices for loading recipes; default 0 if not provided or empty */
  slots?: number[];
  /**
   * Called when the user confirms deletion of an entire saved recipe (all versions). Parent is
   * responsible for persisting the delete and refreshing `savedRecipes`. Saved-only.
   */
  onDeleteSavedRecipe?: (entry: GroupedRecipe) => void | Promise<void>;
  /**
   * Called when the user confirms deletion of a single version of a saved recipe. Parent persists
   * the delete and refreshes `savedRecipes`. Saved-only; not shown when only one version remains.
   */
  onDeleteSavedRecipeVersion?: (
    entry: GroupedRecipe,
    version: SavedRecipeVersionJson,
  ) => void | Promise<void>;
  /**
   * Called when the user saves part of a version's editable details. A field is `null` to clear,
   * a value to set, or omitted to leave unchanged. Parent persists and refreshes `savedRecipes`.
   */
  onUpdateSavedRecipeVersion?: (
    entry: GroupedRecipe,
    version: SavedRecipeVersionJson,
    meta: RecipeVersionMeta,
  ) => void | Promise<void>;
  /** Called when a recipe's star is toggled; parent persists and refreshes `savedRecipes`. */
  onToggleSavedRecipeFavourite?: (entry: GroupedRecipe, favourite: boolean) => void | Promise<void>;
}

/** Props for {@link RecipeDetailPanel} */
interface RecipeDetailPanelProps extends Pick<
  RecipeSearchProps,
  | "slots"
  | "onLoadRecipe"
  | "onDeleteSavedRecipe"
  | "onDeleteSavedRecipeVersion"
  | "onUpdateSavedRecipeVersion"
  | "onToggleSavedRecipeFavourite"
> {
  entry: TaggedGroupedRecipe;
}

/**
 * Creates a `Recipe` object from a flat `[name, qty][]` recipe and `WasmBridge`, without WASM
 * `Ingredient`s. Used by the detail panel to render the currently selected version.
 */
function makeRecipeFromRows(
  name: string,
  rows: LightRecipe | null,
  bridge: WasmBridge,
  evaporation?: number,
): Recipe {
  const recipe: Recipe = {
    index: 0,
    id: "Value",
    name,
    ingredientRows: rows?.map(([n, quantity], idx) => ({ index: idx, name: n, quantity })) ?? [],
    mixTotal: rows?.reduce((sum, [, quantity]) => sum + quantity, 0) ?? 0,
    evaporation,
    mixProperties: new MixProperties(),
  };

  if (rows) {
    try {
      const computed = bridge.calculate_recipe_mix_properties(
        rows.filter(([n]) => bridge.has_ingredient(n)),
        evaporation,
      );
      recipe.mixProperties.free();
      recipe.mixProperties = computed;
    } catch (err) {
      recipe.mixError = String(err);
    }
  }

  return recipe;
}

/**
 * Stateful detail panel for a grouped recipe. On entry change the selection resets to the latest
 * version via {@link useResetOnChange} rather than by remounting, so the persisted selects and rows
 * in {@link PropertiesView} keep their restored values instead of flashing defaults. The selected
 * version is retained across navigation, until a new version or another entry resets it.
 *
 * On a phone, the open tab stays from one recipe to the next, so they can be compared.
 */
function RecipeDetailPanel({
  entry,
  slots,
  onLoadRecipe,
  onDeleteSavedRecipe,
  onDeleteSavedRecipeVersion,
  onUpdateSavedRecipeVersion,
  onToggleSavedRecipeFavourite,
}: RecipeDetailPanelProps) {
  const wasmResources = useSeededWasmResources()[STATE_VAL];

  // The user's specs replace the built-ins of the same name in the session's bridge
  const { userIngredientSpecs } = useSessionResources();
  const userDefinedNames = useMemo(
    () => new Set(userIngredientSpecs.map(({ name }) => name)),
    [userIngredientSpecs],
  );

  const isSaved = entry._source === EntitySource.Saved;
  const builtIn = isSaved ? undefined : { name: entry.name, author: entry.author };
  const hasMultipleVersions = entry.versions.length > 1;
  const latestIdx = entry.versions.length - 1;

  const [selectedVersionIdx, setSelectedVersionIdx] = useResetOnChange(
    getTaggedEntryKey(entry, (e) => `${e.id}-${latestIdx}`),
    latestIdx,
    leafKey(STORAGE_KEYS.recipeSearch, "version"),
  );
  const selectedVersion = entry.versions[selectedVersionIdx] ?? entry.versions[latestIdx];
  const [unsavedComments, setUnsavedComments] = useState(false);

  // Newest first: keep each option's index into `entry.versions`, only reverse display order.
  const versionOptions: SelectOption<number>[] = entry.versions
    .map((v, idx) => ({
      value: idx,
      label: formatVersionOption(displayVersionName(v), {
        isLatest: idx === latestIdx,
        ...(v.label === undefined ? {} : { label: v.label }),
        ...(v.rating === undefined ? {} : { rating: v.rating }),
      }),
    }))
    .reverse();

  // Keyed on `wasmResources` to rerun on reseeds; see `WasmResources`.
  const recipe = useMemo<Recipe>(
    () =>
      makeRecipeFromRows(
        entry.name,
        selectedVersion?.recipe ?? null,
        wasmResources.wasmBridge,
        selectedVersion?.evaporation,
      ),
    [entry, selectedVersion, wasmResources],
  );

  // Free the prior `MixProperties` once a new recipe replaces it, never the live one (see
  // `useFreeOnReplace` for why freeing in an effect cleanup is unsafe under Strict Mode).
  useFreeOnReplace(recipe.mixProperties);

  const deleteRecipeEnabled = isSaved && !!onDeleteSavedRecipe;
  const favouriteToggleEnabled = isSaved && !!onToggleSavedRecipeFavourite;
  const modVerEnabled = isSaved && !!selectedVersion;
  const deleteVersionEnabled = modVerEnabled && hasMultipleVersions && !!onDeleteSavedRecipeVersion;
  const editVersionEnabled = modVerEnabled && !!onUpdateSavedRecipeVersion;
  const hasNotes = !!entry.intro || !!selectedVersion?.comments;

  /** Validate a typed version name: empty clears it; else grammar, then per-recipe uniqueness. */
  const validateVersionNameField = (value: string): string | undefined => {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    return (
      validateVersionName(trimmed) ??
      (entry.versions.some((v) => v !== selectedVersion && v.versionName === trimmed)
        ? "That version already exists"
        : undefined)
    );
  };

  return (
    <>
      <DetailPanelHeader
        title={entry.name}
        source={entry._source}
        meta={
          <>
            {builtIn && (
              <Link href={builtInAuthorPath(builtIn)} className="quiet-link">
                {builtIn.author}
              </Link>
            )}
            {hasMultipleVersions && (
              <span className="meta-tag">{entry.versions.length} versions</span>
            )}
          </>
        }
      >
        {favouriteToggleEnabled && (
          <FavouriteToggle
            favourite={!!entry.favourite}
            onChange={(next) => onToggleSavedRecipeFavourite(entry, next)}
            label="recipe"
          />
        )}
        {builtIn && <OpenPageAction href={builtInRecipePath(builtIn)} label="Open recipe page" />}
        {selectedVersion && (
          <ShareRecipeAction
            name={entry.name}
            builtIn={builtIn}
            rows={selectedVersion.recipe}
            evaporation={selectedVersion.evaporation}
            comments={selectedVersion.comments}
            versionName={
              hasMultipleVersions || selectedVersion.versionName
                ? displayVersionName(selectedVersion)
                : undefined
            }
          />
        )}
        {onLoadRecipe && selectedVersion && (
          <LoadAction
            onLoad={(slot) => onLoadRecipe(entry, selectedVersion, slot)}
            slots={slots}
            slotLabel={makeRecipeId}
          />
        )}
        {deleteRecipeEnabled && (
          <DeleteAction
            onDelete={() => onDeleteSavedRecipe(entry)}
            confirmText={`Delete saved recipe "${entry.name}" and all ${entry.versions.length} of its versions?`}
            label="Delete saved recipe"
          />
        )}
      </DetailPanelHeader>

      {/* Version select (2+ versions), edit action (any saved version), delete (2+ versions) */}
      <RecipeDetailBody
        recipe={recipe}
        profile={entry.profile}
        isValidIngredient={(name) => wasmResources.wasmBridge.has_ingredient(name)}
        ingredientCategory={(name) => bridgeIngredientCategory(wasmResources.wasmBridge, name)}
        userDefinedNames={userDefinedNames}
        persistKey={STORAGE_KEYS.recipeSearchPropertiesView}
        toolbarStart={
          hasMultipleVersions || editVersionEnabled ? (
            <div className="flex w-full min-w-0 items-center gap-1">
              {hasMultipleVersions && (
                <Select
                  value={selectedVersionIdx}
                  onChange={setSelectedVersionIdx}
                  options={versionOptions}
                  ariaLabel="Recipe version"
                  title={`Recipe version (v${displayVersionName(selectedVersion)})`}
                  className="min-w-0 shrink truncate"
                />
              )}
              {/* Action buttons sit flush-right, fixed-size (`shrink-0`); only the select (which
                  can truncate) gives up space when the two don't both fit; no overflow occurs. */}
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {editVersionEnabled && (
                  <RatingToggle
                    rating={selectedVersion.rating}
                    onChange={(rating) =>
                      onUpdateSavedRecipeVersion(entry, selectedVersion, { rating })
                    }
                  />
                )}
                {editVersionEnabled && (
                  <EditVersionDetailsAction
                    // Remount on version change so a still-open popup can't save over the wrong one
                    key={`${entry.id}-v${selectedVersion.version}`}
                    initialName={selectedVersion.versionName ?? ""}
                    initialLabel={selectedVersion.label ?? ""}
                    namePlaceholder={String(selectedVersion.version)}
                    validateName={validateVersionNameField}
                    onSave={({ name, label }) =>
                      onUpdateSavedRecipeVersion(entry, selectedVersion, {
                        versionName: name.trim() === "" ? null : name.trim(),
                        label: label.trim() === "" ? null : label.trim(),
                      })
                    }
                  />
                )}
                {deleteVersionEnabled && (
                  <DeleteAction
                    onDelete={() => onDeleteSavedRecipeVersion(entry, selectedVersion)}
                    confirmText={`Delete version ${selectedVersion.version} of "${entry.name}"?`}
                    label="Delete this version"
                    iconSize={DETAIL_PANEL_ACTION_ICON_SIZE}
                  />
                )}
              </div>
            </div>
          ) : undefined
        }
        comments={
          editVersionEnabled ? (
            <EditableComments
              // Remount on version change so the field re-seeds from the newly selected version
              key={`${entry.id}-v${selectedVersion.version}`}
              initialValue={selectedVersion.comments ?? ""}
              ariaLabel="Recipe comments"
              boxClassName={RECIPE_COMMENTS_BOX_H}
              persistKey={STORAGE_KEYS.recipeSearchComments}
              onUnsavedChange={setUnsavedComments}
              onSave={(value) =>
                onUpdateSavedRecipeVersion(entry, selectedVersion, {
                  comments: value === "" ? null : value,
                })
              }
            />
          ) : (
            hasNotes && (
              <>
                {/* Keyed by entry, so one left open won't push the next entry's comments down */}
                {entry.intro && <FileIntro key={entry.id} intro={entry.intro} />}
                {selectedVersion?.comments && <RecipeComments text={selectedVersion.comments} />}
              </>
            )
          )
        }
        tabRetainKey={leafKey(STORAGE_KEYS.recipeSearch, "tab")}
        unsavedComments={editVersionEnabled && unsavedComments}
      />
    </>
  );
}

/** A grouped recipe's stable identifier, for {@link EntitySearch}. */
const getGroupedRecipeId = (entry: GroupedRecipe) => entry.id;

/**
 * Searchable list of recipes from both the embedded sci-cream dataset and an optional collection of
 * user-saved recipes. Each recipe appears as a single list item regardless of how many versions it
 * has; the detail panel exposes a version selector when more than one version exists. A saved
 * version's name, label, and comments are editable; embedded entries display `comments` read-only.
 */
export function RecipeSearch({
  onLoadRecipe,
  savedRecipes = [],
  savedRecipesPending,
  slots,
  onDeleteSavedRecipe,
  onDeleteSavedRecipeVersion,
  onUpdateSavedRecipeVersion,
  onToggleSavedRecipeFavourite,
}: RecipeSearchProps) {
  const embeddedGrouped = useMemo(() => allRecipeEntries.map(adaptEmbeddedToGrouped), []);
  const savedGrouped = useMemo(() => savedRecipes.map(adaptSavedToGrouped), [savedRecipes]);

  const favouritesFilterState = useFavouritesFilterState(STORAGE_KEYS.recipeSearch);
  const [favouritesOnly] = favouritesFilterState;
  const ratingFilterState = useRatingFilterState(STORAGE_KEYS.recipeSearch);
  const [ratingFilter] = ratingFilterState;

  const matchesFilters = useCallback(
    (entry: GroupedRecipe) => recipeMatchesFilters(entry, { favouritesOnly, ratingFilter }),
    [favouritesOnly, ratingFilter],
  );

  const toolbarExtra = (
    <div className="flex items-center gap-1">
      <FavouritesFilter favouritesFilterState={favouritesFilterState} />
      <RatingFilterSelect ratingFilterState={ratingFilterState} />
    </div>
  );

  return (
    <EntitySearch<GroupedRecipe>
      id={STORAGE_KEYS.recipeSearch}
      embeddedEntries={embeddedGrouped}
      savedEntries={savedGrouped}
      savedEntriesPending={savedRecipesPending}
      getId={getGroupedRecipeId}
      getDisplayName={(e) => e.name}
      matchesQuery={recipeMatchesQuery}
      matchesFilters={matchesFilters}
      toolbarExtra={toolbarExtra}
      searchPlaceholder="Search by name, author, or ingredient…"
      listLabel="Recipes"
      emptyDetailText="Select a recipe to see details"
      emptyResultsText="No recipes found."
      loadingResultsText="Loading saved recipes…"
      renderListItemSubtitle={(entry) => {
        const best = bestRating(entry.versions.map((v) => v.rating));
        const versionCount = entry.versions.length;
        const hasMarker = entry.favourite === true || best !== undefined || versionCount > 1;

        if (!hasMarker && !entry.author) return null;
        return (
          <span className="flex items-center gap-1">
            {entry.favourite && (
              <Star
                size={LIST_ITEM_MARKER_ICON_SIZE}
                fill="currentColor"
                className="text-secondary mx-p my-0.5 shrink-0"
                aria-label="Favourite"
                data-testid="favourite-marker"
              />
            )}
            {best !== undefined && (
              <span
                className="text-secondary mx-px my-0.5 flex shrink-0"
                aria-label={`Best rating: ${RATING_LABELS[best]}`}
                data-rating={best}
                data-testid="rating-marker"
              >
                <RatingIcon rating={best} size={LIST_ITEM_MARKER_ICON_SIZE} filled />
              </span>
            )}
            {versionCount > 1 && (
              <span className="meta-tag shrink-0" data-testid="version-count-marker">
                {versionCount} versions
              </span>
            )}
            {entry.author && (
              <span className="text-secondary block truncate text-xs">{entry.author}</span>
            )}
          </span>
        );
      }}
      renderDetailPanel={(entry) => (
        <RecipeDetailPanel
          entry={entry}
          slots={slots}
          onLoadRecipe={onLoadRecipe}
          onDeleteSavedRecipe={onDeleteSavedRecipe}
          onDeleteSavedRecipeVersion={onDeleteSavedRecipeVersion}
          onUpdateSavedRecipeVersion={onUpdateSavedRecipeVersion}
          onToggleSavedRecipeFavourite={onToggleSavedRecipeFavourite}
        />
      )}
    />
  );
}

/** Re-export helpers used by recipes/page.tsx and tests */
export { filterTaggedEntries };
