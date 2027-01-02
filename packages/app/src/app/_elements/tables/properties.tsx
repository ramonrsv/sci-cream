"use client";

import { Fragment, ReactNode } from "react";

import { CategoryBar, propKeyCategory } from "@/app/_elements/category-dot";
import { PanelHeader } from "@/app/_elements/panel-header";
import { ShareLine } from "@/app/_elements/share-bar";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

import { RecipeSummary, effectiveMixTotal, isRecipeEmpty } from "@/lib/recipe/recipe";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";
import {
  QtyToggle,
  QtyToggleSelect,
  QTY_TOGGLE_CAPTIONS,
  useQtyToggleState,
} from "@/app/_elements/selects/qty-toggle-select";
import {
  DeltaToggle,
  DeltaToggleSelect,
  DELTA_GLYPH,
  useDeltaToggleState,
} from "@/app/_elements/selects/delta-toggle-select";
import { useOrderKeys } from "@/lib/group-by";
import { applyQtyToggleAndFormat, computeDeltaAndFormat } from "@/lib/comp-value-format";
import { TABLE_VALUE_CELL_W } from "@/lib/styles/sizes";
import { STATE_VAL } from "@/lib/util";

import {
  PropKey,
  getMixScopePropKeys,
  isPropKeyQuantity,
  groupEnabledKeys,
  getMixProperty,
  MixProperties,
  prop_key_as_med_str,
} from "@workspace/sci-cream";

/** Default set of property keys shown when the Custom key filter is first initialized */
export const DEFAULT_SELECTED_PROPERTIES: Set<PropKey> = new Set([
  PropKey.MilkFat,
  PropKey.EggFat,
  PropKey.CocoaButter,
  PropKey.NutFat,
  PropKey.OtherFats,
  PropKey.TotalFats,
  PropKey.MSNF,
  PropKey.EggSNF,
  PropKey.CocoaSNF,
  PropKey.NutSNF,
  PropKey.TotalSNF,
  PropKey.TotalSNFS,
  PropKey.TotalSolids,
  PropKey.Water,
  PropKey.TotalSugars,
  PropKey.TotalArtificial,
  PropKey.TotalPAC,
  PropKey.AbsPAC,
  PropKey.FPD,
  PropKey.DrawTemp,
  PropKey.ServingTemp,
] as PropKey[]);

/** How {@link PropertiesView} compares references until the user picks otherwise */
const DEFAULT_DELTA_TOGGLE = DeltaToggle.Relative;

/**
 * Bare presentational table showing mix property values across one or more recipes.
 *
 * Columns are the provided recipes (header: `recipe.id`), rows are the provided `propKeys`. The
 * caller owns recipe/key filtering, toolbar state, and any scroll/size chrome.
 *
 * When `deltaToggle` is not `Off`, the first recipe (`recipes[0]`) is the baseline: every later
 * (reference) recipe gains an adjacent delta column showing `main - ref`, as absolute or relative.
 *
 * It is an open list: no lines between rows, and the column header over one rule. Grouped, the
 * header sits left over the names, and a row that totals one source, such as milk solids, leads
 * with a bar in its ingredient category's hue, every other row keeping the bar's room so names line
 * up. Such a row also shows its share of the main recipe's mix as a {@link ShareLine} under it. The
 * value columns grow into width the names don't need, up to {@link TABLE_VALUE_CELL_W}.
 */
export function PropertiesTable({
  recipes,
  propKeys,
  qtyToggle,
  deltaToggle = DeltaToggle.Off,
  rowMeta,
}: {
  recipes: RecipeSummary[];
  propKeys: PropKey[];
  qtyToggle: QtyToggle;
  deltaToggle?: DeltaToggle;
  /**
   * Optional per-row hierarchy metadata, parallel to `propKeys`. When present, labels indent by
   * `depth` and roll-up rows are emphasized; when absent, rows render flat and centered.
   */
  rowMeta?: ReadonlyArray<{ depth: number; isRollup: boolean }>;
}) {
  const main = recipes[0];
  const showDelta = deltaToggle !== DeltaToggle.Off;

  /** Formats a main cell for the given property and mix; `mixMass` is the final post-evap mass. */
  const formatCompCell = (propKey: PropKey, mixProperties: MixProperties, mixMass: number) => {
    return applyQtyToggleAndFormat(
      getMixProperty(mixProperties, propKey),
      mixMass,
      mixMass,
      qtyToggle,
      isPropKeyQuantity(propKey),
    );
  };

  /** Formats a reference cell as a `main - reference` delta for the given property. */
  const formatDeltaCell = (propKey: PropKey, recipe: RecipeSummary) => {
    return computeDeltaAndFormat(
      getMixProperty(main.mixProperties, propKey),
      effectiveMixTotal(main),
      getMixProperty(recipe.mixProperties, propKey),
      effectiveMixTotal(recipe),
      qtyToggle,
      isPropKeyQuantity(propKey),
      deltaToggle === DeltaToggle.Relative,
    );
  };

  /** Class + style for a property label cell, indenting/emphasizing grouped rows when grouped. */
  const labelCell = (meta: { depth: number; isRollup: boolean } | undefined) => {
    if (meta === undefined) {
      return {
        className: "list-cell table-pin-cell left-0 px-1.25 text-center font-semibold",
        style: undefined,
      };
    }
    return {
      className: "list-cell table-pin-cell left-0 pr-1.25 text-left font-semibold",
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
            className={`list-head table-pin-head left-0 border-b ${
              rowMeta === undefined ? "px-1.25" : "px-3 text-left"
            }`}
          >
            Property
          </th>
          {recipes.map((recipe, i) => (
            <Fragment key={recipe.id}>
              <th className="list-head border-b px-1.25 text-center">{recipe.id}</th>
              {showDelta && i > 0 && (
                <th className="list-head border-b px-1.25 text-center">
                  {`${DELTA_GLYPH}${deltaToggle === DeltaToggle.Relative ? " %" : ""}`}
                </th>
              )}
            </Fragment>
          ))}
        </tr>
      </thead>
      <tbody>
        {propKeys.map((propKey, i) => {
          const { className, style } = labelCell(rowMeta?.[i]);
          const category = rowMeta?.[i]?.isRollup ? propKeyCategory(propKey) : undefined;
          return (
            <tr key={`${String(propKey)}-${i}`} className="h-6.5">
              <td className={className} style={style}>
                {rowMeta === undefined ? (
                  prop_key_as_med_str(propKey)
                ) : (
                  <div className="flex items-center gap-2">
                    <CategoryBar category={propKeyCategory(propKey)} />
                    {prop_key_as_med_str(propKey)}
                  </div>
                )}
                {category &&
                isPropKeyQuantity(propKey) &&
                recipes.length > 0 &&
                !isRecipeEmpty(main) ? (
                  <ShareLine
                    fraction={getMixProperty(main.mixProperties, propKey) / 100}
                    color={getCssColor(ingredientColor(category))}
                    className="bottom-px"
                  />
                ) : null}
              </td>
              {recipes.map((recipe, i) => (
                <Fragment key={recipe.id}>
                  <td className={`list-cell comp-val text-txt-sec px-1.25 ${TABLE_VALUE_CELL_W}`}>
                    {formatCompCell(propKey, recipe.mixProperties, effectiveMixTotal(recipe)!)}
                  </td>
                  {showDelta && i > 0 && (
                    <td
                      data-delta
                      className={`list-cell comp-val text-txt-sec px-1.25 ${TABLE_VALUE_CELL_W}`}
                    >
                      {formatDeltaCell(propKey, recipe)}
                    </td>
                  )}
                </Fragment>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * What the properties table's figures are, as its header's caption says: the units, then what the
 * reference columns show, if any, such as "% of mix, % change vs each reference".
 */
export function propertiesCaption(qtyToggle: QtyToggle, deltaToggle: DeltaToggle): string {
  const units = QTY_TOGGLE_CAPTIONS[qtyToggle];
  const refs = {
    [DeltaToggle.Off]: undefined,
    [DeltaToggle.Absolute]: "absolute difference vs each reference",
    [DeltaToggle.Relative]: "% change vs each reference",
  }[deltaToggle];
  return refs ? `${units}, ${refs}` : units;
}

/**
 * Properties table under a {@link PanelHeader} named "Properties", owning its settings: which
 * properties show (`Active` by default), the units, and the references' delta columns (`Relative`
 * by default), which need a non-empty main recipe to compare against. They sit behind the header's
 * gear, and a caption at its right end says what the figures are. Renders all provided recipes as
 * columns; the caller is responsible for slot filtering.
 *
 * `toolbarPrefix` leads the header line; the panel wrapper passes its drag handle there.
 * `trailing` goes at its right end, such as a recipe page's toggle to the Overview.
 */
export function PropertiesView({
  recipes,
  toolbarPrefix,
  trailing,
  defaultSelected = DEFAULT_SELECTED_PROPERTIES,
  persistKey,
}: {
  recipes: RecipeSummary[];
  toolbarPrefix?: ReactNode;
  trailing?: ReactNode;
  defaultSelected?: Set<PropKey>;
  persistKey?: string;
}) {
  const [qtyToggle, setQtyToggle, supportedQtyToggles] = useQtyToggleState(persistKey, {
    supportedQtyToggles: [QtyToggle.Quantity, QtyToggle.Percentage],
    defaultValue: QtyToggle.Percentage,
  });
  const [deltaToggle, setDeltaToggle, supportedDeltaToggles] = useDeltaToggleState(persistKey, {
    defaultValue: DEFAULT_DELTA_TOGGLE,
  });
  const {
    keyFilterState: propsFilterState,
    selectedKeysState: selectedPropsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getMixScopePropKeys,
    supportedKeyFilters: [KeyFilter.Active, KeyFilter.All, KeyFilter.Custom],
  });

  const orderKeys = useOrderKeys<PropKey>(groupEnabledKeys);

  /**
   * Returns `true` when the given property key has a zero/NaN value across all provided recipes.
   *
   * Treats all keys as empty when every recipe is itself empty, which avoids showing non-zero
   * default values (e.g. `PropKey.Water`) for an otherwise blank set of recipes.
   */
  const isPropEmpty = (propKey: PropKey) => {
    if (recipes.every((recipe) => isRecipeEmpty(recipe))) {
      return true;
    }

    for (const recipe of recipes) {
      const propVal = getMixProperty(recipe.mixProperties, propKey);
      if (!(propVal === 0 || Number.isNaN(propVal))) {
        return false;
      }
    }
    return true;
  };

  /** Returns the list of property keys to display, based on the current filter and selection */
  const getEnabledProps = () => {
    return getEnabledKeys(
      propsFilterState[STATE_VAL],
      selectedPropsState[STATE_VAL],
      getMixScopePropKeys,
      { isKeyEmpty: isPropEmpty },
    );
  };

  const enabledProps = getEnabledProps();
  const orderedProps = orderKeys?.(enabledProps);
  const propKeys = orderedProps ? orderedProps.map((row) => row.key) : enabledProps;
  const rowMeta = orderedProps?.map((row) => ({ depth: row.depth, isRollup: row.isRollup }));

  const canCompare = recipes.length > 1 && !isRecipeEmpty(recipes[0]);
  const shownDelta = canCompare ? deltaToggle : DeltaToggle.Off;
  const settingsChanged =
    propsFilterState[STATE_VAL] !== KeyFilter.Active ||
    qtyToggle !== QtyToggle.Percentage ||
    (canCompare && deltaToggle !== DEFAULT_DELTA_TOGGLE);

  const settings = (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1.5">
      <span className="text-secondary">Properties</span>
      <KeyFilterSelect
        supportedKeyFilters={supportedKeyFilters}
        keyFilterState={propsFilterState}
        selectedKeysState={selectedPropsState}
        getKeys={getMixScopePropKeys}
        defaultSelected={defaultSelected}
        key_as_med_str={prop_key_as_med_str}
        orderKeys={orderKeys}
      />
      <span className="text-secondary">Units</span>
      <QtyToggleSelect
        supportedQtyToggles={supportedQtyToggles}
        qtyToggleState={[qtyToggle, setQtyToggle]}
      />
      {canCompare && (
        <>
          <span className="text-secondary">Delta</span>
          <DeltaToggleSelect
            supportedDeltaToggles={supportedDeltaToggles}
            deltaToggleState={[deltaToggle, setDeltaToggle]}
          />
        </>
      )}
    </div>
  );

  return (
    <div id="properties-view" className="flex h-full flex-col">
      <PanelHeader
        title="Properties"
        toolbarPrefix={toolbarPrefix}
        settings={{ content: settings, changed: settingsChanged }}
        caption={propertiesCaption(qtyToggle, shownDelta)}
        trailing={trailing}
      />
      <div
        data-testid="properties-table-pane"
        className="@container min-h-0 flex-1 overflow-auto whitespace-nowrap"
      >
        <PropertiesTable
          recipes={recipes}
          propKeys={propKeys}
          qtyToggle={qtyToggle}
          deltaToggle={shownDelta}
          rowMeta={rowMeta}
        />
      </div>
    </div>
  );
}
