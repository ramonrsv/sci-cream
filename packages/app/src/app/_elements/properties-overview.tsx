"use client";

import { ReactNode } from "react";

import type { IssueView } from "@workspace/sci-cream";

import { IssuesChip } from "@/app/_elements/issues-chip";
import { ProfileEditor, type ProfileProps } from "@/app/_elements/profile-editor";

/**
 * The main recipe's overview, opening with the profile it's graded against, under a toolbar
 * holding `toolbarPrefix`, such as a panel's drag handle, and a chip of the issues composing the
 * profile's ranges, where there are any
 */
export function PropertiesOverviewView({
  profile,
  issues,
  toolbarPrefix,
}: {
  profile: ProfileProps;
  issues: readonly IssueView[];
  toolbarPrefix?: ReactNode;
}) {
  return (
    <div id="properties-overview-view" className="flex h-full flex-col">
      <div className="toolbar">
        {toolbarPrefix}
        {issues.length > 0 && (
          <IssuesChip label="Profile issues" issues={issues} className="ml-auto pr-1.5" />
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-1.5 text-sm">
        <ProfileEditor {...profile} />
      </div>
    </div>
  );
}
