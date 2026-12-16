"use client";

import {
  ChangeEvent,
  Dispatch,
  Fragment,
  ReactNode,
  SetStateAction,
  useState,
  useEffect,
  useEffectEvent,
} from "react";
import {
  ClipboardCopy,
  ClipboardPaste,
  Droplets,
  GitBranchPlus,
  Lock,
  LockOpen,
  Save,
  Scaling,
  Trash,
} from "lucide-react";

import type { Category, LightRecipe } from "@workspace/sci-cream";

import {
  IngredientRow,
  Recipe,
  RecipeContextState,
  RecipeUpdates,
  SavedRecipeRef,
  clearRecipeIdentity,
  isRecipeDirty,
  isLockable,
  isRecipeEmpty,
  isRecipeRenamed,
  isRowFilled,
  lastFilledRowIndex,
  makeBalanceLocks,
  makeBalancedRecipeUpdates,
  makeLightRecipe,
  makeLightRecipeAllRows,
  makeResizedRecipeUpdates,
  makeUpdatedRecipe,
  makeUpdatedRecipeContext,
  makeUpdatedRow,
  makeUpdatedRecipeFromStore,
  stringifyRecipe,
  stringifyRecipeToStore,
  setRecipeStoresToStorage,
  getRecipeStoresFromStorage,
  withRecipeIdentity,
} from "@/lib/recipe/recipe";

import {
  createUserRecipe,
  createUserRecipeVersion,
  renameUserRecipe,
  updateUserRecipeVersion,
} from "@/lib/data/recipes";

import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { mapOk, ok, type DataError, type Result } from "@/lib/result";
import { RECIPE_ERROR_MESSAGES, RecipeError } from "@/lib/recipe/recipe";
import { useSessionResources } from "@/lib/resources/session";
import type { SavedRecipeVersionJson } from "@/lib/data/recipes";
import { displayVersionName, nextVersionName, validateVersionName } from "@/lib/recipe/version";
import { RecipeSlotToggle, useRecipeIdxState } from "@/app/_elements/selects/recipe-select";
import { EntryLink } from "@/app/_elements/entry-link";
import { CategoryDot, ingredientCategory } from "@/app/_elements/category-dot";
import { ShareRecipeAction } from "@/app/_elements/recipe-share-dialog";
import { VersionBadge } from "@/app/_elements/version-badge";
import { SaveStatusDot } from "@/app/_elements/save-status-dot";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { useVisibleRows } from "@/lib/hooks/use-visible-rows";
import {
  COMPONENT_ACTION_ICON_SIZE,
  RECIPE_TOTAL_ROWS,
  TABLE_BODY_ROW_H_PX,
  TABLE_COL_HEADER_H_PX,
} from "@/lib/styles/sizes";
import { standardInputStepByPercent, verify } from "@/lib/util";

/** Parse grams typed into an input, such as evaporation or the batch size (empty → undefined). */
function parseGramsInput(e: ChangeEvent<HTMLInputElement>): number | undefined {
  const v = e.target.value;
  return v === "" ? undefined : parseFloat(v);
}

/**
 * Bare read-only table of a recipe's ingredients, quantities (in grams), and per-row percentage
 * of the mix total. Empty ingredient rows are filtered out so the table is sized to its content,
 * suitable for embedding in recipe-search results or save dialogs.
 *
 * An ingredient's name links where `ingredientHref` says, if it does; `linksInNewTab` opens the
 * links in a new tab, for a page that must stay put, such as an embed. With `ingredientCategory`,
 * each name is marked with a {@link CategoryDot} of the category it gives.
 *
 * When water is evaporated, the header and Totals row gain a real Evap (g) column; ingredient rows
 * have no figure of their own, so they merge it into Ingredient via `colSpan`. The Total row also
 * shows the resulting yield inline; {@link Recipe.mixError} flags the evaporated amount red.
 *
 * Caller is responsible for sizing/scrolling.
 */
export function RecipeTable({
  recipe,
  isValidIngredient,
  ingredientHref,
  ingredientCategory: categoryOf,
  linksInNewTab = false,
}: {
  recipe: Recipe;
  isValidIngredient?: (name: string) => boolean;
  ingredientHref?: (name: string) => string | undefined;
  ingredientCategory?: (name: string) => Category | undefined;
  linksInNewTab?: boolean;
}) {
  const mixTotal = recipe.mixTotal;
  const evaporation = recipe.evaporation;
  const rows = recipe.ingredientRows.filter(isRowFilled);

  return (
    <table className="w-full border-separate border-spacing-0">
      <thead>
        <tr className="h-6.5 text-center">
          <th className="table-col-header">Ingredient</th>
          {/* Evaporation, if any, in a new column that only spans the header and Totals row */}
          {evaporation && <th className="table-col-header w-17">Evap (g)</th>}
          {/* w- (not min-w-) sizes Qty cols to filled content, avoiding a fill-time shift. */}
          <th className="table-col-header w-16.5">Qty (g)</th>
          <th className="table-col-header w-15 pr-1 pl-2 whitespace-nowrap">Qty (%)</th>
        </tr>
        <tr className="h-6.25">
          <td className="table-total px-1 text-center">
            Total
            {mixTotal && evaporation ? (
              <span
                className="text-secondary ml-1 text-xs font-normal whitespace-nowrap"
                title="Yield: final mix mass after evaporation"
              >
                → {(mixTotal - evaporation).toFixed(0)} g
              </span>
            ) : null}
          </td>
          {evaporation && (
            <td
              className={`table-total px-1 text-center whitespace-nowrap ${
                recipe.mixError ? "outline-2 -outline-offset-3 outline-red-400 outline-solid" : ""
              }`}
              title={
                mixTotal && evaporation
                  ? (recipe.mixError ?? "Grams of water evaporated during preparation")
                  : undefined
              }
            >
              {mixTotal && evaporation ? evaporation.toFixed(0) : null}
            </td>
          )}
          <td className="table-total comp-val px-3.75">{mixTotal ? mixTotal.toFixed(0) : ""}</td>
          <td className="table-total comp-val px-1">{mixTotal ? "100   " : ""}</td>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const invalid =
            isValidIngredient !== undefined && row.name !== "" && !isValidIngredient(row.name);
          const href = ingredientHref?.(row.name);
          return (
            <tr key={row.index} className="h-6.25">
              {/* If evap is present, snap the evap column that does not extend to these rows */}
              <td
                colSpan={recipe.evaporation ? 2 : 1}
                title={row.name}
                className={`table-inner-cell max-w-0 truncate px-2 ${invalid ? "-outline-offset-2 outline-red-400 outline-solid" : ""}`}
              >
                {categoryOf && (
                  <CategoryDot
                    category={categoryOf(row.name)}
                    className="mr-1.5 inline-block align-middle"
                  />
                )}
                {href === undefined ? (
                  row.name
                ) : (
                  <EntryLink href={href} newTab={linksInNewTab}>
                    {row.name}
                  </EntryLink>
                )}
              </td>
              <td className="table-inner-cell comp-val px-2 font-mono">{row.quantity ?? ""}</td>
              <td className="table-inner-cell comp-val px-1">
                {row.quantity && mixTotal
                  ? formatCompositionValue((row.quantity / mixTotal) * 100)
                  : ""}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Bare editable recipe table: a 3-column grid (Ingredient | Qty (g) | Qty (%)) with `<input>`
 * fields for the ingredient name and quantity, and a computed percentage cell. Renders every
 * `ingredientRow` in the recipe — including empty rows — so it preserves a fixed shape suitable
 * for direct entry.
 *
 * The caller owns the recipe state and supplies change handlers. The component renders a
 * `<datalist id="valid-ingredients">` for ingredient-name autocomplete.
 */
export function RecipeEditorTable({
  recipe,
  visibleRows,
  validIngredients,
  hasIngredient,
  onNameChange,
  onQuantityChange,
  onLockToggle,
  onLockAllToggle,
}: {
  recipe: Recipe;
  /** Leading ingredient rows to render, sized to the pane by `useVisibleRows` */
  visibleRows: number;
  validIngredients: string[];
  hasIngredient: (name: string) => boolean;
  onNameChange: (rowIdx: number, name: string) => void;
  onQuantityChange: (rowIdx: number, qtyStr: string) => void;
  /** Toggle a row's balancing lock (whether the balancer holds it fixed at its current amount) */
  onLockToggle: (rowIdx: number) => void;
  /** Lock or unlock every lockable row at once (the balancing "select all" for the totals row) */
  onLockAllToggle: () => void;
}) {
  const mixTotal = recipe.mixTotal;

  const lockableRows = recipe.ingredientRows.filter((row) => isLockable(row, hasIngredient));
  const allLocked = lockableRows.length > 0 && lockableRows.every((row) => row.locked);

  return (
    <>
      <datalist id="valid-ingredients">
        {validIngredients.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <table className="w-full border-separate border-spacing-0">
        <thead className="table-sticky-head">
          <tr className="h-6.5 text-center">
            <th className="table-col-header">Ingredient</th>
            {/* w- (not min-w-) sizes Qty cols to filled content, avoiding a fill-time shift. */}
            <th className="table-col-header w-16.5">Qty (g)</th>
            <th className="table-col-header w-15 pr-1 pl-2 whitespace-nowrap">Qty (%)</th>
          </tr>
          <tr className="h-6.25">
            <td className="table-total px-1">
              {/* Grid: equal 1fr tracks center "Total"; empty left balances lock-all button. */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                <span aria-hidden />
                <span className="text-center">
                  Total
                  {/* Yield (final mix mass) shown inline once water is being evaporated */}
                  {mixTotal && recipe.evaporation ? (
                    <span
                      className="text-secondary ml-1 text-xs font-normal whitespace-nowrap"
                      title="Yield: final mix mass after evaporation"
                    >
                      → {(mixTotal - recipe.evaporation).toFixed(0)} g
                    </span>
                  ) : null}
                </span>
                {/* Lock-all: pins every lockable row, or unlocks them once all are locked. */}
                {recipe.index === 0 && lockableRows.length > 0 && (
                  <button
                    type="button"
                    className={`action-button mr-0.5 flex items-center justify-self-end px-0.5 py-0 ${
                      allLocked ? "" : "opacity-60"
                    }`}
                    onClick={onLockAllToggle}
                    aria-pressed={allLocked}
                    title={
                      allLocked
                        ? "All ingredients held while balancing (click to unlock all)"
                        : "Hold every ingredient at its current amount while balancing (click to lock all)"
                    }
                    data-testid="recipe-lock-all"
                  >
                    {allLocked ? (
                      <Lock size={COMPONENT_ACTION_ICON_SIZE - 4} />
                    ) : (
                      <LockOpen size={COMPONENT_ACTION_ICON_SIZE - 4} />
                    )}
                  </button>
                )}
              </div>
            </td>
            <td className="table-total comp-val px-3.75">{mixTotal ? mixTotal.toFixed(0) : ""}</td>
            <td className="table-total comp-val px-1">{mixTotal ? "100   " : ""}</td>
          </tr>
        </thead>
        <tbody>
          {/* @todo The ingredient/input rows are not respecting < h-6/[25px]; not sure why yet */}
          {recipe.ingredientRows.slice(0, visibleRows).map((row) => (
            <tr key={row.index} className="group h-6.25">
              <td className="table-inner-cell max-w-0">
                <div className="flex items-center">
                  <CategoryDot
                    category={row.ingredient && ingredientCategory(row.ingredient)}
                    className="ml-2"
                  />
                  <input
                    type="search"
                    value={row.name}
                    onChange={(e) => onNameChange(row.index, e.target.value)}
                    className={`table-fillable-input whitespace-nowrap ${
                      row.name === "" || hasIngredient(row.name)
                        ? "focus:ring-blue-400"
                        : "-outline-offset-2 outline-red-400 outline-solid focus:ring-red-400"
                    } min-w-0 flex-1 px-1.5`}
                    placeholder=""
                    list="valid-ingredients"
                  />
                  {/* Lock toggle, shown only for a resolved ingredient with an amount to hold.
                      Unlocked, it reveals on row hover/focus; locked, it always shows. */}
                  {recipe.index === 0 && isLockable(row, hasIngredient) && (
                    <button
                      type="button"
                      className={`action-button mr-0.5 flex shrink-0 items-center px-0.5 py-0 ${
                        row.locked
                          ? ""
                          : "opacity-0 group-hover:opacity-60 focus-visible:opacity-60"
                      }`}
                      onClick={() => onLockToggle(row.index)}
                      aria-pressed={!!row.locked}
                      title={
                        row.locked
                          ? "Locked — held at this amount while balancing (click to unlock)"
                          : "Unlocked — the balancer may change this amount (click to lock)"
                      }
                      data-testid={`recipe-row-${row.index}-lock`}
                    >
                      {row.locked ? (
                        <Lock size={COMPONENT_ACTION_ICON_SIZE - 4} />
                      ) : (
                        <LockOpen size={COMPONENT_ACTION_ICON_SIZE - 4} />
                      )}
                    </button>
                  )}
                </div>
              </td>
              <td className="table-inner-cell">
                <input
                  type="number"
                  value={row.quantity?.toString() || ""}
                  onChange={(e) => onQuantityChange(row.index, e.target.value)}
                  placeholder=""
                  step={standardInputStepByPercent(row.quantity, 2.5, 10)}
                  min={0}
                  className={`table-fillable-input w-full text-right font-mono ${
                    row.quantity !== undefined && !(row.name !== "" && hasIngredient(row.name))
                      ? "-outline-offset-2 outline-red-400 outline-solid focus:ring-red-400"
                      : ""
                  }`}
                />
              </td>
              <td className="table-inner-cell comp-val px-1">
                {row.name !== "" && hasIngredient(row.name) && row.quantity && mixTotal
                  ? formatCompositionValue((row.quantity / mixTotal) * 100)
                  : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Classes of the small uppercase labels before the editor's amount inputs, Batch and Evap */
const AMOUNT_LABEL_CLASSES =
  "text-secondary text-xs font-medium tracking-wide whitespace-nowrap uppercase";

/** Save status for the recipe editor */
enum SaveStatus {
  Idle = "idle",
  Saving = "saving",
  Saved = "saved",
  Error = "error",
}

/**
 * Recipe editor view: toolbar (slot toggle, copy/paste/share/clear buttons, recipe name, batch
 * size, evaporation) plus the {@link RecipeEditorTable}. Owns all editor state — recipe-context
 * updates, ingredient resolution, localStorage persistence, and clipboard interactions — and writes
 * through to the shared `RecipeContext` via the provided state setter.
 *
 * The selected slot is retained under `persistKey` (see `useRecipeIdxState`), surviving navigation
 * but not a reload, which starts on the main recipe. `toolbarPrefix` renders in the toolbar's
 * left-aligned group, beside the slot toggle; the panel wrapper uses it to inject a drag handle.
 *
 * The batch size is the grams the recipe is meant to make: Scale resizes the shown slot to it
 * without balancing, and Balance keeps it. Caller-owned via `batchSizeState`, as the Balancing
 * panel reads it too; unset, a recipe keeps whatever total it has.
 */
export function RecipeEditor({
  recipeCtxState: [recipeContext, setRecipeContext],
  persistKey,
  toolbarPrefix,
  onUserQuantityEdit,
  batchSizeState,
}: {
  recipeCtxState: RecipeContextState;
  /** Root under which the selected slot is retained across navigation; plain state if omitted. */
  persistKey?: string;
  toolbarPrefix?: ReactNode;
  /** Fired on any user-driven row quantity edit; used to cancel continuous-balance mode. */
  onUserQuantityEdit?: () => void;
  /** Batch size in grams `[size, setSize]`, owned by the page so Balancing can read it too. */
  batchSizeState: [number | undefined, Dispatch<SetStateAction<number | undefined>>];
}) {
  const {
    wasmResourcesState: [wasmResources],
    refreshUserRecipes,
    savedRecipes,
  } = useSessionResources();

  const { recipes: allRecipes } = recipeContext;

  const [currentRecipeIdx, setCurrentRecipeIdx] = useRecipeIdxState(persistKey, 0);
  const currentRecipe = allRecipes[currentRecipeIdx];

  const [batchSize, setBatchSize] = batchSizeState;

  // Keep every filled row reachable, plus one blank row to type the next ingredient into.
  const { paneRef, visibleRows } = useVisibleRows({
    totalRows: RECIPE_TOTAL_ROWS,
    minRows: lastFilledRowIndex(currentRecipe) + 2,
    headHeight: TABLE_COL_HEADER_H_PX + TABLE_BODY_ROW_H_PX,
  });

  const [saveStatus, setSaveStatus] = useState<SaveStatus>(SaveStatus.Idle);
  /** Why the last save was refused, shown in place of the generic failure tooltip. */
  const [saveError, setSaveError] = useState<DataError | RecipeError | undefined>(undefined);
  const [deevaporateError, setDeevaporateError] = useState<string | undefined>(undefined);
  const [newVersionInput, setNewVersionInput] = useState("");

  const signedIn = useSignedIn();

  /**
   * Update multiple recipes at once, with a single state update.
   *
   * This is necessary when updating multiple recipes at once, e.g. in the useEffect to prevent
   * stale ingredient context, otherwise dependent components may asynchronously try to render stale
   * `Composition` or `MixProperties` objects, which can lead to crashes due to freed WASM memory.
   */
  const updateRecipes = (updatedRecipes: Recipe[]) => {
    setRecipeContext((prev) => makeUpdatedRecipeContext(prev, updatedRecipes));
  };

  /** Update a single recipe in context by applying the given recipe updates */
  const updateRecipe = (recipeIdx: number, recipeUpdates: RecipeUpdates) => {
    updateRecipes([makeUpdatedRecipe(allRecipes[recipeIdx], recipeUpdates, wasmResources)]);
  };

  /** Get the ingredient row at the given recipe and row indices */
  const getRow = (recipeIdx: number, rowIdx: number): IngredientRow => {
    return allRecipes[recipeIdx].ingredientRows[rowIdx];
  };

  /** Signal a user-driven row quantity edit (e.g. to cancel continuous-balance mode) */
  const userQuantityEdit = () => onUserQuantityEdit?.();

  /** Update the name of the currently selected recipe */
  const updateCurrentRecipeName = (name: string) => {
    updateRecipe(currentRecipeIdx, { name });
  };

  /** Handle a name change for a row in the currently selected recipe */
  const updateCurrentIngredientRowName = (index: number, name: string) => {
    updateRecipe(currentRecipeIdx, {
      rows: [makeUpdatedRow(getRow(currentRecipeIdx, index), name, undefined, wasmResources)],
    });
  };

  /** Handle a quantity change for a row in the currently selected recipe */
  const updateCurrentIngredientRowQuantity = (index: number, qtyStr: string) => {
    userQuantityEdit();

    updateRecipe(currentRecipeIdx, {
      rows: [makeUpdatedRow(getRow(currentRecipeIdx, index), undefined, qtyStr, wasmResources)],
    });
  };

  /** Set the currently selected recipe's evaporation (grams of water removed) */
  const updateCurrentRecipeEvaporation = (grams: number | undefined) => {
    // An empty field parses to `undefined`; map it to 0 so it clears rather than reading as no-op.
    // sci-cream validates the amount; an excess surfaces as `mixError`, flagged on the input.
    updateRecipe(currentRecipeIdx, { evaporation: grams ?? 0 });
  };

  /** Resize the currently selected recipe to the batch size, without balancing it. */
  const scaleCurrentRecipe = () => {
    const updates =
      batchSize === undefined ? undefined : makeResizedRecipeUpdates(currentRecipe, batchSize);
    verify(updates !== undefined, "scaleCurrentRecipe invoked while the button should be disabled");
    updateRecipe(currentRecipeIdx, updates);
  };

  /**
   * De-evaporate: re-balance the ingredients to the post-evaporation mix properties. Locked rows
   * keep their grams, as fractions of the final mass, while the rest reformulate around them.
   */
  const deevaporateCurrentRecipe = () => {
    const recipe = currentRecipe;

    verify(
      !!recipe.evaporation && !isRecipeEmpty(recipe),
      "deevaporateCurrentRecipe invoked while the button should be disabled ",
    );

    try {
      const light = makeLightRecipe(recipe, wasmResources.hasIngredient);
      const finalMass = light.reduce((sum, [, grams]) => sum + grams, 0) - recipe.evaporation;
      const deevaporated = wasmResources.wasmBridge.deevaporate_recipe(
        light,
        recipe.evaporation,
        makeBalanceLocks(recipe, wasmResources.hasIngredient, finalMass),
      ) as LightRecipe;

      const updates = makeBalancedRecipeUpdates(recipe, deevaporated, wasmResources.hasIngredient);
      setDeevaporateError(undefined);
      updateRecipe(currentRecipeIdx, { ...updates, evaporation: 0 });
    } catch (err) {
      console.error("de-evaporate failed:", err);
      setDeevaporateError(String(err));
    }
  };

  /**
   * Toggle a row's balancing lock. Not a content edit — it doesn't cancel continuous-balance mode,
   * so flipping a lock while Auto is on re-balances immediately with the new constraint.
   */
  const toggleCurrentIngredientRowLock = (index: number) => {
    const row = getRow(currentRecipeIdx, index);
    updateRecipe(currentRecipeIdx, { rows: [{ ...row, locked: !row.locked }] });
  };

  /**
   * Lock or unlock every lockable row at once (a resolved ingredient with an amount). Locks all
   * unless they are already all locked, in which case it unlocks. Does not disable auto-balance.
   */
  const toggleAllIngredientRowLocks = () => {
    const lockable = currentRecipe.ingredientRows.filter((row) =>
      isLockable(row, wasmResources.hasIngredient),
    );
    const lockNext = !lockable.every((row) => row.locked);
    updateRecipe(currentRecipeIdx, { rows: lockable.map((row) => ({ ...row, locked: lockNext })) });
  };

  /**
   * Parse and apply a tab-separated recipe string (ingredient rows only) to the given recipe slot.
   *
   * Only the rows change: the slot keeps its name, saved identity, evaporation, and baseline, so
   * a paste registers as an edit of the loaded recipe (dirty when it differs from the saved one).
   */
  const pasteRecipe = (recipeIdx: number, serializedRows: string) => {
    userQuantityEdit();

    const current = allRecipes[recipeIdx];
    const pasted = makeUpdatedRecipeFromStore(
      current,
      {
        name: current.name,
        serializedRows,
        savedRef: current.savedRef,
        evaporation: current.evaporation,
        baseline: current.baseline,
      },
      wasmResources,
    );
    updateRecipes([pasted]);
  };

  /**
   * Clear all ingredient rows in the given recipe slot. Also clears evaporation and drops any
   * saved-recipe identity so the slot returns to a clean "anonymous" state without a dirty flag.
   */
  const clearRecipe = (recipeIdx: number) => {
    const cleared = makeUpdatedRecipe(
      allRecipes[recipeIdx],
      {
        name: "",
        rows: allRecipes[recipeIdx].ingredientRows.map((row) =>
          makeUpdatedRow(getRow(recipeIdx, row.index), "", "", wasmResources),
        ),
        evaporation: 0,
      },
      wasmResources,
    );
    updateRecipes([clearRecipeIdentity(cleared)]);
  };

  /** Clear all ingredient rows in the currently selected recipe slot */
  const clearCurrentRecipe = () => {
    clearRecipe(currentRecipeIdx);
  };

  /** Copy the currently selected recipe as a tab-separated string to the clipboard */
  const copyCurrentRecipeToClipboard = async () => {
    await navigator.clipboard.writeText(stringifyRecipe(currentRecipe));
  };

  /** Read a tab-separated recipe string from clipboard and apply it to the current recipe slot */
  const pasteCurrentRecipeFromClipboard = async () => {
    pasteRecipe(currentRecipeIdx, await navigator.clipboard.readText());
  };

  /**
   * Persist a rename for the loaded recipe when the in-editor name differs from baseline.
   * Succeeds with no call when there is nothing to rename.
   */
  const applyRenameIfNeeded = async (recipe: Recipe): Promise<Result<null, RecipeError>> => {
    if (!signedIn || recipe.savedRef === undefined || !isRecipeRenamed(recipe)) return ok(null);
    return mapOk(await renameUserRecipe(recipe.savedRef.recipeId, recipe.name.trim()), () => null);
  };

  /**
   * Shared scaffolding for the save flows: sets `Saving` → runs `operation` → on success applies
   * the returned identity to the recipe and sets `Saved`; on a falsy return or thrown error sets
   * `Error`. Callers do their own precondition checks before invoking this.
   */
  const performSave = async (
    recipe: Recipe,
    operation: () => Promise<Result<SavedRecipeRef, RecipeError>>,
  ) => {
    setSaveStatus(SaveStatus.Saving);
    setSaveError(undefined);
    try {
      const result = await operation();
      if (!result.ok) {
        setSaveError(result.error);
        setSaveStatus(SaveStatus.Error);
        return;
      }
      updateRecipes([withRecipeIdentity(recipe, result.value)]);
      setSaveStatus(SaveStatus.Saved);

      // Refresh the shared saved-recipes cache so other routes (e.g. the recipes list) see it.
      await refreshUserRecipes();
    } catch (err) {
      console.error("save failed:", err);
      setSaveStatus(SaveStatus.Error);
    }
  };

  /**
   * Save the currently selected recipe.
   *
   * Two branches based on the recipe's current identity:
   * - No `savedRef`: creates a brand-new recipe with version 1.
   * - Has `savedRef`: rewrites that version in-place (rename-on-save is honored when it differs)
   */
  const saveCurrentRecipe = async () => {
    const recipe = currentRecipe;

    verify(
      signedIn && currentRecipeIdx === 0 && recipe.name.trim() !== "" && !isRecipeEmpty(recipe),
      "saveCurrentRecipe invoked while the Save button should be disabled",
    );

    await performSave(recipe, async () => {
      const lightRecipe = makeLightRecipeAllRows(recipe);

      if (recipe.savedRef === undefined) {
        const created = await createUserRecipe(recipe.name.trim(), lightRecipe, {
          evaporation: recipe.evaporation || null,
        });
        return mapOk(created, ({ recipeId, version }) => ({
          recipeId,
          versionNumber: version.version,
        }));
      }

      // Existing recipe: rename first if needed, then overwrite the loaded version
      const renamed = await applyRenameIfNeeded(recipe);
      if (!renamed.ok) return renamed;

      const { recipeId, versionNumber } = recipe.savedRef;
      const updated = await updateUserRecipeVersion(recipeId, versionNumber, {
        recipe: lightRecipe,
        evaporation: recipe.evaporation || null,
      });
      return mapOk(updated, () => ({ recipeId, versionNumber }));
    });
  };

  /**
   * Save the currently selected recipe as a new version of the loaded recipe. Only meaningful when
   * a saved recipe is currently loaded (`savedRef` defined); the button is disabled otherwise.
   */
  const saveCurrentRecipeAsNewVersion = async (versionName?: string) => {
    const recipe = currentRecipe;

    verify(
      signedIn &&
        currentRecipeIdx === 0 &&
        recipe.savedRef !== undefined &&
        recipe.name.trim() !== "" &&
        !isRecipeEmpty(recipe),
      "saveCurrentRecipeAsNewVersion invoked while the button should be disabled",
    );

    // Capture the narrowed savedRef for use inside the operation closure
    const { recipeId } = recipe.savedRef;

    await performSave(recipe, async () => {
      const renamed = await applyRenameIfNeeded(recipe);
      if (!renamed.ok) return renamed;

      const lightRecipe = makeLightRecipeAllRows(recipe);
      const created = await createUserRecipeVersion(recipeId, lightRecipe, {
        ...(versionName !== undefined ? { versionName } : {}),
        evaporation: recipe.evaporation || null,
      });
      return mapOk(created, ({ version }) => ({ recipeId, versionNumber: version }));
    });
  };

  // Prevents stale ingredient context if a row is changed (e.g. a recipe is pasted) before we have
  // had a chance to fetch all user-defined ingredients and seed them into the wasmBridge database.
  const refreshIngredients = useEffectEvent(() => {
    updateRecipes(
      allRecipes.map((recipe) =>
        makeUpdatedRecipe(
          recipe,
          {
            // Need to call `makeUpdatedRow` to ensure that the WASM `Ingredient`s are updated
            rows: recipe.ingredientRows.map((row) =>
              makeUpdatedRow(row, row.name, row.quantity?.toString(), wasmResources),
            ),
          },
          wasmResources,
        ),
      ),
    );
  });
  useEffect(() => refreshIngredients(), [wasmResources]);

  // On initial load, populate recipes from local storage
  const restoreRecipes = useEffectEvent(() => {
    updateRecipes(
      getRecipeStoresFromStorage().map((recipeStore, idx) =>
        makeUpdatedRecipeFromStore(allRecipes[idx], recipeStore, wasmResources),
      ),
    );
  });
  useEffect(() => restoreRecipes(), []);

  // Periodically store recipes to local storage
  const storeRecipes = useEffectEvent(() => {
    setRecipeStoresToStorage(allRecipes.map((recipe) => stringifyRecipeToStore(recipe)));
  });
  useEffect(() => {
    const intervalID = setInterval(() => storeRecipes(), 2000);
    return () => clearInterval(intervalID);
  }, []);

  // Revert the save-status indicator back to idle after a short delay
  useEffect(() => {
    if (saveStatus === SaveStatus.Idle || saveStatus === SaveStatus.Saving) return;
    const id = setTimeout(() => setSaveStatus(SaveStatus.Idle), 2000);
    return () => clearTimeout(id);
  }, [saveStatus]);

  /** Switch recipe slots, dropping the previous slot's stale de-evaporate error. */
  const selectRecipeIdx: React.Dispatch<React.SetStateAction<number>> = (action) => {
    setCurrentRecipeIdx(action);
    setDeevaporateError(undefined);
  };

  // Clear the custom new-version input whenever the loaded version changes (slot switch or save).
  const savedRefKey = currentRecipe.savedRef
    ? `${currentRecipe.savedRef.recipeId}-${currentRecipe.savedRef.versionNumber}`
    : "";
  const [prevSavedRefKey, setPrevSavedRefKey] = useState(savedRefKey);
  if (savedRefKey !== prevSavedRefKey) {
    setPrevSavedRefKey(savedRefKey);
    setNewVersionInput("");
  }

  const validIngredients = wasmResources.wasmBridge.get_all_ingredient_names();

  const iconSize = COMPONENT_ACTION_ICON_SIZE;

  const canSave =
    signedIn &&
    currentRecipeIdx === 0 &&
    currentRecipe.name.trim() !== "" &&
    !isRecipeEmpty(currentRecipe);

  // "Save as new version" only makes sense once the recipe has been saved at least once
  const canSaveAsNewVersion = canSave && currentRecipe.savedRef !== undefined;

  // Scale is pointless once the recipe totals the batch size, to within its rounding.
  const scaleTotal = currentRecipe.mixTotal ?? 0;
  const atBatchSize = batchSize !== undefined && Math.abs(scaleTotal - batchSize) < 0.5;
  const canScale =
    batchSize !== undefined && batchSize > 0 && !isRecipeEmpty(currentRecipe) && !atBatchSize;

  const scaleTitle =
    batchSize === undefined || !(batchSize > 0)
      ? "Enter a batch size to scale to"
      : isRecipeEmpty(currentRecipe)
        ? "Add ingredients to scale"
        : atBatchSize
          ? `The recipe already makes ${batchSize} g`
          : `Rescale every amount so the recipe makes ${batchSize} g, without balancing`;

  const canDeevaporate = !!currentRecipe.evaporation && !isRecipeEmpty(currentRecipe);
  const evaporationError = currentRecipe.mixError !== undefined && !!currentRecipe.evaporation;

  const evaporationTitle = evaporationError
    ? currentRecipe.mixError
    : "Grams of water evaporated during preparation";

  const deevaporateTitle = deevaporateError
    ? `De-evaporate failed: ${deevaporateError}`
    : !currentRecipe.evaporation
      ? "No evaporation to remove"
      : isRecipeEmpty(currentRecipe)
        ? "Add ingredients to de-evaporate"
        : "Reformulate as an equivalent recipe that needs no evaporation step";

  const dirty = isRecipeDirty(currentRecipe);

  // The saved recipe's known versions (empty when unsaved), with a placeholder for the loaded
  // version until the cache loads. Badge, next-name default, and uniqueness check all read it.
  const savedVersions: SavedRecipeVersionJson[] = currentRecipe.savedRef
    ? (savedRecipes.find((r) => r.id === currentRecipe.savedRef!.recipeId)?.versions ?? [
        { version: currentRecipe.savedRef.versionNumber, recipe: [], createdAt: "" },
      ])
    : [];
  const currentSavedVersion = savedVersions.find(
    (v) => v.version === currentRecipe.savedRef?.versionNumber,
  );

  const displayedVersionName = currentSavedVersion ? displayVersionName(currentSavedVersion) : "";
  const shareableVersionName = displayedVersionName !== "" ? displayedVersionName : undefined;
  const defaultNewVersionName = nextVersionName(savedVersions);
  const newVersionInputName = newVersionInput.trim();

  // Undefined where the save threw rather than refused: `performSave` leaves no reason for those.
  const saveFailure =
    saveError === undefined ? "Save failed — try again" : RECIPE_ERROR_MESSAGES[saveError];

  const saveTitle = !signedIn
    ? "Sign in to save recipes"
    : currentRecipeIdx !== 0
      ? "Select main recipe to save"
      : !currentRecipe.name.trim()
        ? "Enter a name to save"
        : isRecipeEmpty(currentRecipe)
          ? "Add ingredients to save"
          : saveStatus === SaveStatus.Saving
            ? "Saving…"
            : saveStatus === SaveStatus.Saved
              ? "Saved"
              : saveStatus === SaveStatus.Error
                ? saveFailure
                : currentRecipe.savedRef !== undefined
                  ? dirty
                    ? `Save changes to version ${displayedVersionName}`
                    : `Saved — version ${displayedVersionName}`
                  : "Save recipe";

  const saveAsNewVersionTitle = !signedIn
    ? "Sign in to save recipes"
    : currentRecipeIdx !== 0
      ? "Select main recipe to save"
      : !canSaveAsNewVersion
        ? "Save the recipe at least once before creating a new version"
        : saveStatus === SaveStatus.Saving
          ? "Saving…"
          : "Save as new version";

  const saveIconColorClass =
    saveStatus === SaveStatus.Saved
      ? "text-green-500"
      : saveStatus === SaveStatus.Error
        ? "text-red-500"
        : dirty
          ? "text-amber-500"
          : undefined;

  const newVersionError =
    newVersionInputName === ""
      ? undefined
      : (validateVersionName(newVersionInputName) ??
        (savedVersions.some((v) => v.versionName === newVersionInputName)
          ? "That version already exists"
          : undefined));

  const saveAsNewVersionDisabled =
    !canSaveAsNewVersion || saveStatus === SaveStatus.Saving || newVersionError !== undefined;

  return (
    <div className="flex h-full flex-col">
      <div className="toolbar">
        {toolbarPrefix}
        <RecipeSlotToggle
          allRecipes={allRecipes}
          currentRecipeIdxState={[currentRecipeIdx, selectRecipeIdx]}
        />
        {/* Recipe actions, beside the slot toggle: copy, paste, share, clear */}
        <div className="ml-auto flex shrink-0" data-testid="recipe-editor-actions">
          {[
            {
              label: <ClipboardCopy size={iconSize} />,
              action: copyCurrentRecipeToClipboard,
              title: "Copy recipe to clipboard",
              disabled: false,
            },
            {
              label: <ClipboardPaste size={iconSize} />,
              action: pasteCurrentRecipeFromClipboard,
              title: "Paste recipe from clipboard",
              disabled: false,
            },
            {
              node: (
                <ShareRecipeAction
                  name={currentRecipe.name}
                  rows={makeLightRecipeAllRows(currentRecipe)}
                  evaporation={currentRecipe.evaporation}
                  versionName={shareableVersionName}
                  buttonClassName="action-button px-1 py-0.75"
                  iconSize={iconSize}
                />
              ),
            },
            {
              label: <Trash size={iconSize} />,
              action: clearCurrentRecipe,
              title: "Clear recipe",
              disabled: false,
            },
          ].map((entry, idx) =>
            "node" in entry ? (
              <Fragment key={idx}>{entry.node}</Fragment>
            ) : (
              <button
                key={idx}
                onClick={entry.action}
                title={entry.title}
                disabled={entry.disabled}
                className="action-button px-1 py-0.75"
              >
                {entry.label}
              </button>
            ),
          )}
        </div>
        {/* Name row: unsaved dot, name field, version badge/input, Save-new-version, and Save.
           `basis-full` on the div puts it always on its own wrapped line within the toolbar. */}
        <div className="-my-0.5 flex shrink-0 basis-full flex-wrap items-center gap-1 pl-2">
          {/* Save-state dot: gray once bound to a saved version, amber when it has edits. */}
          <SaveStatusDot bound={currentRecipe.savedRef !== undefined} dirty={dirty} />
          <input
            type="text"
            value={currentRecipe.name}
            onChange={(e) => updateCurrentRecipeName(e.target.value)}
            placeholder="Recipe name"
            aria-label="Recipe name"
            className="text-secondary table-fillable-input min-w-0 flex-1 truncate px-1 py-0 text-sm font-medium"
          />
          <div className="flex shrink-0 items-center gap-1">
            {/* Loaded version */}
            {currentRecipe.savedRef !== undefined && (
              <VersionBadge
                version={displayedVersionName}
                title={`Editing version ${displayedVersionName}`}
              />
            )}
            {/* `→ new-version` input: main recipe only; defaults to the next version name */}
            {currentRecipeIdx === 0 && currentRecipe.savedRef !== undefined && (
              <>
                <span aria-hidden className="text-secondary text-xs">
                  →
                </span>
                <input
                  type="text"
                  value={newVersionInput}
                  onChange={(e) => setNewVersionInput(e.target.value)}
                  placeholder={defaultNewVersionName}
                  aria-label="New version"
                  title={newVersionError}
                  aria-invalid={newVersionError !== undefined}
                  className={`boxed-input w-10 text-center text-sm ${
                    newVersionError
                      ? "outline-2 -outline-offset-2 outline-red-400 outline-solid"
                      : ""
                  }`}
                />
              </>
            )}
            {/* Branch: always shown (disabled off main or before first save) */}
            <button
              onClick={() =>
                void saveCurrentRecipeAsNewVersion(
                  newVersionInputName === "" ? undefined : newVersionInputName,
                )
              }
              title={newVersionError ?? saveAsNewVersionTitle}
              disabled={saveAsNewVersionDisabled}
              aria-label="Save as new version"
              className="action-button shrink-0 px-1 py-0.75"
            >
              <GitBranchPlus size={iconSize} className={saveIconColorClass} />
            </button>
          </div>
          {/* Save: overwrites the loaded version; sits flush-right */}
          <button
            onClick={() => void saveCurrentRecipe()}
            title={saveTitle}
            disabled={!canSave || saveStatus === SaveStatus.Saving}
            aria-label="Save recipe"
            className="action-button shrink-0 px-1 py-0.75"
          >
            <Save size={iconSize} className={saveIconColorClass} />
          </button>
        </div>
        {/* Amounts row, below the name: batch size with Scale, then evaporation with de-evaporate,
           as matching input-and-icon pairs. `basis-full` puts it on its own line within the
           toolbar, and it sits right-aligned, like the app's other actions, with its icons under
           the name row's save icons. */}
        <div
          className="flex shrink-0 basis-full flex-wrap items-center justify-end gap-x-3"
          data-testid="recipe-editor-amounts"
        >
          {/* Batch size, and Scale to resize the shown recipe to it without balancing */}
          <div
            className="flex items-center gap-1"
            title="Grams the recipe makes: Scale resizes to it, and Balance keeps it"
          >
            <span className={AMOUNT_LABEL_CLASSES}>Batch (g)</span>
            <input
              type="number"
              min={0}
              step={standardInputStepByPercent(batchSize ?? currentRecipe.mixTotal)}
              className="boxed-input comp-val my-1 w-14 px-0.5 py-0 text-sm"
              value={batchSize ?? ""}
              placeholder={currentRecipe.mixTotal ? currentRecipe.mixTotal.toFixed(0) : "—"}
              onChange={(e) => setBatchSize(parseGramsInput(e))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canScale) scaleCurrentRecipe();
              }}
              aria-label="Batch size (g)"
              data-testid="recipe-batch-size"
            />
            <button
              type="button"
              className="action-button px-1 py-0.75"
              onClick={scaleCurrentRecipe}
              disabled={!canScale}
              title={scaleTitle}
              aria-label="Scale"
              data-testid="recipe-scale-button"
            >
              <Scaling size={iconSize} />
            </button>
          </div>
          {/* Evaporation: grams of water removed, and de-evaporate to fold it into the recipe */}
          <div className="flex items-center gap-1" title={evaporationTitle}>
            <span className={AMOUNT_LABEL_CLASSES}>Evap (g)</span>
            <input
              type="number"
              min={0}
              step={standardInputStepByPercent(currentRecipe.evaporation)}
              className={`boxed-input comp-val my-1 w-14 px-0.5 py-0 text-sm ${
                evaporationError ? "outline-2 -outline-offset-2 outline-red-400 outline-solid" : ""
              }`}
              value={currentRecipe.evaporation || ""}
              placeholder="—"
              onChange={(e) => updateCurrentRecipeEvaporation(parseGramsInput(e))}
              aria-label="Evaporation (g)"
              aria-invalid={evaporationError}
              data-testid="recipe-evaporation-grams"
            />
            <button
              type="button"
              className="action-button px-1 py-0.75"
              onClick={deevaporateCurrentRecipe}
              disabled={!canDeevaporate}
              title={deevaporateTitle}
            >
              <Droplets size={iconSize} className={deevaporateError ? "text-red-500" : undefined} />
            </button>
          </div>
        </div>
      </div>
      <div
        ref={paneRef}
        data-testid="recipe-editor-table-pane"
        className="min-h-0 flex-1 overflow-auto"
      >
        <RecipeEditorTable
          recipe={currentRecipe}
          visibleRows={visibleRows}
          validIngredients={validIngredients}
          hasIngredient={wasmResources.hasIngredient}
          onNameChange={updateCurrentIngredientRowName}
          onQuantityChange={updateCurrentIngredientRowQuantity}
          onLockToggle={toggleCurrentIngredientRowLock}
          onLockAllToggle={toggleAllIngredientRowLocks}
        />
      </div>
    </div>
  );
}
