"use client";

import { GripVertical } from "lucide-react";

import type { IssueView } from "@workspace/sci-cream";

import type { ProfileProps } from "@/app/_elements/profile-editor";
import { PropertiesOverviewView } from "@/app/_elements/properties-overview";
import { DRAG_HANDLE_ICON_SIZE } from "@/lib/styles/sizes";

/**
 * Calculator-page panel wrapping {@link PropertiesOverviewView} with grid-layout chrome and a drag
 * handle. Shows the main recipe only; the reference recipes are left to the other panels.
 */
export function PropertiesOverviewPanel({
  profile,
  issues,
}: {
  profile: ProfileProps;
  issues: readonly IssueView[];
}) {
  return (
    <div id="properties-overview-panel" className="grid-component h-full w-full min-w-55">
      <PropertiesOverviewView
        profile={profile}
        issues={issues}
        toolbarPrefix={<GripVertical size={DRAG_HANDLE_ICON_SIZE} className="drag-handle" />}
      />
    </div>
  );
}
