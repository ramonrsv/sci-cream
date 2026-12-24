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
  useMemo,
  useRef,
} from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  ClipboardCopy,
  ClipboardPaste,
  Droplets,
  GitBranchPlus,
  Lock,
  LockOpen,
  Plus,
  Save,
  Scaling,
  Trash,
} from "lucide-react";

import type { Category, LightRecipe } from "@workspace/sci-cream";

import {
  IngredientLine,
  IngredientRow,
  Recipe,
  RecipeContextState,
  RecipeUpdates,
  SavedRecipeRef,
  clearRecipeIdentity,
  filledRows,
  isRecipeDirty,
  isRecipeFull,
  isLockable,
  isRecipeEmpty,
  isRecipeRenamed,
  isRowFilled,
  makeBalanceLocks,
  makeBalancedRecipeUpdates,
  makeInsertedRowUpdates,
  makeLightRecipe,
  makeLightRecipeAllRows,
  makeMovedRowUpdates,
  makeRemovedRowUpdates,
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
import { useRetainedState, useRetainedStateSetter } from "@/lib/hooks/use-retained-state";
import { leafKey } from "@/lib/storage-keys";
import { mapOk, ok, type DataError, type Result } from "@/lib/result";
import { RECIPE_ERROR_MESSAGES, RecipeError } from "@/lib/recipe/recipe";
import { useSessionResources } from "@/lib/resources/session";
import type { SavedRecipeVersionJson } from "@/lib/data/recipes";
import { displayVersionName, nextVersionName, validateVersionName } from "@/lib/recipe/version";
import { RecipeSlotToggle, useRecipeIdxState } from "@/app/_elements/selects/recipe-select";
import { EntryLink } from "@/app/_elements/entry-link";
import { CategoryDot } from "@/app/_elements/category-dot";
import { ShareLine } from "@/app/_elements/share-bar";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";
import { ShareRecipeAction } from "@/app/_elements/recipe-share-dialog";
import { VersionBadge } from "@/app/_elements/version-badge";
import { SaveStatusDot } from "@/app/_elements/save-status-dot";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { builtInIngredientHref } from "@/lib/built-in-link";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import {
  IngredientPicker,
  makePickerIngredients,
  useRecentIngredients,
} from "@/app/_elements/ingredient-picker";
import {
  RowIconButton,
  SortableEditorRow,
  rowDndId,
  type EditorRowProps,
} from "@/app/_elements/tables/recipe-editor-rows";
import {
  COMPONENT_ACTION_ICON_SIZE,
  RECIPE_EDITOR_ICON_SIZE,
  RECIPE_TOTAL_ROWS,
} from "@/lib/styles/sizes";
import { standardInputStepByPercent, verify } from "@/lib/util";

/** Classes that outline a cell red, for an ingredient name that resolves to no ingredient */
const INVALID_OUTLINE = "-outline-offset-2 outline-red-400 outline-solid";

/** Parse grams typed into an input, such as evaporation or the batch size (empty → undefined). */
function parseGramsInput(e: ChangeEvent<HTMLInputElement>): number | undefined {
  const v = e.target.value;
  return v === "" ? undefined : parseFloat(v);
}

/**
 * Bare read-only table of a recipe's ingredients, per-row percentage of the mix total, and
 * quantities (grams), in the editor's column order. Empty ingredient rows are filtered out so the
 * table is sized to its content, suitable for embedding in recipe-search results or save dialogs.
 *
 * An ingredient's name links where `ingredientHref` says, if it does; `linksInNewTab` opens the
 * links in a new tab, for a page that must stay put, such as an embed. With `ingredientCategory`,
 * each name is marked with a {@link CategoryDot} of the category it gives.
 *
 * An open list: rows without lines between them, each with a {@link ShareLine} in its category's
 * color under it, and the total under the header.
 *
 * When water is evaporated, the header and total gain a real Evap (g) column; ingredient rows
 * have no figure of their own, so they merge it into Ingredient via `colSpan`. The total also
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
    <div className="@container">
      <table className="w-full border-separate border-spacing-0">
        <thead>
          <tr className="h-7">
            <th className="list-head px-3 text-left">Ingredient</th>
            {/* Evaporation, if any, in a new column that only spans the header and the total */}
            {evaporation && <th className="list-head w-20 px-1">Evap (g)</th>}
            {/* w- (not min-w-) sizes the number columns to filled content, avoiding a shift. */}
            <th className="list-head w-17 px-1 whitespace-nowrap">Qty (%)</th>
            <th className="list-head w-16.5 px-1">Qty (g)</th>
          </tr>
          <tr className="h-7.75">
            <td className="list-total px-3">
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
                className={`list-total comp-val px-1 ${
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
            <td className="list-total comp-val px-1">{mixTotal ? "100   " : ""}</td>
            <td className="list-total comp-val px-1">{mixTotal ? mixTotal.toFixed(0) : ""}</td>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const invalid =
              isValidIngredient !== undefined && row.name !== "" && !isValidIngredient(row.name);
            const href = ingredientHref?.(row.name);
            const category = categoryOf?.(row.name);
            return (
              <tr key={row.index} className="h-7.75">
                {/* If evap is present, span the evap column that does not extend to these rows */}
                <td
                  colSpan={recipe.evaporation ? 2 : 1}
                  title={row.name}
                  className={`list-cell relative max-w-0 px-3 ${invalid ? INVALID_OUTLINE : ""}`}
                >
                  <div className="flex items-center">
                    {categoryOf && <CategoryDot category={category} className="mr-2" />}
                    <span className="truncate">
                      {href === undefined ? (
                        row.name
                      ) : (
                        <EntryLink href={href} newTab={linksInNewTab}>
                          {row.name}
                        </EntryLink>
                      )}
                    </span>
                  </div>
                  {category && row.quantity && mixTotal ? (
                    <ShareLine
                      fraction={row.quantity / mixTotal}
                      color={getCssColor(ingredientColor(category))}
                    />
                  ) : null}
                </td>
                <td className="list-cell comp-val text-txt-sec px-1">
                  {row.quantity && mixTotal
                    ? formatCompositionValue((row.quantity / mixTotal) * 100)
                    : ""}
                </td>
                <td className="list-cell comp-val px-1">{row.quantity ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Drag announcements that say nothing. dnd-kit always announces drags, falling back to its own
 * English lines that name rows by their internal ids; the app has no screen reader announcements
 * yet, so the editor keeps quiet until they come to the whole app at once.
 */
const NO_DRAG_ANNOUNCEMENTS: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

/**
 * Editable recipe table, an open list: a header with Ingredient, Qty (%) and Qty (g) columns,
 * the total with the lock-all toggle pinned under it, by the Batch and Evap inputs, and one
 * {@link SortableEditorRow} per filled row, in order. Blank slots are not shown; ingredients come
 * in through the editor's Add ingredient button instead.
 *
 * Rows reorder by dragging their grip, with a pointer, a finger, or the keyboard (Space, then the
 * arrow keys). One row at a time can show its details. The caller owns the recipe state and
 * supplies the handlers; positions count the filled rows.
 */
export function RecipeEditorTable({
  recipe,
  hasIngredient,
  expandedKey,
  onExpandedKeyChange,
  onQuantityChange,
  onQuantityEnter,
  onLockToggle,
  onLockAllToggle,
  onMove,
  onRemove,
  onReplace,
  replacePicker,
  ingredientHref,
}: {
  recipe: Recipe;
  hasIngredient: (name: string) => boolean;
  /** Drag-and-drop id ({@link rowDndId}) of the row whose details show, if any */
  expandedKey: string | undefined;
  onExpandedKeyChange: (key: string | undefined) => void;
  onQuantityChange: (rowIdx: number, qtyStr: string) => void;
  /** Enter pressed in the grams field of the row at `position` */
  onQuantityEnter: (position: number) => void;
  /** Toggle a row's balancing lock (whether the balancer holds it fixed at its current amount) */
  onLockToggle: (rowIdx: number) => void;
  /** Lock or unlock every lockable row at once (the balancing "select all" for the totals row) */
  onLockAllToggle: () => void;
  /** Move the row at position `from` to position `to`, shifting those between */
  onMove: (from: number, to: number) => void;
  /** Remove the row at `position`, shifting the rows below it up */
  onRemove: (position: number) => void;
  /** Give the row at slot `rowIdx` the ingredient `name`, keeping its grams */
  onReplace: (rowIdx: number, name: string) => void;
  replacePicker: EditorRowProps["replacePicker"];
  /** The page of the ingredient `name`, for a built-in that has one */
  ingredientHref: (name: string) => string | undefined;
}) {
  const mixTotal = recipe.mixTotal;
  const canLock = recipe.index === 0;

  const rows = filledRows(recipe);
  const ids = rows.map(rowDndId);

  const lockableRows = rows.filter((row) => isLockable(row, hasIngredient));
  const allLocked = lockableRows.length > 0 && lockableRows.every((row) => row.locked);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragStart={() => onExpandedKeyChange(undefined)}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements: NO_DRAG_ANNOUNCEMENTS }}
    >
      <table className="w-full border-separate border-spacing-0">
        <thead className="table-sticky-head">
          <tr className="h-7">
            <th className="list-head px-3 text-left">Ingredient</th>
            {/* w- (not min-w-) sizes the number columns to filled content, avoiding a shift. */}
            <th className="list-head w-17 px-1 whitespace-nowrap">Qty (%)</th>
            <th className="list-head w-16.5 px-1">Qty (g)</th>
          </tr>
          <tr className="h-7.75">
            <td className="list-total pl-3">
              <div className="flex items-center">
                <span className="flex-1">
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
                {/* Lock-all: pins every lockable row, or unlocks them once all are locked. It
                    lines up with the rows' lock toggles, with a gap the width of their remove
                    buttons after it, which goes on touch, as the remove buttons do. */}
                {canLock && lockableRows.length > 0 && (
                  <>
                    <RowIconButton
                      onClick={onLockAllToggle}
                      ariaPressed={allLocked}
                      title={
                        allLocked
                          ? "All ingredients held while balancing (click to unlock all)"
                          : "Hold every ingredient at its current amount while balancing (click to lock all)"
                      }
                      ariaLabel={allLocked ? "Unlock all ingredients" : "Lock all ingredients"}
                      testId="recipe-lock-all"
                      className={allLocked ? "" : "opacity-60"}
                    >
                      {allLocked ? (
                        <Lock size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
                      ) : (
                        <LockOpen size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
                      )}
                    </RowIconButton>
                    <span className="mr-0.5 w-5 shrink-0 pointer-coarse:hidden" aria-hidden />
                  </>
                )}
              </div>
            </td>
            <td className="list-total comp-val px-1">{mixTotal ? "100   " : ""}</td>
            {/* Right-aligned to end where the grams inputs below end their digits */}
            <td className="list-total comp-val pr-5 pl-1 text-right">
              {mixTotal ? mixTotal.toFixed(0) : ""}
            </td>
          </tr>
        </thead>
        <tbody>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            {rows.map((row, position) => (
              <SortableEditorRow
                key={rowDndId(row)}
                row={row}
                position={position}
                rowCount={rows.length}
                mixTotal={mixTotal}
                hasIngredient={hasIngredient}
                canLock={canLock}
                expanded={expandedKey === rowDndId(row)}
                onToggleExpanded={() =>
                  onExpandedKeyChange(expandedKey === rowDndId(row) ? undefined : rowDndId(row))
                }
                onQuantityChange={onQuantityChange}
                onQuantityEnter={onQuantityEnter}
                onLockToggle={onLockToggle}
                onMove={onMove}
                onRemove={onRemove}
                replacePicker={replacePicker}
                onReplace={onReplace}
                ingredientHref={ingredientHref(row.name)}
              />
            ))}
          </SortableContext>
        </tbody>
      </table>
    </DndContext>
  );
}

/** Classes of the small uppercase labels before the editor's amount inputs, Batch and Evap */
const AMOUNT_LABEL_CLASSES =
  "text-secondary text-xs font-medium tracking-wide whitespace-nowrap uppercase";

/** How long the editor offers to undo a removal, in milliseconds */
const UNDO_REMOVE_TIMEOUT_MS = 8000;

/** A row the editor removed, with what it takes to put it back where it was */
interface RemovedRow {
  recipeIdx: number;
  /** Its place among the filled rows */
  position: number;
  line: IngredientLine;
}

/** Save status for the recipe editor */
enum SaveStatus {
  Idle = "idle",
  Saving = "saving",
  Saved = "saved",
  Error = "error",
}

/**
 * The row whose details showed as the editor was left, found again on return by its place in its
 * slot: the editor starts anew with fresh row keys, restoring the rows from local storage. Its name
 * must match too, so a recipe loaded into the slot meanwhile opens with no row's details.
 */
interface LeftExpandedRow {
  recipeIdx: number;
  position: number;
  name: string;
}

/**
 * Recipe editor view: toolbar (slot toggle, copy/paste/share/clear buttons, recipe name, batch
 * size, evaporation) plus the {@link RecipeEditorTable}. Owns all editor state — recipe-context
 * updates, ingredient resolution, localStorage persistence, and clipboard interactions — and writes
 * through to the shared `RecipeContext` via the provided state setter.
 *
 * The selected slot is retained under `persistKey` (see `useRecipeIdxState`), surviving navigation
 * but not a reload, which starts on the main recipe, and so is the row whose details show, which
 * opens again on return (see {@link LeftExpandedRow}). `toolbarPrefix` renders in the toolbar's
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
    userIngredientSpecs,
  } = useSessionResources();

  const { recipes: allRecipes } = recipeContext;

  const [currentRecipeIdx, setCurrentRecipeIdx] = useRecipeIdxState(persistKey, 0);
  const currentRecipe = allRecipes[currentRecipeIdx];

  const [batchSize, setBatchSize] = batchSizeState;

  /** Drag-and-drop id of the row whose details show; one row's at a time */
  const [expandedKey, setExpandedKey] = useState<string | undefined>(undefined);
  /** Retained-state key of the {@link LeftExpandedRow}, or `undefined` to not retain it */
  const leftExpandedRowKey = leafKey(persistKey, "expandedRow");
  /** The row whose details showed as the editor was last left, read as it mounts */
  const [leftExpandedRow] = useRetainedState<LeftExpandedRow | undefined>(
    leftExpandedRowKey,
    undefined,
  );
  const setRetainedState = useRetainedStateSetter();
  /** The row removed last, which the Undo toast can put back until it times out */
  const [removedRow, setRemovedRow] = useState<RemovedRow | undefined>(undefined);
  /** Key of a row just added, whose grams field takes the focus once it renders */
  const [focusRowKey, setFocusRowKey] = useState<number | undefined>(undefined);
  const paneRef = useRef<HTMLDivElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const [recentIngredients, recordIngredientPick] = useRecentIngredients();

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

  /** Move the current recipe's row at position `from` to position `to`, among its filled rows */
  const moveCurrentIngredientRow = (from: number, to: number) => {
    updateRecipe(currentRecipeIdx, makeMovedRowUpdates(currentRecipe, from, to));
  };

  /** Remove the current recipe's row at `position`, offering to undo it for a while */
  const removeCurrentIngredientRow = (position: number) => {
    userQuantityEdit();

    const row = filledRows(currentRecipe)[position];
    setRemovedRow({
      recipeIdx: currentRecipeIdx,
      position,
      line: { name: row.name, quantity: row.quantity, locked: row.locked },
    });
    if (expandedKey === rowDndId(row)) setExpandedKey(undefined);
    updateRecipe(currentRecipeIdx, makeRemovedRowUpdates(currentRecipe, position));
  };

  /** Put the row removed last back where it was; Undo shows only for one, with room for it */
  const undoRemoveIngredientRow = () => {
    verify(
      removedRow !== undefined && !isRecipeFull(allRecipes[removedRow.recipeIdx]),
      "undoRemoveIngredientRow invoked while the button should be hidden or disabled",
    );

    const { recipeIdx, position, line } = removedRow;
    const recipe = allRecipes[recipeIdx];
    setRemovedRow(undefined);

    userQuantityEdit();
    // A paste or clear drops the offer, but the recipe can still shrink under it: clearing the
    // grams of a pasted row with no name leaves the row blank, and so no longer listed.
    const at = Math.min(position, filledRows(recipe).length);
    updateRecipe(recipeIdx, makeInsertedRowUpdates(recipe, at, line, wasmResources));
  };

  /** Stop offering to undo a removal from slot `recipeIdx`, whose rows are being replaced */
  const dropUndoRemoveFor = (recipeIdx: number) => {
    setRemovedRow((prev) => (prev?.recipeIdx === recipeIdx ? undefined : prev));
  };

  /** Append the ingredient `name` to the current recipe, then focus its grams field */
  const addCurrentIngredientRow = (name: string) => {
    verify(
      !isRecipeFull(currentRecipe),
      "addCurrentIngredientRow invoked while the button should be disabled",
    );

    recordIngredientPick(name);
    const position = filledRows(currentRecipe).length;
    const updates = makeInsertedRowUpdates(currentRecipe, position, { name }, wasmResources);
    setFocusRowKey(updates.rows?.[position]?.key);
    updateRecipe(currentRecipeIdx, updates);
  };

  /** Give the current recipe's row at slot `index` the ingredient `name`, keeping its grams */
  const replaceCurrentIngredientRow = (index: number, name: string) => {
    recordIngredientPick(name);
    updateCurrentIngredientRowName(index, name);
  };

  /** Enter in a row's grams field: on the last row, open the picker to add the next ingredient */
  const onQuantityEnter = (position: number) => {
    if (position === filledRows(currentRecipe).length - 1) addButtonRef.current?.click();
  };

  /**
   * Parse and apply a tab-separated recipe string (ingredient rows only) to the given recipe slot.
   *
   * Only the rows change: the slot keeps its name, saved identity, evaporation, and baseline, so
   * a paste registers as an edit of the loaded recipe (dirty when it differs from the saved one).
   */
  const pasteRecipe = (recipeIdx: number, serializedRows: string) => {
    userQuantityEdit();
    dropUndoRemoveFor(recipeIdx);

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
    dropUndoRemoveFor(recipeIdx);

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

  /**
   * Whether the recipes restored from local storage have rendered. Until then the editor holds
   * the empty recipes it started with, which must not be stored over the user's.
   */
  const [recipesRestored, setRecipesRestored] = useState(false);

  // On initial load, populate recipes from local storage, and open the row whose details showed
  // as the editor was left, if it is still there
  const restoreRecipes = useEffectEvent(() => {
    const restored = getRecipeStoresFromStorage().map((recipeStore, idx) =>
      makeUpdatedRecipeFromStore(allRecipes[idx], recipeStore, wasmResources),
    );
    updateRecipes(restored);
    setRecipesRestored(true);

    if (leftExpandedRow?.recipeIdx !== currentRecipeIdx) return;
    const row = restored[currentRecipeIdx]?.ingredientRows[leftExpandedRow.position];
    if (row?.name === leftExpandedRow.name) setExpandedKey(rowDndId(row));
  });
  // Restoring from local storage, outside React, is what an effect is for
  useEffect(() => restoreRecipes(), []); // eslint-disable-line react-hooks/set-state-in-effect

  // Store recipes to local storage every 2 seconds, and as the editor is left, so an edit made
  // since the last store is kept: on unmount, which a link within the app causes, and on
  // `pagehide`, which a reload, a link that loads a page anew, or closing the tab causes
  const storeRecipes = useEffectEvent(() => {
    if (!recipesRestored) return;
    setRecipeStoresToStorage(allRecipes.map((recipe) => stringifyRecipeToStore(recipe)));
  });

  // As the editor is left, retain the row whose details show, to open it again on return
  const retainExpandedRow = useEffectEvent(() => {
    if (leftExpandedRowKey === undefined || !recipesRestored) return;
    const rows = currentRecipe.ingredientRows;
    const position = rows.findIndex((row) => rowDndId(row) === expandedKey);
    const left: LeftExpandedRow | undefined =
      position === -1
        ? undefined
        : { recipeIdx: currentRecipeIdx, position, name: rows[position].name };
    setRetainedState(leftExpandedRowKey, left);
  });
  useEffect(() => () => retainExpandedRow(), []);

  useEffect(() => {
    const intervalID = setInterval(() => storeRecipes(), 2000);
    const onPageHide = () => storeRecipes();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(intervalID);
      window.removeEventListener("pagehide", onPageHide);
      storeRecipes();
    };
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
    setExpandedKey(undefined);
    setRemovedRow(undefined);
  };

  // Drop the Undo offer after a while, as a toast does
  useEffect(() => {
    if (removedRow === undefined) return;
    const id = setTimeout(() => setRemovedRow(undefined), UNDO_REMOVE_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [removedRow]);

  // Focus the grams field of a row just added, once it has rendered
  useEffect(() => {
    if (focusRowKey === undefined) return;
    paneRef.current
      ?.querySelector<HTMLInputElement>(`[data-row-key="${focusRowKey}"] input[type="number"]`)
      ?.focus();
    setFocusRowKey(undefined); // eslint-disable-line react-hooks/set-state-in-effect
  }, [focusRowKey]);

  // Clear the custom new-version input whenever the loaded version changes (slot switch or save).
  const savedRefKey = currentRecipe.savedRef
    ? `${currentRecipe.savedRef.recipeId}-${currentRecipe.savedRef.versionNumber}`
    : "";
  const [prevSavedRefKey, setPrevSavedRefKey] = useState(savedRefKey);
  if (savedRefKey !== prevSavedRefKey) {
    setPrevSavedRefKey(savedRefKey);
    setNewVersionInput("");
  }

  // What the pickers offer: every ingredient the bridge knows, the user's own included
  const userDefinedNames = useMemo(
    () => new Set(userIngredientSpecs.map(({ name }) => name)),
    [userIngredientSpecs],
  );
  const pickerIngredients = useMemo(
    () =>
      makePickerIngredients(
        wasmResources.wasmBridge.get_all_ingredient_names(),
        userDefinedNames,
        wasmResources.wasmBridge,
      ),
    [wasmResources, userDefinedNames],
  );
  const currentRows = filledRows(currentRecipe);
  const replacePicker = {
    ingredients: pickerIngredients,
    recent: recentIngredients,
    inRecipe: new Set(currentRows.map(({ name }) => name)),
  };
  const recipeFull = isRecipeFull(currentRecipe);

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
              className="filled-input comp-val my-1 w-14 px-0.5 py-0 text-sm"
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
              className={`filled-input comp-val my-1 w-14 px-0.5 py-0 text-sm ${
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
        className="@container min-h-0 flex-1 scrollbar-gutter-stable overflow-auto"
      >
        <RecipeEditorTable
          recipe={currentRecipe}
          hasIngredient={wasmResources.hasIngredient}
          expandedKey={expandedKey}
          onExpandedKeyChange={setExpandedKey}
          onQuantityChange={updateCurrentIngredientRowQuantity}
          onQuantityEnter={onQuantityEnter}
          onLockToggle={toggleCurrentIngredientRowLock}
          onLockAllToggle={toggleAllIngredientRowLocks}
          onMove={moveCurrentIngredientRow}
          onRemove={removeCurrentIngredientRow}
          onReplace={replaceCurrentIngredientRow}
          replacePicker={replacePicker}
          ingredientHref={(name) => builtInIngredientHref(name, userDefinedNames)}
        />
      </div>
      {/* Undo for the last removal, floating just above the Add ingredient footer */}
      {removedRow !== undefined && removedRow.recipeIdx === currentRecipeIdx && (
        <div className="relative">
          <div
            role="status"
            className="popup absolute right-2 bottom-1.5 left-2 z-40 flex items-center gap-2 px-3 py-1.5"
            data-testid="recipe-undo-remove"
          >
            <span className="min-w-0 flex-1 truncate">
              Removed {removedRow.line.name || "a row"}
            </span>
            <button
              type="button"
              className="action-button border-brd shrink-0 px-2 py-0.5 text-xs"
              onClick={undoRemoveIngredientRow}
              disabled={isRecipeFull(allRecipes[removedRow.recipeIdx])}
            >
              Undo
            </button>
          </div>
        </div>
      )}
      {/* Add ingredient: a search picker that opens above the button, pinned under the rows */}
      <div className="border-brd flex items-center gap-2 border-t px-2 py-1.5">
        <Popover className="flex min-w-0 flex-1">
          <PopoverButton
            ref={addButtonRef}
            className="action-button border-brd flex flex-1 items-center justify-center gap-1.5 px-2 py-1 font-medium"
            disabled={recipeFull}
            title={
              recipeFull
                ? `The recipe holds ${RECIPE_TOTAL_ROWS} ingredients, the most it can`
                : "Search for an ingredient to add"
            }
            data-testid="recipe-add-ingredient"
          >
            <Plus size={RECIPE_EDITOR_ICON_SIZE} aria-hidden />
            {recipeFull ? "Recipe is full" : "Add ingredient"}
          </PopoverButton>
          <PopupPanel
            anchor={{ to: "top start", gap: 6, padding: 8 }}
            className="flex w-(--button-width) max-w-[calc(100vw-16px)] min-w-72 flex-col"
          >
            {({ close }) => (
              <IngredientPicker
                {...replacePicker}
                placeholder="Add an ingredient…"
                onPick={(name) => {
                  addCurrentIngredientRow(name);
                  close();
                }}
              />
            )}
          </PopupPanel>
        </Popover>
        <span className="text-secondary shrink-0 text-xs" data-testid="recipe-row-count">
          {currentRows.length} of {RECIPE_TOTAL_ROWS}
        </span>
      </div>
    </div>
  );
}
