"use client";

import { GripVertical } from "lucide-react";

import type { IssueView, PropKey, PropRange } from "@workspace/sci-cream";

import type { ProfileProps } from "@/app/_elements/profile-editor";
import { PropertiesOverviewView } from "@/app/_elements/properties-overview";
import type { RecipeSummary } from "@/lib/recipe/recipe";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";

/**
 * Calculator-page panel wrapping {@link PropertiesOverviewView} with grid-layout chrome and a drag
 * handle. Shows the main recipe only; the reference recipes are left to the other panels.
 */
export function PropertiesOverviewPanel({
  profile,
  issues,
  main,
  ranges,
}: {
  profile: ProfileProps;
  issues: readonly IssueView[];
  main: RecipeSummary;
  ranges: ReadonlyMap<PropKey, PropRange>;
}) {
  return (
    <div id="properties-overview-panel" className="grid-component h-full w-full min-w-55">
      <PropertiesOverviewView
        profile={profile}
        issues={issues}
        main={main}
        ranges={ranges}
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
        persistKey={STORAGE_KEYS.propertiesOverviewPanelView}
      />
    </div>
  );
}
