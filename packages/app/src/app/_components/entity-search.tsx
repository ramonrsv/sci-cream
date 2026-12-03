"use client";

import {
  ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";

import type { BuiltInLink } from "@/lib/built-in-link";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { leafKey } from "@/lib/storage-keys";
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { ListDetailShell } from "@/app/_elements/list-detail-shell";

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
 * An entry `keep` accepts stays in its place whatever the source, filters, and query.
 */
export function filterTaggedEntries<E>(
  embeddedEntries: E[],
  savedEntries: E[],
  source: EntitySource,
  query: string,
  matchesQuery: (e: E, q: string) => boolean,
  matchesFilters?: (e: Tagged<E>) => boolean,
  keep?: (e: Tagged<E>) => boolean,
): Tagged<E>[] {
  const all: Tagged<E>[] = [
    ...embeddedEntries.map((e): Tagged<E> => ({ ...e, _source: EntitySource.Embedded })),
    ...savedEntries.map((e): Tagged<E> => ({ ...e, _source: EntitySource.Saved })),
  ];

  const q = query.trim() ? query.toLowerCase() : undefined;
  const passes = (e: Tagged<E>) =>
    (source === EntitySource.All || e._source === source) &&
    (!matchesFilters || matchesFilters(e)) &&
    (q === undefined || matchesQuery(e, q));

  return all.filter((e) => keep?.(e) || passes(e));
}

/** How an {@link EntitySearch} reads a link to one of its embedded entries from the URL. */
export interface EntitySearchLink {
  /** The link the URL's params give, if any. */
  parse: (params: URLSearchParams) => BuiltInLink | undefined;
}

/**
 * Passes the URL's link to `onLink`, then drops its params so Back and Forward can't re-apply it.
 * In a `Suspense` boundary, as Next.js requires of `useSearchParams` on a prerendered page.
 */
function LinkReader({
  parse,
  onLink,
}: {
  parse: (params: URLSearchParams) => BuiltInLink | undefined;
  onLink: (link: BuiltInLink) => void;
}) {
  const params = useSearchParams();
  const handleLink = useEffectEvent(onLink);

  useEffect(() => {
    const link = parse(params);
    if (link === undefined) return;
    handleLink(link);
    window.history.replaceState(null, "", window.location.pathname);
  }, [params, parse]);

  return null;
}

/** Props for {@link EntitySearch} */
export interface EntitySearchProps<E> {
  /** Read-only built-in entries (e.g. embedded data); keep its identity across renders */
  embeddedEntries: E[];
  /** User-owned entries; keep its identity across renders */
  savedEntries: E[];
  /**
   * Identifier per entry, stable across data refreshes; used as React key (with `_source`) and
   * selection equality. Keep the function's identity across renders.
   */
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
  /** Optional placeholder text for the search input */
  searchPlaceholder?: string;
  /** Optional text shown in the right panel when no entry is selected */
  emptyDetailText?: string;
  /** Optional text shown in the list when no entries match the current query/source */
  emptyResultsText?: string;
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
  /**
   * Optional reader of links to embedded entries. A link selects its entry, which stays listed
   * whatever the query and filters until another entry is picked.
   */
  link?: EntitySearchLink;
}

/**
 * Generic searchable two-column list/detail shell. Owns the search input, source-filter tabs,
 * list selection, and the detail-panel container; the consumer renders the panel content via
 * {@link EntitySearchProps.renderDetailPanel} (typically composing the atoms in `detail-panel.tsx`)
 *
 * The entry lists, `getId`, `matchesQuery`, and `matchesFilters` key the filtered list's memo, so
 * pass ones that keep their identity across renders: module-level functions, or `useMemo` and
 * `useCallback` results. New ones each render cost a re-filter, not correctness.
 *
 * Used by {@link RecipeSearch} and {@link IngredientSearch}.
 */
export function EntitySearch<E>({
  embeddedEntries,
  savedEntries,
  getId,
  getDisplayName = getId,
  matchesQuery,
  matchesFilters,
  toolbarExtra,
  searchPlaceholder = "Search…",
  emptyDetailText = "Select an entry to see details",
  emptyResultsText = "No entries found.",
  renderListItemSubtitle,
  renderDetailPanel,
  id,
  link,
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
  /** Whether a link selected the entry, which keeps it listed until another is picked. */
  const [selectedByLink, setSelectedByLink] = useRetainedState<boolean>(
    leafKey(id, "linked"),
    false,
  );
  const linkedKey = selectedByLink ? selectedEntryKey : null;

  /** The notice for a link naming no embedded entry, shown until an entry is selected. */
  const [linkNotFoundText, setLinkNotFoundText] = useState<string | undefined>(undefined);

  const getEntryKey = useCallback((entry: Tagged<E>) => getTaggedEntryKey(entry, getId), [getId]);

  const filtered = useMemo(
    () =>
      filterTaggedEntries(
        embeddedEntries,
        savedEntries,
        source,
        query,
        matchesQuery,
        matchesFilters,
        linkedKey === null ? undefined : (e) => getEntryKey(e) === linkedKey,
      ),
    [
      embeddedEntries,
      savedEntries,
      source,
      query,
      matchesQuery,
      matchesFilters,
      linkedKey,
      getEntryKey,
    ],
  );

  /** Select the entry under `entryKey`, by the user's pick. */
  const selectEntry = (entryKey: string) => {
    setSelectedEntryKey(entryKey);
    setSelectedByLink(false);
    setLinkNotFoundText(undefined);
  };

  /** Select the linked entry, or show the link's notice if no embedded entry matches. */
  const applyLink = (linked: BuiltInLink) => {
    const entry = embeddedEntries.find((e) => getId(e) === linked.id);

    if (entry === undefined) {
      setSelectedEntryKey(null);
      setSelectedByLink(false);
      setLinkNotFoundText(linked.notFoundText);
    } else {
      setSelectedEntryKey(getEntryKey({ ...entry, _source: EntitySource.Embedded }));
      setSelectedByLink(true);
      setLinkNotFoundText(undefined);
    }
  };

  // Looked up every render so it stays consistent with deleted entries/versions, updates, etc.
  const selectedEntry =
    selectedEntryKey === null
      ? null
      : (filtered.find((e) => getEntryKey(e) === selectedEntryKey) ?? null);

  const sourceOptions: { value: EntitySource; label: string }[] = [
    { value: EntitySource.All, label: "All" },
    { value: EntitySource.Embedded, label: "Built-in" },
    { value: EntitySource.Saved, label: "Saved" },
  ];

  const isSelected = (entry: Tagged<E>) =>
    selectedEntry !== null && getEntryKey(entry) === getEntryKey(selectedEntry);

  const sourceFilter = (
    <div className="flex items-center gap-2">
      {toolbarExtra}
      <div className="flex">
        {sourceOptions.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setSource(value)}
            className={`action-button px-2 py-0.5 text-sm ${
              source === value ? "border-brd font-medium" : ""
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  const list =
    filtered.length === 0 ? (
      <p className="text-secondary text-sm">{emptyResultsText}</p>
    ) : (
      filtered.map((entry) => (
        <button
          key={getEntryKey(entry)}
          onClick={() => selectEntry(getEntryKey(entry))}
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
      <div className="search-empty">{linkNotFoundText ?? emptyDetailText}</div>
    ) : (
      <div className="search-detail-panel" data-testid="search-detail-panel">
        {renderDetailPanel(selectedEntry)}
      </div>
    );

  return (
    <>
      {link && (
        <Suspense fallback={null}>
          <LinkReader parse={link.parse} onLink={applyLink} />
        </Suspense>
      )}
      <ListDetailShell
        id={id}
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder={searchPlaceholder}
        toolbarRight={sourceFilter}
        list={list}
        detail={detail}
      />
    </>
  );
}
