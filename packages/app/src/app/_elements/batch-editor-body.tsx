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
import { useRetainedState } from "@/lib/hooks/use-retained-state";
import { leafKey, STORAGE_KEYS } from "@/lib/storage-keys";

/**
 * Body of the batch editor: the {@link BatchBuilder}, with the batch's details and recipes, then
 * its notes and its {@link BatchChecklist}.
 *
 * From `md` up the builder stays in view, and the checklist and the notes each get a tab under it,
 * which fills the height it leaves. On a phone all three are stacked, and the editor scrolls. It is
 * one render tree at every width: CSS hides the other tab's part, so what is typed in the notes is
 * there on going back to them, and resizing remounts nothing.
 */
export function BatchEditorBody({
  selection,
  batch,
  sources,
  onChange,
  checked,
  onToggle,
}: {
  selection: BatchSelection;
  /** The batch that `selection` makes. */
  batch: Batch;
  sources: AddableRecipe[];
  onChange: (selection: BatchSelection) => void;
  checked: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  const id = useId();
  const isNarrow = useIsNarrow();
  const [shownTab, setShownTab] = useRetainedState<BatchTab>(
    leafKey(STORAGE_KEYS.makeRecipeBatch, "tab"),
    BatchTab.Checklist,
  );

  /** Class that hides the part of `tab` on a wide screen unless it is open. */
  const hiddenClass = (tab: BatchTab) => (tab === shownTab ? "" : "md:hidden");
  /** Attributes of the part of `tab`: a tab's panel on a wide screen, nothing special on a phone. */
  const panelProps = (tab: BatchTab) => (isNarrow ? {} : tabPanelProps(id, tab));

  return (
    <>
      <BatchBuilder selection={selection} batch={batch} sources={sources} onChange={onChange} />
      {!isNarrow && (
        <TabBar
          id={id}
          value={shownTab}
          onChange={setShownTab}
          tabs={[{ value: BatchTab.Checklist }, { value: BatchTab.Notes }]}
          ariaLabel="Batch"
        />
      )}
      {/* Each part shrinks to the height left, where it scrolls; the floor keeps it usable, past
          which the editor scrolls. */}
      <div
        {...panelProps(BatchTab.Notes)}
        className={`tab-panel flex flex-col gap-2 md:min-h-50 md:flex-1 ${hiddenClass(BatchTab.Notes)}`}
      >
        <span className="text-secondary text-xs font-medium tracking-wide uppercase md:hidden">
          Notes
        </span>
        <MarkdownField
          value={selection.notes ?? ""}
          onChange={(notes) => onChange({ ...selection, notes })}
          ariaLabel="Notes"
          placeholder="Procedure notes — ageing, churn temperature, observations…"
          className="markdown-field-fill"
          boxClassName="min-h-20 max-md:max-h-60 overflow-y-auto"
          testId="batch-notes"
          persistKey={STORAGE_KEYS.makeRecipeNotes}
        />
      </div>
      <div
        {...panelProps(BatchTab.Checklist)}
        className={`tab-panel flex flex-col md:min-h-50 md:flex-1 ${hiddenClass(BatchTab.Checklist)}`}
      >
        <BatchChecklist batch={batch} checked={checked} onToggle={onToggle} />
      </div>
    </>
  );
}
