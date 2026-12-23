"use client";

import { ReactNode } from "react";

import { PanelHeader } from "@/app/_elements/panel-header";
import { CategoryBar, compKeyCategory } from "@/app/_elements/category-dot";
import { ShareLine } from "@/app/_elements/share-bar";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";

import { applyQtyToggleAndFormat } from "@/lib/comp-value-format";
import { getCompKeys } from "@/app/_elements/tables/composition-breakdown";
import { groupEnabledCompKeys } from "@/lib/sci-cream/sci-cream";
import { useOrderKeys } from "@/lib/group-by";
import { TABLE_VALUE_CELL_W } from "@/lib/styles/sizes";
import { STATE_VAL } from "@/lib/util";

import { CompKey, Composition, comp_key_as_med_str } from "@workspace/sci-cream";

/**
 * Bare presentational table showing the composition values of a single ingredient.
 *
 * Rows are the provided `compKeys`, values are read from `composition` via `Composition.get` and
 * displayed as g/100g of ingredient. The caller owns key filtering and any scroll/size chrome; it
 * puts the table in an `@container` as wide as the table, for the share lines.
 *
 * It is an open list: no lines between rows, and the column header over one rule. Grouped, the
 * header sits left over the names, and a roll-up row with a category, such as milk solids, shows
 * its share of the ingredient as a {@link ShareLine} under it. The value column grows into width
 * the names don't need, up to {@link TABLE_VALUE_CELL_W}.
 */
export function CompositionTable({
  composition,
  compKeys,
  rowMeta,
}: {
  composition: Composition;
  compKeys: CompKey[];
  /**
   * Optional per-row hierarchy metadata, parallel to `compKeys`. When present, labels indent by
   * `depth`, roll-up rows are emphasized and each label leads with a {@link CategoryBar} in the
   * hue of the category behind it, if any; when absent, rows render flat and centered.
   */
  rowMeta?: ReadonlyArray<{ depth: number; isRollup: boolean }>;
}) {
  const formattedCell = (compKey: CompKey) => {
    return applyQtyToggleAndFormat(
      composition.get(compKey),
      undefined,
      undefined,
      QtyToggle.Composition,
      true,
    );
  };

  /** Class + style for a property label cell, indenting/emphasizing grouped rows when grouped. */
  const labelCell = (meta: { depth: number; isRollup: boolean } | undefined) => {
    if (meta === undefined) {
      return { className: "list-cell px-1.25 text-center font-semibold", style: undefined };
    }
    return {
      className: "list-cell relative pr-1.25 text-left font-semibold",
      style: {
        paddingLeft: `${meta.depth * 1 + 0.75}rem`,
        fontWeight: meta.isRollup ? undefined : "normal",
      },
    };
  };

  return (
    <table className="w-full border-separate border-spacing-0">
      <thead className="table-sticky-head">
        <tr className="h-7">
          <th
            className={`list-head border-b ${rowMeta === undefined ? "px-1.25" : "px-3 text-left"}`}
          >
            Property
          </th>
          <th className="list-head border-b px-1.25 text-center">g / 100g</th>
        </tr>
      </thead>
      <tbody>
        {compKeys.map((compKey, i) => {
          const { className, style } = labelCell(rowMeta?.[i]);
          const category = rowMeta?.[i]?.isRollup ? compKeyCategory(compKey) : undefined;
          return (
            <tr key={`${String(compKey)}-${i}`} className="h-6.5">
              <td className={className} style={style}>
                {rowMeta === undefined ? (
                  comp_key_as_med_str(compKey)
                ) : (
                  <div className="flex items-center gap-2">
                    <CategoryBar category={compKeyCategory(compKey)} />
                    {comp_key_as_med_str(compKey)}
                  </div>
                )}
                {category && composition.get(compKey) > 0 ? (
                  <ShareLine
                    fraction={composition.get(compKey) / 100}
                    color={getCssColor(ingredientColor(category))}
                    className="bottom-px"
                  />
                ) : null}
              </td>
              <td className={`list-cell comp-val text-txt-sec px-1.25 ${TABLE_VALUE_CELL_W}`}>
                {formattedCell(compKey)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * Composition table under a {@link PanelHeader} named "Composition", owning which values show
 * (`Active` by default) behind the header's gear. Renders a single ingredient's composition values;
 * suitable for ingredient-search detail panels.
 *
 * `toolbarPrefix` leads the header line, for a panel wrapper's drag handle.
 */
export function CompositionView({
  composition,
  toolbarPrefix,
  defaultSelected = new Set(),
  persistKey,
}: {
  composition: Composition;
  toolbarPrefix?: ReactNode;
  defaultSelected?: Set<CompKey>;
  persistKey?: string;
}) {
  const {
    keyFilterState: compsFilterState,
    selectedKeysState: selectedCompsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getCompKeys,
    supportedKeyFilters: [KeyFilter.Active, KeyFilter.All, KeyFilter.Custom],
  });

  const orderKeys = useOrderKeys<CompKey>(groupEnabledCompKeys);

  /** Returns `true` when the composition value for the given key is zero or NaN */
  const isPropEmpty = (compKey: CompKey) => {
    const v = composition.get(compKey);
    return v === 0 || Number.isNaN(v);
  };

  /** Returns the list of composition keys to display, based on the current filter and selection */
  const getEnabledComps = () => {
    return getEnabledKeys(
      compsFilterState[STATE_VAL],
      selectedCompsState[STATE_VAL],
      getCompKeys,
      isPropEmpty,
    );
  };

  const enabledComps = getEnabledComps();
  const orderedComps = orderKeys?.(enabledComps);
  const compKeys = orderedComps ? orderedComps.map((row) => row.key) : enabledComps;
  const rowMeta = orderedComps?.map((row) => ({ depth: row.depth, isRollup: row.isRollup }));

  const settings = (
    <div className="flex items-center gap-2">
      <span className="text-secondary">Properties</span>
      <KeyFilterSelect
        supportedKeyFilters={supportedKeyFilters}
        keyFilterState={compsFilterState}
        selectedKeysState={selectedCompsState}
        getKeys={getCompKeys}
        defaultSelected={defaultSelected}
        key_as_med_str={comp_key_as_med_str}
        orderKeys={orderKeys}
      />
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      <PanelHeader
        title="Composition"
        toolbarPrefix={toolbarPrefix}
        settings={{ content: settings, changed: compsFilterState[STATE_VAL] !== KeyFilter.Active }}
      />
      <div className="@container min-h-0 flex-1 overflow-y-auto whitespace-nowrap">
        <CompositionTable composition={composition} compKeys={compKeys} rowMeta={rowMeta} />
      </div>
    </div>
  );
}
