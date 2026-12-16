"use client";

import { useState } from "react";
import { GripVertical } from "lucide-react";

import type { PropRange } from "@workspace/sci-cream";

import { Recipe, filterActiveSlots } from "@/lib/recipe/recipe";
import {
  type CurveSeries,
  FreezingCurvesChart,
} from "@/app/_elements/charts/freezing-curves-chart";
import { FreezingCurvesTable } from "@/app/_elements/charts/freezing-curves-table";
import { PanelHeader } from "@/app/_elements/panel-header";
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from "@/app/_elements/selects/segmented-toggle";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import {
  FULL_DOMAIN,
  HOME_FREEZER_TEMP,
  focusDomain,
  readFreezingCurves,
  scoopableRange,
} from "@/lib/sci-cream/freezing-curves";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { categoryColor } from "@/lib/styles/colors";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";
import { formatTemp } from "@/lib/temperature";

/** How much of the curves the chart shows: around serving, or all of them */
export enum ChartRange {
  Focus = "focus",
  Full = "full",
}

/** The range toggle's options, in display order */
const RANGE_OPTIONS: SegmentedToggleOption<ChartRange>[] = [
  { value: ChartRange.Focus, label: "Focus", testId: "fpd-range-focus" },
  { value: ChartRange.Full, label: "Full", testId: "fpd-range-full" },
];

/**
 * Calculator-page panel for the freezing curves, under the shared {@link PanelHeader}, named
 * "Freezing Curves", which leads with the drag handle. The header's caption gives the main recipe's
 * scoopable range, and a toggle picks the chart's range: Focus, the default, frames draw, serving
 * and the home freezer for the shown recipes, and Full shows the whole curves. The choice is kept.
 *
 * The main recipe and any non-empty references are drawn by {@link FreezingCurvesChart}, each in
 * its slot's category color, over {@link FreezingCurvesTable}, which reads them at the temperature
 * the chart points at, or the home freezer's -18°C. `servingRange`, the calculator profile's
 * Serving Temp range, shades the chart's serving band and grades its serving labels.
 */
export function FpdGraphPanel({
  recipes,
  servingRange,
}: {
  recipes: Recipe[];
  servingRange?: PropRange;
}) {
  const [range, setRange] = usePersistedState<ChartRange>(
    STORAGE_KEYS.fpdGraphPanelRange,
    ChartRange.Focus,
    { isValid: (value) => Object.values(ChartRange).includes(value) },
  );
  const [readout, setReadout] = useState<number | undefined>(undefined);

  const series: CurveSeries[] = filterActiveSlots(recipes).map((recipe) => ({
    id: recipe.id,
    name: recipe.name || recipe.id,
    color: categoryColor(recipe.index),
    curves: readFreezingCurves(recipe.mixProperties),
  }));

  const domain =
    range === ChartRange.Full ? FULL_DOMAIN : focusDomain(series.map(({ curves }) => curves));

  const main = series[0];
  const scoopable = main && scoopableRange(main.curves);
  // An empty recipe's curves sit at 0°C, so it has no scoopable range to give
  const caption =
    main && scoopable && scoopable.warm < 0 && Number.isFinite(scoopable.cold)
      ? `${main.name} is scoopable from ${formatTemp(scoopable.warm)} to ${formatTemp(scoopable.cold)}`
      : undefined;

  return (
    <div id="fpd-graph-panel" className="grid-component relative flex h-full w-full flex-col">
      <PanelHeader
        title="Freezing Curves"
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
        caption={caption}
        trailing={
          <SegmentedToggle
            ariaLabel="Chart range"
            size="xs"
            value={range}
            onChange={setRange}
            options={RANGE_OPTIONS}
          />
        }
      />
      <div className="min-h-0 flex-1 px-1">
        <FreezingCurvesChart
          series={series}
          domain={domain}
          serving={servingRange}
          readout={readout}
          onReadoutChange={setReadout}
        />
      </div>
      <FreezingCurvesTable series={series} readout={readout ?? HOME_FREEZER_TEMP} />
    </div>
  );
}
