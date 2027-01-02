"use client";

import { ReactNode, useCallback, useEffect, useMemo, useRef } from "react";

import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { leafKey } from "@/lib/storage-keys";
import { useHistoryLayer } from "@/lib/hooks/use-history-layer";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { ListCount } from "@/app/_elements/list-count";
import { ListDetailShell } from "@/app/_elements/list-detail-shell";
import { type AdjacentEntry, PhoneEntryBar } from "@/app/_elements/phone-bar";
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from "@/app/_elements/selects/segmented-toggle";

/** Sources of entries displayed by an {@link EntitySearch}, including `All` */
export enum EntitySource {
  All = "all",
  Embedded = "embedded",
  Saved = "saved",
}

/** An entry tagged with its source (Embedded or Saved), used for source filtering and badging */
export type Tagged<E> = E & { _source: EntitySource.Embedded | EntitySource.Saved };

/** Get a stable key for an entry, including source, for React list keys and selection equality */
export function getTaggedEntryKey<E>(entry: Tagged<E>, getId: (e: E) => string) {
  return `${entry._source}:${getId(entry)}`;
}

/**
 * Merge, tag, and filter entries by source, a free-text query, and any consumer-specific filters.
 *
 * `matchesQuery` is invoked with a lowercased query and is expected to do case-insensitive matching
 * against whatever fields are meaningful for the entity (e.g. name, author, category).
 * `matchesFilters`, where given, narrows further on entity-specific state the shell knows nothing
 * about (e.g. a recipe's favourite or rating), and applies whether or not a query is typed.
 */
export function filterTaggedEntries<E>(
  embeddedEntries: E[],
  savedEntries: E[],
  source: EntitySource,
  query: string,
  matchesQuery: (e: E, q: string) => boolean,
  matchesFilters?: (e: Tagged<E>) => boolean,
): Tagged<E>[] {
  const all: Tagged<E>[] = [
    ...embeddedEntries.map((e): Tagged<E> => ({ ...e, _source: EntitySource.Embedded })),
    ...savedEntries.map((e): Tagged<E> => ({ ...e, _source: EntitySource.Saved })),
  ];

  const bySource = source === EntitySource.All ? all : all.filter((e) => e._source === source);
  const pool = matchesFilters ? bySource.filter((e) => matchesFilters(e)) : bySource;

  if (!query.trim()) return pool;
  const q = query.toLowerCase();
  return pool.filter((e) => matchesQuery(e, q));
}

/** Props for {@link EntitySearch} */
export interface EntitySearchProps<E> {
  /** Read-only built-in entries (e.g. embedded data); keep its identity across renders */
  embeddedEntries: E[];
  /** User-owned entries; keep its identity across renders */
  savedEntries: E[];
  /** Whether {@link savedEntries} are yet to load, so an empty list may not stay empty */
  savedEntriesPending?: boolean;
  /** Per-entry id, stable across data refreshes, for React keys (with `_source`) and selection */
  getId: (e: E) => string;
  /** Display name shown as the list-item title; defaults to `getId` */
  getDisplayName?: (e: E) => string;
  /** Case-insensitive query match predicate, `q` lowercased; keep its identity across renders */
  matchesQuery: (e: E, q: string) => boolean;
  /**
   * Extra predicate for filters the shell does not model;
   * pair with {@link toolbarExtra}, and keep the predicate's identity across renders.
   */
  matchesFilters?: (e: Tagged<E>) => boolean;
  /** Optional controls rendered left of the source tabs, for filters the consumer owns */
  toolbarExtra?: ReactNode;
  /**
   * Optional row under the search bar, for filters the consumer owns, such as category chips.
   * Given the entries passing the source and query but not {@link matchesFilters}, for counts.
   */
  renderFilterRow?: (matching: Tagged<E>[]) => ReactNode;
  /** Optional placeholder text for the search input */
  searchPlaceholder?: string;
  /** Optional name for the list, on a phone's button back to it from an open entry */
  listLabel?: string;
  /** Optional text shown in the right panel when no entry is selected */
  emptyDetailText?: string;
  /** Optional text shown in the list when no entries match the current query/source */
  emptyResultsText?: string;
  /** Optional text shown in place of {@link emptyResultsText} while saved entries may yet match */
  loadingResultsText?: string;
  /** Optional second-line content under each list-item title (e.g. author, category) */
  renderListItemSubtitle?: (e: Tagged<E>) => ReactNode;
  /**
   * Renders the entire content of the detail panel — header, body, actions, comments. EntitySearch
   * owns the outer container and the empty state; everything inside is the consumer's. Compose with
   * the atoms in `@/app/_components/detail-panel` (DetailPanelHeader, LoadAction, DeleteAction,
   * EditableComments) for a consistent look across entity types.
   */
  renderDetailPanel: (e: Tagged<E>) => ReactNode;
  /**
   * Optional identifier for this search: the root of the keys that persist its source filter
   * (`localStorage`) and retain its query and selected entry across navigation (in memory), so
   * without one none is kept. Also the `id` of the outermost wrapper, for tests/CSS targeting.
   */
  id?: string;
}

/**
 * Generic searchable two-column list/detail shell. Owns the search input, source-filter tabs, the
 * count heading the list, list selection, and the detail-panel container; the consumer renders the
 * panel content via {@link EntitySearchProps.renderDetailPanel} (typically composing the atoms in
 * `detail-panel.tsx`)
 *
 * The entry lists, `matchesQuery`, and `matchesFilters` key the filtered list's memo, so pass ones
 * that keep their identity across renders: module-level functions, or `useMemo` and `useCallback`
 * results. New ones each render cost a re-filter, not correctness.
 *
 * On a phone the list fills the screen, and a tapped entry opens over it until the user goes back.
 *
 * Used by {@link RecipeSearch} and {@link IngredientSearch}.
 */
export function EntitySearch<E>({
  embeddedEntries,
  savedEntries,
  savedEntriesPending = false,
  getId,
  getDisplayName = getId,
  matchesQuery,
  matchesFilters,
  toolbarExtra,
  renderFilterRow,
  searchPlaceholder = "Search…",
  listLabel = "List",
  emptyDetailText = "Select an entry to see details",
  emptyResultsText = "No entries found.",
  loadingResultsText = "Loading saved entries…",
  renderListItemSubtitle,
  renderDetailPanel,
  id,
}: EntitySearchProps<E>) {
  const [query, setQuery] = useRetainedState<string>(leafKey(id, "query"), "");
  const [source, setSource] = usePersistedState<EntitySource>(
    leafKey(id, "source"),
    EntitySource.All,
    { isValid: (v) => Object.values(EntitySource).includes(v) },
  );
  const [selectedEntryKey, setSelectedEntryKey] = useRetainedState<string | null>(
    leafKey(id, "entry"),
    null,
  );
  const isNarrow = useIsNarrow();
  const entryLayer = useHistoryLayer(id ?? "entry");
  const { close: closeEntryLayer } = entryLayer;
  const getEntryKey = useCallback((entry: Tagged<E>) => getTaggedEntryKey(entry, getId), [getId]);

  // Filtered in two steps, so a filter row can count what the consumer's filters would let through
  const matching = useMemo(
    () => filterTaggedEntries(embeddedEntries, savedEntries, source, query, matchesQuery),
    [embeddedEntries, savedEntries, source, query, matchesQuery],
  );
  const filtered = useMemo(
    () => (matchesFilters ? matching.filter((e) => matchesFilters(e)) : matching),
    [matching, matchesFilters],
  );

  const savedShown = filtered.filter((e) => e._source === EntitySource.Saved).length;

  // Looked up every render so it stays consistent with deleted entries/versions, updates, etc.
  const selectedEntry =
    selectedEntryKey === null
      ? null
      : (filtered.find((e) => getEntryKey(e) === selectedEntryKey) ?? null);

  // Once the open entry is gone, deleted or filtered out, go back to the list as Back would, or
  // the next Back would seem to do nothing. One yet to load, on a return to the page, stays open.
  const hasSelectedEntry = selectedEntry !== null;
  const hadSelectedEntryRef = useRef(false);
  useEffect(() => {
    if (hadSelectedEntryRef.current && !hasSelectedEntry) closeEntryLayer();
    hadSelectedEntryRef.current = hasSelectedEntry;
  }, [hasSelectedEntry, closeEntryLayer]);

  const sourceOptions: SegmentedToggleOption<EntitySource>[] = [
    { value: EntitySource.All, label: "All" },
    { value: EntitySource.Embedded, label: "Built-in" },
    { value: EntitySource.Saved, label: "Saved" },
  ];

  /** Select an entry, which on a phone opens it over the list. */
  const selectEntry = (entry: Tagged<E>) => {
    setSelectedEntryKey(getEntryKey(entry));
    if (isNarrow) entryLayer.open();
  };

  /** The entry `offset` places from the selected one in the list as filtered, if there is one. */
  const adjacentEntry = (offset: number): AdjacentEntry | undefined => {
    if (selectedEntry === null) return undefined;
    const entry = filtered[filtered.indexOf(selectedEntry) + offset];
    return entry && { name: getDisplayName(entry), onOpen: () => selectEntry(entry) };
  };

  const isSelected = (entry: Tagged<E>) =>
    selectedEntry !== null && getEntryKey(entry) === getEntryKey(selectedEntry);

  const sourceFilter = (
    <div className="flex items-center gap-2">
      {toolbarExtra}
      <SegmentedToggle
        value={source}
        onChange={setSource}
        options={sourceOptions}
        ariaLabel="Source"
        surface="raised"
        testId="source-toggle"
      />
    </div>
  );

  // Saved entries never show under Built-in, so an empty list there is final
  const mayStillFill = savedEntriesPending && source !== EntitySource.Embedded;

  const list =
    filtered.length === 0 ? (
      <p className="text-secondary text-sm">
        {mayStillFill ? loadingResultsText : emptyResultsText}
      </p>
    ) : (
      filtered.map((entry) => (
        <button
          key={getEntryKey(entry)}
          onClick={() => selectEntry(entry)}
          aria-current={isSelected(entry) ? "true" : undefined}
          className={`search-list-item ${isSelected(entry) ? "search-list-item-active" : ""}`}
        >
          <span className="text-primary block truncate text-sm font-medium">
            {getDisplayName(entry)}
          </span>
          {renderListItemSubtitle?.(entry)}
        </button>
      ))
    );

  const detail =
    selectedEntry === null ? (
      <div className="search-empty">{emptyDetailText}</div>
    ) : (
      <div className="search-detail-panel" data-testid="search-detail-panel">
        {renderDetailPanel(selectedEntry)}
      </div>
    );

  return (
    <ListDetailShell
      id={id}
      query={query}
      onQueryChange={setQuery}
      searchPlaceholder={searchPlaceholder}
      toolbarRight={sourceFilter}
      toolbarBelow={renderFilterRow?.(matching)}
      listHeader={
        <ListCount
          shown={filtered.length}
          total={embeddedEntries.length + savedEntries.length}
          detail={`${filtered.length - savedShown} built-in, ${savedShown} saved`}
        />
      }
      list={list}
      detail={detail}
      detailKey={selectedEntryKey ?? undefined}
      // An open entry can be gone, deleted or after a reload, which leaves the list to show
      phoneSide={entryLayer.isOpen && selectedEntry !== null ? "detail" : "list"}
      phoneDetailBar={
        <PhoneEntryBar
          listLabel={listLabel}
          onBack={entryLayer.close}
          previous={adjacentEntry(-1)}
          next={adjacentEntry(1)}
        />
      }
    />
  );
}
