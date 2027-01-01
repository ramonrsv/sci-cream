"use client";

import { type Dispatch, type SetStateAction } from "react";
import { X, ListFilter, Settings, RotateCcw } from "lucide-react";

import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { leafKey } from "@/lib/storage-keys";
import { verifyDefined } from "@/lib/util";

import { COMPONENT_ACTION_ICON_SIZE, SELECT_ICON_SIZE } from "@/lib/styles/sizes";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";

import { Select, type SelectOption } from "@/app/_elements/selects/select";

/** Controls which subset of keys is shown in composition/property tables and charts */
export enum KeyFilter {
  /// Automatically determine which keys to show based on internal heuristics
  Auto = "Auto",
  /// Show only keys with a non-zero, finite value (excludes zero, NaN, and +/-INF)
  Active = "Active",
  /// Show all keys regardless of value
  All = "All",
  /// Show only keys that the mix's profile gives a range
  Ranged = "Ranged",
  /// Show only keys that the user has manually selected
  Custom = "Custom",
}

/**
 * Return the subset of keys that should be displayed, based on the active `KeyFilter`.
 *
 * - `All` — every key returned by `getKeys`
 * - `Auto` — keys passing `autoHeuristic`; throws without one
 * - `Active` — keys for which `isKeyEmpty` returns `false`
 * - `Ranged` — keys passing `isKeyRanged`; throws without one
 * - `Custom` — only keys present in `selectedKeysState`
 */
export function getEnabledKeys<Key>(
  keyFilterState: KeyFilter,
  selectedKeysState: Set<Key>,
  getKeys: () => Key[],
  isKeyEmpty: (key: Key) => boolean,
  autoHeuristic?: (key: Key) => boolean,
  isKeyRanged?: (key: Key) => boolean,
): Key[] {
  /** Returns `true` when the given key is in the current custom selection */
  const isKeySelected = (key: Key) => {
    return selectedKeysState.has(key);
  };

  switch (keyFilterState) {
    case KeyFilter.All:
      return getKeys();
    case KeyFilter.Auto:
      verifyDefined(autoHeuristic, "KeyFilter.Auto requires an autoHeuristic");
      return getKeys().filter((key) => autoHeuristic(key));
    case KeyFilter.Active:
      return getKeys().filter((key) => !isKeyEmpty(key));
    case KeyFilter.Ranged:
      verifyDefined(isKeyRanged, "KeyFilter.Ranged requires an isKeyRanged");
      return getKeys().filter((key) => isKeyRanged(key));
    case KeyFilter.Custom:
      return getKeys().filter((key) => isKeySelected(key));
  }
}

/**
 * Persisted `{ keyFilterState, selectedKeysState, supportedKeyFilters }` for a {@link KeyFilter}.
 *
 * `supportedKeyFilters` constrains which `KeyFilter` values are valid for this site — stored values
 * outside that list are rejected and fall back to `defaultFilter`. Defaults to all `KeyFilter`
 * values when omitted. `defaultFilter` is typed as `Filters[number]` (a compile-time error if it
 * is not in `supportedKeyFilters`), and defaults to the first supported filter.
 *
 * When `persistKey` is `undefined`, both states fall back to plain `useState`.
 * Stored leaf keys: `${persistKey}:filter` and `${persistKey}:selected`.
 *
 * The `isValid` callback rejects stored key sets whose members are no longer in `getKeys()`, so a
 * changed WASM key universe always falls back gracefully to `defaultSelected`.
 */
export function useKeyFilterState<Key, const Filters extends [KeyFilter, ...KeyFilter[]]>(
  persistKey: string | undefined,
  {
    defaultSelected,
    getKeys,
    supportedKeyFilters = Object.values(KeyFilter) as unknown as Filters,
    defaultFilter = supportedKeyFilters[0],
  }: {
    defaultSelected: Set<Key>;
    getKeys: () => Key[];
    supportedKeyFilters?: Filters;
    defaultFilter?: Filters[number];
  },
): {
  keyFilterState: [KeyFilter, Dispatch<SetStateAction<KeyFilter>>];
  selectedKeysState: [Set<Key>, Dispatch<SetStateAction<Set<Key>>>];
  supportedKeyFilters: Filters;
} {
  const keyFilterState = usePersistedState<KeyFilter>(
    leafKey(persistKey, "filter"),
    defaultFilter,
    { isValid: (v) => (supportedKeyFilters as KeyFilter[]).includes(v) },
  );

  const selectedKeysState = usePersistedState<Set<Key>>(
    leafKey(persistKey, "selected"),
    defaultSelected,
    {
      serialize: (set) => Array.from(set),
      deserialize: (raw) => new Set(Array.isArray(raw) ? (raw as Key[]) : []),
      isValid: (set) => {
        const validKeys = new Set(getKeys());
        return [...set].every((k) => validKeys.has(k));
      },
    },
  );

  return { keyFilterState, selectedKeysState, supportedKeyFilters };
}

/**
 * Name of the {@link KeyFilterSelect} control, for its accessible name and tooltip. Says
 * "properties" like the customize popup below, though the control is generic over key type.
 */
const KEY_FILTER_LABEL = "Properties shown";

/** {@link KeyFilterSelect}'s `autoHeuristic`: required where `Filters` has `Auto`, else refused */
type AutoHeuristicProp<
  Key,
  Filters extends readonly KeyFilter[],
> = KeyFilter.Auto extends Filters[number]
  ? {
      /** Same heuristic the `Auto` filter uses, and the reset target */
      autoHeuristic: (key: Key) => boolean;
    }
  : { autoHeuristic?: never };

/**
 * Select element for choosing a `KeyFilter` mode, with an optional settings popup for `Custom`.
 *
 * `supportedKeyFilters` defaults to all `KeyFilter` values. `autoHeuristic` is a compile-time
 * error to omit where they include `Auto`, and to pass where they don't.
 */
export function KeyFilterSelect<Key, const Filters extends readonly KeyFilter[] = KeyFilter[]>({
  supportedKeyFilters = Object.values(KeyFilter) as unknown as Filters,
  keyFilterState,
  selectedKeysState,
  getKeys,
  defaultSelected,
  autoHeuristic,
  key_as_med_str,
  orderKeys,
}: {
  supportedKeyFilters?: Filters;
  keyFilterState: [KeyFilter, React.Dispatch<React.SetStateAction<KeyFilter>>];
  selectedKeysState: [Set<Key>, React.Dispatch<React.SetStateAction<Set<Key>>>];
  getKeys: () => Key[];
  /** Selection the reset falls back to where `Auto` is not a supported filter */
  defaultSelected: Set<Key>;
  key_as_med_str: (key: Key) => string;
  /**
   * Optional reordering of the customize list into hierarchy order, indenting members by `depth`
   * and emphasizing roll-ups. When absent, the list renders flat in `getKeys` order.
   */
  orderKeys?: (keys: Key[]) => { key: Key; depth: number; isRollup: boolean }[];
} & AutoHeuristicProp<Key, Filters>) {
  const [keyFilter, setKeyFilter] = keyFilterState;
  const [selectedKeys, setSelectedKeys] = selectedKeysState;
  const allKeysSelected = getKeys().every((key) => selectedKeys.has(key));

  /** Returns `true` when the given key is in the current custom selection */
  const isKeySelected = (key: Key) => {
    return selectedKeys.has(key);
  };

  /** Toggle a single key in/out of the custom selection */
  const updateSelectedKey = (key: Key) => {
    const newSet = new Set(selectedKeys);
    if (newSet.has(key)) {
      newSet.delete(key);
    } else {
      newSet.add(key);
    }
    setSelectedKeys(newSet);
  };

  /** Toggle "All Properties" checkbox: selects all keys when enabling, clears all when disabling */
  const updateAllKeysSelected = () => {
    setSelectedKeys(allKeysSelected ? new Set() : new Set(getKeys()));
  };

  /** Keys the `Auto` filter would show, or `defaultSelected` where `Auto` is unsupported */
  const getResetKeys = () => {
    return supportedKeyFilters.includes(KeyFilter.Auto)
      ? new Set(getKeys().filter((key) => autoHeuristic!(key)))
      : new Set(defaultSelected);
  };

  const resetKeys = getResetKeys();
  const isReset = resetKeys.size === selectedKeys.size && [...resetKeys].every(isKeySelected);

  const options: SelectOption<KeyFilter>[] = supportedKeyFilters.map((kf) => ({
    value: kf,
    label: kf,
  }));

  return (
    <div id="key-filter-select">
      <div className="flex items-center">
        <Select
          value={keyFilter}
          onChange={setKeyFilter}
          options={options}
          icon={<ListFilter size={SELECT_ICON_SIZE} />}
          ariaLabel={KEY_FILTER_LABEL}
          title={`${KEY_FILTER_LABEL} (${keyFilter})`}
        />
        {keyFilter === KeyFilter.Custom && (
          <Popover>
            <PopoverButton
              id="customize-keys-button"
              className="action-button ml-0.5 px-0.5 py-0.5"
              title="Customize properties"
            >
              <Settings size={COMPONENT_ACTION_ICON_SIZE - 5} />
            </PopoverButton>
            <PopupPanel
              anchor={{ to: "right start", gap: 5, padding: 5 }}
              className="h-100 w-fit overflow-x-auto pr-2 pl-1 whitespace-nowrap"
            >
              {({ close }) => (
                <>
                  <button
                    data-testid="key-filter-close"
                    className="action-button sticky top-0 z-10 float-right -mr-1 p-px"
                    onClick={() => close()}
                  >
                    <X size={COMPONENT_ACTION_ICON_SIZE} />
                  </button>
                  <button
                    data-testid="key-filter-reset"
                    className="action-button sticky top-0 z-10 float-right mr-0.5 p-0.75"
                    title="Reset to default properties"
                    disabled={isReset}
                    onClick={() => setSelectedKeys(resetKeys)}
                  >
                    <RotateCcw size={COMPONENT_ACTION_ICON_SIZE - 3} />
                  </button>
                  <ul className="bg-inherit">
                    <li
                      key="All"
                      className="border-brd sticky top-0 min-w-33 border-b bg-inherit py-0.5 font-semibold"
                    >
                      <input
                        id="all-properties-checkbox"
                        type="checkbox"
                        checked={allKeysSelected}
                        onChange={updateAllKeysSelected}
                      />
                      {" All Properties"}
                    </li>
                    {(orderKeys
                      ? orderKeys(getKeys())
                      : getKeys().map((key) => ({ key, depth: 0, isRollup: false }))
                    ).map(({ key, depth, isRollup }, i) => (
                      <li
                        key={`${String(key)}-${i}`}
                        className={isRollup ? "font-semibold" : undefined}
                        style={depth > 0 ? { paddingLeft: `${depth * 0.75}rem` } : undefined}
                      >
                        <input
                          type="checkbox"
                          checked={isKeySelected(key)}
                          onChange={() => updateSelectedKey(key)}
                        />
                        {" " + key_as_med_str(key)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </PopupPanel>
          </Popover>
        )}
      </div>
    </div>
  );
}
