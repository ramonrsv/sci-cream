"use client";

import { type ReactNode, useState } from "react";
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { Search } from "lucide-react";

import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import {
  SEARCH_PICKER_ICON_SIZE,
  SEARCH_PICKER_LIST_MAX_HEIGHT_PX,
  SEARCH_PICKER_OPTION_HEIGHT_PX,
} from "@/lib/styles/sizes";

/**
 * Rank `items` for the query `q` by their name: an exact name first, then names that start with
 * it, names with a word that does, names that contain it anywhere, and last items whose
 * `otherText` (an alias target, a category, …) contains it. Each group keeps the given order.
 */
export function rankByName<T>(
  items: readonly T[],
  q: string,
  nameOf: (item: T) => string,
  otherText: (item: T) => readonly (string | undefined)[] = () => [],
): T[] {
  const query = q.trim().toLowerCase();
  if (query === "") return [...items];

  const rank = (item: T): number | undefined => {
    const lower = nameOf(item).toLowerCase();
    if (lower === query) return 0;
    if (lower.startsWith(query)) return 1;
    const at = lower.indexOf(query);
    if (at > 0) return /[\s(,/-]/.test(lower[at - 1]) ? 2 : 3;
    if (otherText(item).some((text) => text?.toLowerCase().includes(query))) return 4;
    return undefined;
  };

  const ranked: T[][] = [[], [], [], [], []];
  for (const item of items) {
    const r = rank(item);
    if (r !== undefined) ranked[r].push(item);
  }
  return ranked.flat();
}

/**
 * The keys of the items picked most recently, newest first and at most `max`, kept in
 * `localStorage` under `storageKey`, and a function to record a pick. Every picker reading the same
 * key shares them, so a pick in one shows first in the next.
 */
export function useRecentPicks(storageKey: string, max: number): [string[], (key: string) => void] {
  const [recent, setRecent] = usePersistedState<string[]>(storageKey, [], {
    isValid: (value) => Array.isArray(value) && value.every((v) => typeof v === "string"),
  });

  const recordPick = (key: string) =>
    setRecent((prev) => [key, ...prev.filter((k) => k !== key)].slice(0, max));

  return [recent, recordPick];
}

/**
 * Search list for choosing one of `items`: a query field over a list ranked by `match`. With no
 * query it lists the `recent` keys first, then the rest. `renderOption` draws an option's content.
 * Arrow keys move through the list and Enter picks.
 *
 * Meant to sit in a popup: it focuses its field on mount, and `onPick` is where the caller closes
 * the popup. `placeholder` names the action, e.g. "Add an ingredient…". `testIdPrefix` names the
 * field (`-input`), the list (`-options`) and each option (`-option`, with its key as `data-key`).
 */
export function SearchPicker<T>({
  items,
  keyOf,
  recent,
  match,
  onPick,
  renderOption,
  placeholder,
  emptyMessage,
  testIdPrefix,
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  recent: readonly string[];
  match: (items: readonly T[], query: string) => T[];
  onPick: (item: T) => void;
  renderOption: (item: T) => ReactNode;
  placeholder: string;
  emptyMessage: ReactNode;
  testIdPrefix: string;
}) {
  const [query, setQuery] = useState("");

  const byKey = new Map(items.map((item) => [keyOf(item), item]));
  const recentItems = recent.flatMap((key) => byKey.get(key) ?? []);
  const options =
    query.trim() === ""
      ? [...recentItems, ...items.filter((item) => !recent.includes(keyOf(item)))]
      : match(items, query);

  const label =
    query.trim() !== "" ? "Matches" : recentItems.length > 0 ? "Recent, then all" : "All";

  return (
    <Combobox<T | null>
      value={null}
      onChange={(item) => item !== null && onPick(item)}
      by={(a, b) => a !== null && b !== null && keyOf(a) === keyOf(b)}
      virtual={{ options }}
    >
      <div className="border-brd flex items-center gap-2 border-b px-2.5 py-2">
        <Search size={SEARCH_PICKER_ICON_SIZE} className="text-secondary shrink-0" aria-hidden />
        <ComboboxInput
          autoFocus
          className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          data-testid={`${testIdPrefix}-input`}
        />
      </div>
      <div className="text-secondary px-3 pt-1.5 text-xs font-medium tracking-wide uppercase">
        {label}
      </div>
      {/*
        Virtual: only the options in view are rendered, since rendering all few hundred ingredients
        made the picker slow to open. The list needs its height up front to know how many fit. Keyed
        by the query, so a pasted query activates its first match, not a stale position.
      */}
      <ComboboxOptions
        key={query}
        static
        className="m-1 overflow-y-auto"
        style={{
          height: Math.min(
            options.length * SEARCH_PICKER_OPTION_HEIGHT_PX,
            SEARCH_PICKER_LIST_MAX_HEIGHT_PX,
          ),
        }}
        data-testid={`${testIdPrefix}-options`}
      >
        {({ option: item }: { option: T }) => (
          <ComboboxOption
            value={item}
            className="select-option w-full rounded-md"
            data-testid={`${testIdPrefix}-option`}
            data-key={keyOf(item)}
          >
            {renderOption(item)}
          </ComboboxOption>
        )}
      </ComboboxOptions>
      {options.length === 0 && (
        <div className="text-secondary px-3 py-2 text-sm">{emptyMessage}</div>
      )}
      <div className="border-brd text-secondary border-t px-3 py-1.5 text-xs">
        ↑ ↓ to choose · Enter to pick · Esc to close
      </div>
    </Combobox>
  );
}
