"use client";

import { ReactNode } from "react";

import {
  IngredientRow,
  Recipe,
  effectiveMixTotal,
  isRecipeEmpty,
  getRecipeIndices,
  lastFilledRowIndex,
} from "@/lib/recipe/recipe";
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
import { RecipeSelect, useRecipeIdxState } from "@/app/_elements/selects/recipe-select";
import { PanelHeader } from "@/app/_elements/panel-header";
import { CategoryDot, ingredientCategory } from "@/app/_elements/category-dot";
import { CellLine } from "@/app/_elements/share-bar";
import { useOrderKeys } from "@/lib/group-by";
import {
  applyQtyToggle,
  applyQtyToggleAndFormat,
  formatCompositionValue,
} from "@/lib/comp-value-format";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";
import { groupEnabledCompKeys } from "@/lib/sci-cream/sci-cream";
import { useVisibleRows } from "@/lib/hooks/use-visible-rows";
import { RECIPE_TOTAL_ROWS, TABLE_BODY_ROW_H_PX, TABLE_COL_HEADER_H_PX } from "@/lib/styles/sizes";
import { STATE_VAL } from "@/lib/util";

import { CompKey, comp_key_as_med_str, getWasmEnums } from "@workspace/sci-cream";

/** Returns all `CompKey` values — every one is an additive quantity (ratios are `RatioKey`). */
export function getCompKeys(): CompKey[] {
  return getWasmEnums(CompKey);
}

/** Default set of composition keys shown when the Custom key filter is first initialized */
const DEFAULT_SELECTED_COMPS: Set<CompKey> = new Set([
  CompKey.MilkFat,
  CompKey.TotalFats,
  CompKey.MSNF,
  CompKey.TotalSugars,
  CompKey.TotalSolids,
]);

/**
 * Bare presentational breakdown of a recipe's composition.
 *
 * Renders one horizontally-scrollable table: pinned (sticky-left) Ingredient and Qty columns, then
 * a composition-per-ingredient column for each comp key, with a totals row beneath the header. The
 * caller owns the qty-toggle and comp-key selection; the breakdown just renders what it's told.
 *
 * It is an open list: no lines between rows, and the header with the total under it, over one rule.
 * Each value has a {@link CellLine} under it in its ingredient's category hue, as wide as its share
 * of its column's total, so a column's lines add up to its width. The share is of grams in the mix
 * whatever the qtyToggle, so the lines stay put when the units change.
 */
export function CompositionBreakdown({
  recipe,
  compKeys,
  qtyToggle,
}: {
  recipe: Recipe;
  compKeys: CompKey[];
  qtyToggle: QtyToggle;
}) {
  const mixMass = effectiveMixTotal(recipe);

  const { paneRef, visibleRows } = useVisibleRows({
    totalRows: RECIPE_TOTAL_ROWS,
    minRows: lastFilledRowIndex(recipe) + 1,
    headHeight: TABLE_COL_HEADER_H_PX + TABLE_BODY_ROW_H_PX,
  });

  /** Formats a totals-row cell value for the given comp key, applying the current qtyToggle */
  const formattedTotalCell = (compKey: CompKey) => {
    return applyQtyToggleAndFormat(
      recipe.mixProperties.get_comp(compKey),
      mixMass,
      mixMass,
      qtyToggle,
      true,
    );
  };

  /**
   * A per-ingredient composition value in `toggle`'s units (the current qtyToggle by default), or
   * `undefined` if the row has no ingredient or no value for the comp key
   */
  const compValue = (row: IngredientRow, compKey: CompKey, toggle: QtyToggle = qtyToggle) => {
    return row.ingredient
      ? applyQtyToggle(
          row.ingredient.get_comp(compKey),
          row.quantity,
          recipe.mixTotal,
          toggle,
          true,
        )
      : undefined;
  };

  /** Formats a per-ingredient composition cell value, or an empty string if there's no ingredient */
  const formattedCompCell = (row: IngredientRow, compKey: CompKey) => {
    return row.ingredient ? formatCompositionValue(compValue(row, compKey)) : "";
  };

  /**
   * Each comp key's total for the cell lines: the sum of the column's positive values, in grams. It
   * is not the totals row, which can be less than the cells add up to: that is the mix after
   * evaporation, which takes off Water, and `NetPAC` can go negative for an ingredient whose HF
   * exceeds its PAC. Negative cells get no line, and the rest share the total of the positive ones.
   */
  const lineTotal = new Map(
    compKeys.map((compKey) => [
      compKey,
      recipe.ingredientRows.reduce(
        (sum, row) => sum + Math.max(0, compValue(row, compKey, QtyToggle.Quantity) ?? 0),
        0,
      ),
    ]),
  );

  /**
   * A line under a cell in its ingredient's category hue, sized by its share of its column's total
   * in grams, so the lines stay put when the units change
   */
  const cellLine = (row: IngredientRow, compKey: CompKey) => {
    const category = row.ingredient && ingredientCategory(row.ingredient);
    const grams = compValue(row, compKey, QtyToggle.Quantity);
    const total = lineTotal.get(compKey) ?? 0;
    if (category === undefined || grams === undefined || !(grams > 0) || !(total > 0)) return null;
    return <CellLine fraction={grams / total} color={getCssColor(ingredientColor(category))} />;
  };

  // Freeze both axes: `.table-sticky-head` sticks the `<thead>` (header + totals as one layer) and
  // the pin classes stick Ingredient/Qty left. The Ingredient column is `w-48` (192px) with no side
  // borders, so Qty pins at 192px to stay flush.
  const ingPinHead = "table-pin-head left-0";
  const qtyPinHead = "table-pin-head left-48";
  const ingPinCell = "table-pin-cell left-0";
  const qtyPinCell = "table-pin-cell left-48";

  return (
    <div
      ref={paneRef}
      id="composition-breakdown-table"
      className="min-h-0 flex-1 overflow-auto whitespace-nowrap"
    >
      <table className="border-separate border-spacing-0">
        <thead className="table-sticky-head">
          {/* Ingredient, Qty, and CompKey headers */}
          <tr className="h-7">
            <th className={`list-head ${ingPinHead}`}>
              <div className="w-48 truncate px-3 text-left">Ingredient</div>
            </th>
            <th className={`list-head ${qtyPinHead} px-3`}>
              {`Qty (${qtyToggle == QtyToggle.Percentage ? "%" : "g"})`}
            </th>
            {compKeys.map((compKey) => (
              <th
                key={compKey}
                data-comp-key={String(compKey)}
                className="list-head px-1 text-center"
              >
                {comp_key_as_med_str(compKey)}
              </th>
            ))}
          </tr>
          {/* Totals row */}
          <tr className="h-6.5">
            <td className={`list-total ${ingPinHead} px-3`}>Total</td>
            <td className={`list-total comp-val ${qtyPinHead} px-1.25`}>
              {qtyToggle === QtyToggle.Percentage
                ? "100   "
                : recipe.mixTotal
                  ? recipe.mixTotal.toFixed(0)
                  : ""}
            </td>
            {compKeys.map((compKey) => (
              <td
                key={compKey}
                data-comp-key={String(compKey)}
                className="list-total comp-val px-1"
              >
                {formattedTotalCell(compKey)}
              </td>
            ))}
          </tr>
        </thead>
        {/* Ingredients, quantities, and composition values */}
        <tbody>
          {recipe.ingredientRows.slice(0, visibleRows).map((row) => (
            <tr key={row.index} className="h-6.5">
              <td className={`list-cell ${ingPinCell} p-0`}>
                <div className="flex w-48 items-center gap-2 px-3" title={row.name}>
                  <CategoryDot category={row.ingredient && ingredientCategory(row.ingredient)} />
                  <span className="truncate">{row.name}</span>
                </div>
              </td>
              <td className={`list-cell comp-val ${qtyPinCell} px-2`}>
                {row.quantity && recipe.mixTotal
                  ? qtyToggle === QtyToggle.Percentage
                    ? formatCompositionValue((row.quantity / recipe.mixTotal) * 100)
                    : row.quantity
                  : ""}
              </td>
              {compKeys.map((compKey) => (
                <td
                  key={compKey}
                  data-comp-key={String(compKey)}
                  className="list-cell comp-val text-txt-sec relative px-1"
                >
                  {formattedCompCell(row, compKey)}
                  {cellLine(row, compKey)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Composition breakdown under a {@link PanelHeader} named "Breakdown", owning its settings, which
 * recipe shows, which values show (`Active` by default) and the units, behind the header's gear,
 * with a caption at the header's right end saying what the figures are. While a reference is
 * shown, the caption leads with its name and the gear is marked changed.
 *
 * The {@link RecipeSelect} comes first in the settings, and only when there are at least two
 * enabled recipes, or when the user has switched away from the main recipe; recipe-search with
 * a single recipe sees no select.
 *
 * `toolbarPrefix` leads the header line; the panel wrapper passes its drag handle there.
 */
export function CompositionBreakdownView({
  recipes: allRecipes,
  toolbarPrefix,
  defaultSelected = DEFAULT_SELECTED_COMPS,
  persistKey,
}: {
  recipes: Recipe[];
  toolbarPrefix?: ReactNode;
  defaultSelected?: Set<CompKey>;
  persistKey?: string;
}) {
  const [qtyToggle, setQtyToggle, supportedQtyToggles] = useQtyToggleState(persistKey, {
    supportedQtyToggles: [QtyToggle.Composition, QtyToggle.Quantity, QtyToggle.Percentage],
    defaultValue: QtyToggle.Quantity,
  });

  const {
    keyFilterState: compsFilterState,
    selectedKeysState: selectedCompsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getCompKeys,
    supportedKeyFilters: [KeyFilter.Active, KeyFilter.All, KeyFilter.Custom],
  });

  const [currentRecipeIdx, setCurrentRecipeIdx] = useRecipeIdxState(persistKey);
  const orderKeys = useOrderKeys<CompKey>(groupEnabledCompKeys);

  /** Returns `true` if every ingredient row has a zero (or absent) value for the given comp key */
  const isPropEmpty = (compKey: CompKey) => {
    return recipe.ingredientRows.every((row) => {
      return row.ingredient === undefined || row.ingredient.get_comp(compKey) === 0.0;
    });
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

  /** Recipes enabled in RecipeSelect: main + non-empty refs + the currently selected recipe */
  const enabledRecipes = allRecipes.filter(
    (recipe) => recipe.index == 0 || !isRecipeEmpty(recipe) || recipe.index == currentRecipeIdx,
  );

  const recipe = allRecipes[currentRecipeIdx];
  const showRecipeSelect = enabledRecipes.length > 1 || currentRecipeIdx !== 0;

  const settings = (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1.5">
      {showRecipeSelect && (
        <>
          <span className="text-secondary">Recipe</span>
          <RecipeSelect
            allRecipes={allRecipes}
            enabledRecipeIndices={getRecipeIndices(enabledRecipes)}
            currentRecipeIdxState={[currentRecipeIdx, setCurrentRecipeIdx]}
          />
        </>
      )}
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
      <span className="text-secondary">Units</span>
      <QtyToggleSelect
        supportedQtyToggles={supportedQtyToggles}
        qtyToggleState={[qtyToggle, setQtyToggle]}
      />
    </div>
  );

  const settingsChanged =
    currentRecipeIdx !== 0 ||
    compsFilterState[STATE_VAL] !== KeyFilter.Active ||
    qtyToggle !== QtyToggle.Quantity;

  // While a reference is shown, the caption names it, since its select sits behind the gear
  const caption =
    currentRecipeIdx === 0
      ? QTY_TOGGLE_CAPTIONS[qtyToggle]
      : `${recipe.id}, ${QTY_TOGGLE_CAPTIONS[qtyToggle]}`;

  return (
    <div className="flex h-full flex-col">
      <PanelHeader
        title="Breakdown"
        toolbarPrefix={toolbarPrefix}
        settings={{ content: settings, changed: settingsChanged }}
        caption={caption}
      />
      <CompositionBreakdown recipe={recipe} compKeys={getEnabledComps()} qtyToggle={qtyToggle} />
    </div>
  );
}
