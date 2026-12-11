"use client";

import { GripVertical } from "lucide-react";
import type { PropKey, PropRange } from "@workspace/sci-cream";

import { Recipe, filterActiveSlots } from "@/lib/recipe/recipe";
import { PropertiesChartView } from "@/app/_elements/charts/properties-chart";
import type { TargetsMap } from "@/app/_elements/balancing/balancing";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Calculator-page panel wrapping {@link PropertiesChartView} with grid-layout chrome and a drag
 * handle.
 *
 * Applies slot filtering so the chart shows the main recipe plus any non-empty reference recipes.
 * `ranges` grades the main recipe, under the profile the page resolves for it. `targets`
 * (optional, read-only) carries the page-owned balancing targets for tick display.
 */
export function PropertiesChartPanel({
  recipes,
  ranges,
  targets,
}: {
  recipes: Recipe[];
  ranges: ReadonlyMap<PropKey, PropRange>;
  targets?: TargetsMap;
}) {
  const active = filterActiveSlots(recipes);
  return (
    <div id="properties-chart-panel" className="grid-component relative h-full w-full">
      <PropertiesChartView
        main={active[0]}
        refs={active.slice(1)}
        ranges={ranges}
        targets={targets}
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
        persistKey={STORAGE_KEYS.propertiesChartPanelView}
      />
    </div>
  );
}
