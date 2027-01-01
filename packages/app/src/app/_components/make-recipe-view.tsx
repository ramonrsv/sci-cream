"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { FilePlus2 } from "lucide-react";

import { DeleteAction } from "@/app/_components/detail-panel";
import { ShareBatchAction } from "@/app/_elements/batch-share-dialog";
import { SaveBatchAction } from "@/app/_elements/batch-save-action";
import { BatchEditorBody } from "@/app/_elements/batch-editor-body";
import { BatchList, CurrentBatch } from "@/app/_elements/batch-list";
import { ListCount } from "@/app/_elements/list-count";
import { FavouriteToggle } from "@/app/_elements/favourite-toggle";
import { FavouritesFilter, useFavouritesFilterState } from "@/app/_elements/favourites-filter";
import { ListDetailShell } from "@/app/_elements/list-detail-shell";
import { PhoneBackButton } from "@/app/_elements/phone-bar";
import { SaveStatusDot } from "@/app/_elements/save-status-dot";
import { RecipeComments } from "@/app/_elements/recipe-detail-body";
import {
  BatchChecklist,
  BatchLegend,
  checklistProgress,
} from "@/app/_elements/tables/batch-checklist";
import {
  BATCH_ERROR_MESSAGES,
  BatchError,
  BatchErrorKind,
  decodeBatchPayload,
  makeBatchFromPayload,
} from "@/lib/batch/share";
import { type Batch, batchChecklistKey, todayIsoDate, touchChecklist } from "@/lib/batch/batch";
import { BatchTab } from "@/lib/batch/tab";
import { deleteUserBatch, setUserBatchFavourite, type SavedBatchJson } from "@/lib/data/batches";
import { leafKey, STORAGE_KEYS } from "@/lib/storage-keys";
import { DETAIL_PANEL_ACTION_ICON_SIZE, NEW_BATCH_ICON_SIZE } from "@/lib/styles/sizes";
import { ActionError } from "@/app/_elements/action-error";
import { DATA_ERROR_MESSAGES, type DataError, type Result } from "@/lib/result";
import { useSessionResources } from "@/lib/resources/session";
import { useChecklistState } from "@/lib/hooks/use-checklist-state";
import { useHistoryLayer } from "@/lib/hooks/use-history-layer";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { verify } from "@/lib/util";
import {
  type BatchSelection,
  type AddableRecipe,
  batchHasUnsavedChanges,
  batchMatchesQuery,
  isInlineSelection,
  makeBatchFromSelection,
  readCalculatorSources,
  readSavedSources,
  selectionFromSavedBatch,
} from "@/lib/batch/builder";

/** Decode progress of the URL-fragment payload; absent fragment means owner mode. */
type ViewState =
  | { status: "decoding" }
  | { status: "owner" }
  | { status: "error"; message: string }
  | { status: "link"; batch: Batch };

/** Empty owner-mode selection, dated today. */
function makeEmptySelection(): BatchSelection {
  return { date: todayIsoDate(), items: [] };
}

/** Friendly failure state for an unusable link; no partial checklist is ever shown. */
function BatchErrorNotice({ message }: { message: string }) {
  return (
    <div className="page-gutters page-margins mx-auto max-w-2xl">
      <p className="msg-error p-3" data-testid="make-recipe-error">
        {message}
      </p>
    </div>
  );
}

/**
 * The make-recipe weighing checklist, in both of its modes.
 *
 * Owner mode (no fragment) pairs a saved-batch list with a batch editor built from slots and saved
 * recipes; selecting a saved batch loads it into the editor to weigh, re-save, or fork. On a phone
 * the list fills the screen, headed by the batch in the editor, and the editor opens over it. Link
 * mode decodes a batch from the fragment, which never reaches the server, and shows the same
 * checklist read-only. Both render the same checklist from one {@link Batch}. No WASM: only names
 * and grams.
 */
export function MakeRecipeView() {
  const [state, setState] = useState<ViewState>({ status: "decoding" });
  const { savedRecipes, savedBatches, savedBatchesLoaded, refreshUserBatches } =
    useSessionResources();
  const { status: sessionStatus } = useSession();
  const signedIn = sessionStatus === "authenticated";

  /** Why the last batch action was refused; cleared as the next one starts. */
  const [actionError, setActionError] = useState<DataError | undefined>(undefined);

  /** Run a batch action, surfacing its refusal. Reports success; follow-up is the caller's. */
  const runAction = async (action: () => Promise<Result<unknown>>): Promise<boolean> => {
    setActionError(undefined);
    const result = await action();
    if (!result.ok) setActionError(result.error);
    return result.ok;
  };

  const [selection, setSelection] = usePersistedState<BatchSelection>(
    STORAGE_KEYS.makeRecipeBatch,
    makeEmptySelection(),
    { isValid: isInlineSelection },
  );
  const [batchQuery, setBatchQuery] = useRetainedState<string>(
    leafKey(STORAGE_KEYS.makeRecipeBatch, "query"),
    "",
  );
  const favouritesFilterState = useFavouritesFilterState(STORAGE_KEYS.makeRecipeBatch);
  const isNarrow = useIsNarrow();
  const [batchTab, setBatchTab] = useRetainedState<BatchTab>(
    leafKey(STORAGE_KEYS.makeRecipeBatch, "tab"),
    BatchTab.Checklist,
  );
  /** The editor, which on a phone opens over the saved-batch list. */
  const editorLayer = useHistoryLayer("batch-editor");
  const [favouritesOnly] = favouritesFilterState;

  // Read the fragment on mount and whenever it changes; an absent fragment means owner mode
  useEffect(() => {
    let cancelled = false;
    const decode = async () => {
      const encoded = window.location.hash.slice(1);
      let next: ViewState;
      if (encoded === "") {
        next = { status: "owner" };
      } else {
        try {
          next = { status: "link", batch: makeBatchFromPayload(await decodeBatchPayload(encoded)) };
        } catch (err) {
          console.error("make-recipe: decoding failed:", err);
          const message =
            err instanceof BatchError ? err.message : BATCH_ERROR_MESSAGES[BatchErrorKind.Invalid];
          next = { status: "error", message };
        }
      }
      if (!cancelled) setState(next);
    };
    void decode();
    const onHashChange = () => void decode();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  const sources: AddableRecipe[] = useMemo(
    () => [...readCalculatorSources(), ...readSavedSources(savedRecipes)],
    [savedRecipes],
  );

  const ownerBatch = useMemo(() => makeBatchFromSelection(selection), [selection]);

  const batch = state.status === "link" ? state.batch : ownerBatch;

  // Whether a bound draft can be compared yet: before the saved batches arrive, its saved copy
  // looks missing, which would read as unsaved changes on every reload.
  const boundStateKnown = selection.savedBatchId !== undefined && savedBatchesLoaded;

  // A bound batch that has diverged from its saved copy — the Save control flags it amber.
  const batchDirty =
    boundStateKnown && batchHasUnsavedChanges(ownerBatch, selection.savedBatchId, savedBatches);

  /**
   * Whether the working draft may be replaced: true when nothing would be lost, else the user's
   * answer. Unsaved work is an unbound draft with any content, or a bound one edited since it was
   * loaded. Before the saved batches arrive a bound draft with content counts, to be safe.
   */
  const confirmDiscard = (next: string): boolean =>
    !batchHasUnsavedChanges(ownerBatch, selection.savedBatchId, savedBatches) ||
    window.confirm(`Discard unsaved changes and ${next}?`);

  /** On a phone, open the editor over the list: on the checklist, or on Setup without recipes. */
  const openEditor = ({ items }: BatchSelection) => {
    if (!isNarrow) return;
    setBatchTab(items.length > 0 ? BatchTab.Checklist : BatchTab.Setup);
    editorLayer.open();
  };

  /** Discard the working selection and start an empty batch, confirming first if work is lost. */
  const handleNewBatch = () => {
    if (!confirmDiscard("start a new batch")) return;
    const next = makeEmptySelection();
    setSelection(next);
    openEditor(next);
  };

  /**
   * Seed the working draft from a saved batch, binding it for update-in-place on the next save.
   * Confirms first like {@link handleNewBatch}, since loading replaces the draft just the same.
   */
  const loadBatch = (saved: SavedBatchJson) => {
    if (!confirmDiscard(`open "${saved.title || "Untitled batch"}"`)) return;
    const next = selectionFromSavedBatch(saved);
    setSelection(next);
    openEditor(next);
  };

  /** Delete the saved batch being edited; unbind the draft but keep its rows for re-saving. */
  const deleteBatch = async () => {
    const id = selection.savedBatchId;
    verify(signedIn && id !== undefined, "deleteBatch invoked without a bound saved batch");

    if (!(await runAction(() => deleteUserBatch(id)))) return;

    setSelection((prev) => ({ ...prev, savedBatchId: undefined }));
    await refreshUserBatches();
  };

  /** The saved batch the draft is bound to, if any; the star reads and writes its row. */
  const boundBatch = savedBatches.find((b) => b.id === selection.savedBatchId);

  /**
   * Star or clear the star on the bound batch. Never routed through a save, which would replace the
   * whole batch from the editor's copy and could clear a star set since it was loaded.
   */
  const toggleBatchFavourite = async (favourite: boolean) => {
    verify(
      signedIn && boundBatch !== undefined,
      "toggleBatchFavourite invoked without a bound saved batch",
    );

    await runAction(() => setUserBatchFavourite(boundBatch.id, favourite));
    await refreshUserBatches();
  };

  /** Whether a phone shows the bound batch above the list, which then holds only the others. */
  const listsOthers = isNarrow && boundBatch !== undefined;

  const listedBatches = useMemo(
    () => (listsOthers ? savedBatches.filter((b) => b !== boundBatch) : savedBatches),
    [savedBatches, boundBatch, listsOthers],
  );

  const filteredBatches = useMemo(() => {
    const q = batchQuery.trim().toLowerCase();
    const starred = favouritesOnly ? listedBatches.filter((b) => b.favourite) : listedBatches;
    return q === "" ? starred : starred.filter((b) => batchMatchesQuery(b, q));
  }, [listedBatches, batchQuery, favouritesOnly]);

  /** Why the saved-batch list is empty, claiming nothing until the session and batches are known */
  const emptyListMessage = (): string => {
    // Not `!signedIn`: that would flash this prompt at a signed-in user while the session loads.
    if (sessionStatus === "unauthenticated") return "Sign in to save batches and load them here.";
    if (!savedBatchesLoaded) return "Loading saved batches…";
    if (favouritesOnly && savedBatches.length > 0)
      return listsOthers
        ? "No other favourite batches."
        : "No favourite batches. Star one to find it here.";
    if (batchQuery.trim() !== "")
      return `No ${listsOthers ? "other " : ""}batches match your search.`;
    return listsOthers
      ? "No other saved batches."
      : "No saved batches yet. Save the current one to start.";
  };

  // Owner and recipient derive one key from the weighing content; progress stays per device.
  const checklistKey = useMemo(() => batchChecklistKey(batch), [batch]);
  const [checked, toggle] = useChecklistState(checklistKey);

  // Record use on batch change, not on every toggle, so eviction runs once per checklist
  useEffect(() => {
    if (batch.recipes.length > 0) touchChecklist(checklistKey);
  }, [checklistKey, batch.recipes.length]);

  if (state.status === "decoding") {
    return <p className="text-secondary p-4 text-sm">Loading checklist…</p>;
  }
  if (state.status === "error") return <BatchErrorNotice message={state.message} />;

  const { done, total } = checklistProgress(batch, checked);

  const progress = total > 0 ? `${String(done)} of ${String(total)} weighed` : undefined;

  const progressTag = progress && (
    <span className="text-secondary text-xs tabular-nums" data-testid="batch-progress">
      {progress}
    </span>
  );

  const iconSize = DETAIL_PANEL_ACTION_ICON_SIZE;

  // Link mode: a read-only checklist for a recipient, decoded from the fragment.
  if (state.status === "link") {
    return (
      <div
        className="page-gutters page-margins mx-auto flex max-w-3xl flex-col gap-4"
        data-testid="make-recipe-view"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-primary text-base font-semibold">
            {batch.title || "Weighing checklist"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="meta-tag">{batch.date}</span>
            <span className="meta-tag">shared checklist</span>
            {progressTag}
          </div>
        </div>
        <BatchLegend recipes={batch.recipes} />
        {batch.notes !== undefined && <RecipeComments text={batch.notes} />}
        <BatchChecklist batch={batch} checked={checked} onToggle={toggle} />
      </div>
    );
  }

  // Owner mode: a saved-batch list beside the editor for the working draft.
  const editor = (
    <div className="search-detail-panel" data-testid="batch-editor">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <SaveStatusDot bound={boundStateKnown} dirty={batchDirty} testId="batch-status-dot" />
            <h2 className="text-primary text-base font-semibold">
              {batch.title || "Weighing checklist"}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="meta-tag">{batch.date}</span>
            {progressTag}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <SaveBatchAction
            batch={batch}
            signedIn={signedIn}
            savedBatchId={selection.savedBatchId}
            dirty={batchDirty}
            onSaved={(batchId) => {
              setSelection((prev) => ({ ...prev, savedBatchId: batchId }));
              void refreshUserBatches();
            }}
          />
          {boundBatch && signedIn && (
            <FavouriteToggle
              favourite={!!boundBatch.favourite}
              onChange={toggleBatchFavourite}
              label="batch"
              iconSize={iconSize}
            />
          )}
          <ShareBatchAction batch={batch} />
          {selection.savedBatchId !== undefined && signedIn && (
            <DeleteAction
              onDelete={deleteBatch}
              confirmText={`Delete the batch "${boundBatch?.title || "Untitled batch"}"? This can't be undone.`}
              label="Delete batch"
              iconSize={iconSize}
              testId="delete-batch-button"
            />
          )}
        </div>
      </div>
      <ActionError error={actionError} messages={DATA_ERROR_MESSAGES} />
      <BatchEditorBody
        selection={selection}
        batch={ownerBatch}
        sources={sources}
        onChange={setSelection}
        checked={checked}
        onToggle={toggle}
        tab={batchTab}
        onTabChange={setBatchTab}
      />
    </div>
  );

  return (
    <div className="page-gutters page-margins mx-auto max-w-5xl" data-testid="make-recipe-view">
      <ListDetailShell
        query={batchQuery}
        onQueryChange={setBatchQuery}
        searchPlaceholder="Search saved batches…"
        toolbarRight={
          <FavouritesFilter favouritesFilterState={favouritesFilterState} iconSize={iconSize} />
        }
        listHeader={
          <>
            {isNarrow && (
              <CurrentBatch
                batch={batch}
                favourite={boundBatch?.favourite}
                titleMark={boundStateKnown && <SaveStatusDot bound dirty={batchDirty} />}
                progress={progress}
                onOpen={() => openEditor(selection)}
              />
            )}
            <button
              type="button"
              onClick={handleNewBatch}
              className="action-button border-brd flex shrink-0 items-center justify-center gap-1.5 px-2 py-1 font-medium max-md:h-10"
              data-testid="new-batch-button"
            >
              <FilePlus2 size={NEW_BATCH_ICON_SIZE} aria-hidden />
              New batch
            </button>
            {signedIn && listedBatches.length > 0 && (
              <ListCount
                shown={filteredBatches.length}
                total={listedBatches.length}
                noun={
                  listsOthers
                    ? ["other saved batch", "other saved batches"]
                    : ["saved batch", "saved batches"]
                }
              />
            )}
          </>
        }
        list={
          <BatchList
            batches={filteredBatches}
            selectedId={selection.savedBatchId}
            onLoad={loadBatch}
            emptyMessage={emptyListMessage()}
          />
        }
        detail={editor}
        detailKey={selection.savedBatchId?.toString()}
        phoneSide={editorLayer.isOpen ? "detail" : "list"}
        phoneDetailBar={
          <div className="flex">
            <PhoneBackButton label="Batches" onClick={editorLayer.close} />
          </div>
        }
      />
    </div>
  );
}
