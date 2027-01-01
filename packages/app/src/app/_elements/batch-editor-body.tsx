"use client";

import { useId } from "react";

import { MarkdownField } from "@/app/_elements/markdown";
import { TabBar, tabPanelProps } from "@/app/_elements/tabs";
import { BatchBuilder } from "@/app/_elements/tables/batch-builder";
import { BatchChecklist } from "@/app/_elements/tables/batch-checklist";
import type { Batch } from "@/lib/batch/batch";
import type { AddableRecipe, BatchSelection } from "@/lib/batch/builder";
import { BatchTab } from "@/lib/batch/tab";
import { useIsNarrow } from "@/lib/hooks/use-is-narrow";
import { STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Body of the batch editor: the {@link BatchBuilder}, with the batch's details and recipes, then
 * its {@link BatchChecklist} and its notes, in tabs that each fill the height left.
 *
 * On a phone the builder has a tab too, Setup, the first. From `md` up it stays in view above the
 * tabs. The open tab's part is the only one shown, but all stay mounted, so what is typed in the
 * notes is there on going back to them, and resizing remounts none of the parts.
 */
export function BatchEditorBody({
  selection,
  batch,
  sources,
  onChange,
  checked,
  onToggle,
  tab,
  onTabChange,
}: {
  selection: BatchSelection;
  /** The batch that `selection` makes. */
  batch: Batch;
  sources: AddableRecipe[];
  onChange: (selection: BatchSelection) => void;
  checked: ReadonlySet<string>;
  onToggle: (key: string) => void;
  /** The tab picked last; Setup counts as Checklist on a wide screen, where it has no tab. */
  tab: BatchTab;
  onTabChange: (tab: BatchTab) => void;
}) {
  const id = useId();
  const isNarrow = useIsNarrow();
  const shownTab = !isNarrow && tab === BatchTab.Setup ? BatchTab.Checklist : tab;
  const tabs = Object.values(BatchTab).filter((value) => isNarrow || value !== BatchTab.Setup);

  const tabBar = (
    <TabBar
      id={id}
      value={shownTab}
      onChange={onTabChange}
      tabs={tabs.map((value) => ({ value }))}
      ariaLabel="Batch"
    />
  );

  return (
    <>
      {isNarrow && tabBar}
      <div
        {...(isNarrow && tabPanelProps(id, BatchTab.Setup))}
        className="tab-panel"
        hidden={isNarrow && shownTab !== BatchTab.Setup}
      >
        <BatchBuilder selection={selection} batch={batch} sources={sources} onChange={onChange} />
      </div>
      {!isNarrow && tabBar}
      {/* Each part shrinks to the height left, where it scrolls; the floor keeps it usable, past
          which the editor scrolls. */}
      <div
        {...tabPanelProps(id, BatchTab.Checklist)}
        className="tab-panel flex min-h-50 flex-1 flex-col"
        hidden={shownTab !== BatchTab.Checklist}
      >
        <BatchChecklist batch={batch} checked={checked} onToggle={onToggle} />
      </div>
      <div
        {...tabPanelProps(id, BatchTab.Notes)}
        className="tab-panel flex min-h-50 flex-1 flex-col"
        hidden={shownTab !== BatchTab.Notes}
      >
        <MarkdownField
          value={selection.notes ?? ""}
          onChange={(notes) => onChange({ ...selection, notes })}
          ariaLabel="Notes"
          placeholder="Procedure notes — ageing, churn temperature, observations…"
          className="markdown-field-fill"
          boxClassName="min-h-20 overflow-y-auto"
          testId="batch-notes"
          persistKey={STORAGE_KEYS.makeRecipeNotes}
        />
      </div>
    </>
  );
}
