"use client";

import { GripVertical } from "lucide-react";

import { Recipe, filterActiveSlots } from "@/lib/recipe/recipe";
import { FpdGraph } from "@/app/_elements/charts/fpd-graph";
import { PanelHeader } from "@/app/_elements/panel-header";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";

/**
 * Calculator-page panel wrapping {@link FpdGraph} with grid-layout chrome, under the shared
 * {@link PanelHeader}, named "Freezing Curves", which leads with the drag handle. The graph has no
 * settings, so the header has no gear. Its legend is a strip at the foot, as in the other panels.
 *
 * Applies slot filtering so the graph shows the main recipe plus any non-empty reference recipes.
 */
export function FpdGraphPanel({ recipes }: { recipes: Recipe[] }) {
  const active = filterActiveSlots(recipes);
  return (
    <div id="fpd-graph-panel" className="grid-component relative flex h-full w-full flex-col">
      <PanelHeader
        title="Freezing Curves"
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
      />
      <div className="min-h-0 flex-1">
        <FpdGraph main={active[0]} refs={active.slice(1)} legend="strip" />
      </div>
    </div>
  );
}
