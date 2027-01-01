"use client";

import { ReactNode, useState } from "react";

import { Recipe, RecipeSummary, isRecipeEmpty } from "@/lib/recipe/recipe";
import type { TargetsMap } from "@/app/_elements/balancing/balancing";
import { PanelHeader } from "@/app/_elements/panel-header";
import { PropertiesPlot, plotHeight, type PropMeter } from "@/app/_elements/charts/properties-plot";
import { CompareReadout } from "@/app/_elements/charts/properties-readout";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";
import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import {
  NormMode,
  NormModeSelect,
  useNormModeState,
} from "@/app/_elements/selects/normalize-toggle-select";
import {
  ColorMode,
  ColorModeSelect,
  resolveStatusColor,
  useColorModeState,
} from "@/app/_elements/selects/color-toggle-select";
import { useOrderKeys } from "@/lib/group-by";
import { applyQtyToggle, roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { useElementSize } from "@/lib/hooks/use-element-size";
import { STATE_VAL } from "@/lib/util";

import { DEFAULT_SELECTED_PROPERTIES, makeAutoHeuristicFunction } from "@/lib/sci-cream/sci-cream";
import { resolveMeterDomain, valueToMeterPct, isUsableNumber } from "@/app/_elements/range-meter";

import {
  PropKey,
  getMixProperty,
  getMixScopePropKeys,
  isPropKeyQuantity,
  groupEnabledKeys,
  MixProperties,
  prop_key_as_short_str,
  prop_key_as_med_str,
  type PropRange,
} from "@workspace/sci-cream";

/** Aspect ratio (width/height) at or below which the chart switches to horizontal rows. */
const HORIZONTAL_ASPECT_RATIO = 0.95;
/** Aspect ratio (width/height) above which the chart switches back to vertical columns. */
const VERTICAL_ASPECT_RATIO = 1.15;

/**
 * Bare chart of key mix properties, each drawn as a bullet graph on its own track.
 *
 * Each property is normalized onto its 0–100 track by `normMode` (see {@link resolveMeterDomain}
 * and {@link NormMode}); the default `FullSpread` frames it over the union of its acceptable range,
 * main value, references, and target, so the range lands on-screen and out-of-range values stay
 * visible. The track is shaded neutral, yellow over the acceptable range and green over the ideal
 * one. On it, from the track's base, the main recipe is a bar colored by its status (per
 * `colorMode`; see {@link resolveStatusColor}) and each reference recipe a thin gray line ending in
 * a tick, so each reads as a length. The target is a short tick across the main bar. The main
 * recipe's value is printed beside its track in the status ink. Lengths compare only within a
 * property, so there is no value axis.
 *
 * Columns run vertically, the main bar on the left; a portrait container turns them into rows, the
 * main bar on top. Under the plot, a {@link CompareReadout} names each series and shows its value
 * for the property under the pointer, or stepped to with the arrow keys.
 *
 * This component reads the values and lays out the panel; {@link PropertiesPlot} draws the SVG.
 *
 * Consumer is responsible for sizing the chart via a parent container.
 */
export function PropertiesBarChart({
  main,
  refs = [],
  propKeys,
  ranges,
  targets = {},
  normMode = NormMode.FullSpread,
  colorMode = ColorMode.Auto,
}: {
  main: RecipeSummary;
  refs?: RecipeSummary[];
  propKeys: PropKey[];
  /** The range of each key the main recipe's profile grades */
  ranges: ReadonlyMap<PropKey, PropRange>;
  targets?: TargetsMap;
  normMode?: NormMode;
  colorMode?: ColorMode;
}) {
  // Rotate to horizontal rows when the container is portrait-ish, so mobile panels stay readable
  // (the ratio gap is hysteresis). State is adjusted during render, not in an effect.
  const { ref: containerRef, size } = useElementSize<HTMLDivElement>();
  const [horizontal, setHorizontal] = useState(false);
  /** The property whose values the readout shows, by pointer, tap or arrow keys. */
  const [focusKey, setFocusKey] = useState<PropKey | null>(null);

  if (size && size.width > 0 && size.height > 0) {
    const ratio = size.width / size.height;
    const next = horizontal ? ratio <= VERTICAL_ASPECT_RATIO : ratio < HORIZONTAL_ASPECT_RATIO;
    if (next !== horizontal) setHorizontal(next);
  }

  /** Display properties as percentages before normalizing each onto its own 0–100 track. */
  const qtyToggle = QtyToggle.Percentage;

  /**
   * Returns the qty-toggled true (unnormalized) value for a property key, or `undefined` when the
   * property is absent or zero — an empty recipe, or a genuinely-zero property. `applyQtyToggle`
   * returns `undefined` for an exact-zero composition, and `getMixProperty` yields `NaN` for an
   * absent one; both draw no bar.
   *
   * The value is rounded via {@link roundToCompositionValueFormat}, so the bar geometry, the
   * coloring and the printed value all read the number the user sees, as {@link BalancingRow} does.
   */
  const getPropertyValue = (
    propKey: PropKey,
    mixProperties: MixProperties,
    mixTotal: number,
  ): number | undefined => {
    return roundToCompositionValueFormat(
      applyQtyToggle(
        getMixProperty(mixProperties, propKey),
        mixTotal,
        mixTotal,
        qtyToggle,
        isPropKeyQuantity(propKey),
      ),
    );
  };

  /**
   * One {@link PropMeter} per key. The `{ domain, padFrac }` come from {@link resolveMeterDomain}
   * for the active {@link NormMode}, so every value, range edge and tick of a property shares one
   * framing; a property with nothing to frame gets a track and no marks.
   */
  const meters: PropMeter[] = propKeys.map((propKey) => {
    const propRange = ranges.get(propKey);
    const range = propRange?.acceptable;
    const usableRange = range && range.max > range.min ? range : undefined;
    const mainValue = getPropertyValue(propKey, main.mixProperties, main.mixTotal!);
    const refValues = refs.map((ref) =>
      getPropertyValue(propKey, ref.mixProperties, ref.mixTotal!),
    );
    const rawTarget = targets[propKey];
    const target = isUsableNumber(rawTarget) ? rawTarget : undefined;
    const { domain, padFrac } = resolveMeterDomain(normMode, {
      range,
      mainValue,
      refValues,
      target,
    });
    return {
      propKey,
      label: prop_key_as_short_str(propKey),
      range: domain ? usableRange : undefined,
      ideal: domain && usableRange ? (propRange?.ideal ?? undefined) : undefined,
      mainValue: domain && isUsableNumber(mainValue) ? mainValue : undefined,
      refValues: refValues.map((v) => (domain && isUsableNumber(v) ? v : undefined)),
      target: domain ? target : undefined,
      status: resolveStatusColor(colorMode, { range: propRange, value: mainValue, target }),
      pct: (value: number) => (domain ? valueToMeterPct(value, domain, padFrac) : 0),
    };
  });

  const hasTarget = meters.some((m) => m.target !== undefined);
  const names = [main.name || main.id, ...refs.map((ref) => ref.name || ref.id)];
  const focused = meters.find((m) => m.propKey === focusKey);
  const plot = size ? (
    <PropertiesPlot
      meters={meters}
      names={names}
      width={size.width}
      height={size.height}
      horizontal={horizontal}
      focusKey={focused?.propKey ?? null}
      onFocusKey={setFocusKey}
    />
  ) : null;

  // Scroll only when the rows can't shrink to fit. As the panel shrinks, the plot drawn for the old
  // size overflows until the observer redraws it, and an `auto` container would show scrollbars for
  // that moment, so it'd measure its size without them, then again with them gone, drawing twice.
  const scrollsY =
    size !== null &&
    plotHeight({
      height: size.height,
      count: Math.max(1, meters.length),
      refCount: refs.length,
      horizontal,
    }) > size.height;

  return (
    <div className="flex h-full w-full flex-col">
      <div className="min-h-0 flex-1 px-2 pb-2">
        <div
          ref={containerRef}
          className={`relative h-full w-full overflow-x-hidden ${
            scrollsY ? "overflow-y-auto" : "overflow-y-hidden"
          }`}
          data-testid="properties-chart"
          data-orientation={horizontal ? "horizontal" : "vertical"}
        >
          {plot}
        </div>
      </div>
      <CompareReadout meter={focused} names={names} hasTarget={hasTarget} />
    </div>
  );
}

/**
 * Properties bar chart under a {@link PanelHeader}, named "Compare", that owns its own state: the
 * properties shown, the meter scale and the colors sit behind the header's gear.
 *
 * `targets` (optional, read-only) is forwarded to the bare chart to draw the balancing targets
 * as tick markers; the calculator page owns the map and threads it from Balancing.
 *
 * `toolbarPrefix` leads the header line; the panel wrapper passes its drag handle there.
 */
export function PropertiesChartView({
  main,
  refs = [],
  ranges,
  targets,
  toolbarPrefix,
  defaultSelected = DEFAULT_SELECTED_PROPERTIES,
  persistKey,
}: {
  main: Recipe;
  refs?: RecipeSummary[];
  /** The range of each key the main recipe's profile grades */
  ranges: ReadonlyMap<PropKey, PropRange>;
  targets?: TargetsMap;
  toolbarPrefix?: ReactNode;
  defaultSelected?: Set<PropKey>;
  persistKey?: string;
}) {
  const {
    keyFilterState: propsFilterState,
    selectedKeysState: selectedPropsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getMixScopePropKeys,
    supportedKeyFilters: [KeyFilter.Auto, KeyFilter.Custom],
  });

  const [normMode, setNormMode, supportedNormModes] = useNormModeState(persistKey);
  const [colorMode, setColorMode, supportedColorModes] = useColorModeState(persistKey);

  const orderKeys = useOrderKeys<PropKey>(groupEnabledKeys);

  /** Returns `true` when every recipe has a zero/NaN value for the given property key */
  const isPropEmpty = (propKey: PropKey) => {
    const recipes = [main, ...refs];
    if (recipes.every((r) => isRecipeEmpty(r))) return true;

    for (const recipe of recipes) {
      const propVal = getMixProperty(recipe.mixProperties, propKey);
      if (!(propVal === 0 || Number.isNaN(propVal))) {
        return false;
      }
    }
    return true;
  };

  /**
   * Auto-filter heuristic: returns all active keys from `DEFAULT_SELECTED_PROPERTIES`.
   *
   * A key is active if it has a non-zero value in any reference recipe, or any ingredient in the
   * main recipe; see {@link makeAutoHeuristicFunction}. Kept in sync with {@link BalancingView}.
   */
  const autoHeuristic = makeAutoHeuristicFunction(main, refs);

  /** Returns the list of property keys to display, based on the current filter and selection */
  const getEnabledProps = () => {
    const keyFilter = propsFilterState[STATE_VAL];
    return getEnabledKeys(
      keyFilter,
      selectedPropsState[STATE_VAL],
      // Auto's, in the default set's order; only a custom pick can hold others
      keyFilter === KeyFilter.Custom ? getMixScopePropKeys : () => [...DEFAULT_SELECTED_PROPERTIES],
      isPropEmpty,
      autoHeuristic,
    );
  };

  /** Whether any setting behind the gear differs from its default, the first it supports */
  const settingsChanged =
    propsFilterState[STATE_VAL] !== supportedKeyFilters[0] ||
    normMode !== supportedNormModes[0] ||
    colorMode !== supportedColorModes[0];

  const settings = (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1.5">
      <span className="text-secondary">Properties</span>
      <KeyFilterSelect
        supportedKeyFilters={supportedKeyFilters}
        keyFilterState={propsFilterState}
        selectedKeysState={selectedPropsState}
        getKeys={getMixScopePropKeys}
        defaultSelected={defaultSelected}
        autoHeuristic={autoHeuristic}
        key_as_med_str={prop_key_as_med_str}
        orderKeys={orderKeys}
      />
      <span className="text-secondary">Scale</span>
      <NormModeSelect supportedModes={supportedNormModes} normModeState={[normMode, setNormMode]} />
      <span className="text-secondary">Colors</span>
      <ColorModeSelect
        supportedModes={supportedColorModes}
        colorModeState={[colorMode, setColorMode]}
      />
    </div>
  );

  return (
    <div id="properties-chart-view" className="flex h-full flex-col">
      <PanelHeader
        title="Compare"
        toolbarPrefix={toolbarPrefix}
        settings={{ content: settings, changed: settingsChanged }}
      />
      <div className="min-h-0 flex-1">
        <PropertiesBarChart
          main={main}
          refs={refs}
          propKeys={getEnabledProps()}
          ranges={ranges}
          targets={targets}
          normMode={normMode}
          colorMode={colorMode}
        />
      </div>
    </div>
  );
}
