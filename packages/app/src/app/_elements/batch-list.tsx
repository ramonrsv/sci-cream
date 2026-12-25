"use client";

import { type ReactNode } from "react";
import { Star } from "lucide-react";

import { BatchLegend } from "@/app/_elements/tables/batch-checklist";
import type { Batch } from "@/lib/batch/batch";
import { savedBatchToBatch } from "@/lib/batch/builder";
import { LIST_ITEM_MARKER_ICON_SIZE } from "@/lib/styles/sizes";
import type { SavedBatchJson } from "@/lib/data/batches";

/** Plural noun for a recipe count, so "1 recipe" reads right alongside "3 recipes". */
function recipeCountLabel(count: number): string {
  return `${String(count)} ${count === 1 ? "recipe" : "recipes"}`;
}

/** A batch as a list shows it, the whole of it one button. */
function BatchItem({
  batch,
  favourite,
  active,
  titleMark,
  progress,
  onClick,
  testId,
}: {
  batch: Batch;
  favourite?: boolean;
  /** Whether it is the batch in the editor. */
  active: boolean;
  /** What comes before the title, e.g. whether it is saved. */
  titleMark?: ReactNode;
  /** How much of it is weighed, in words. */
  progress?: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`search-list-item flex flex-col gap-1.5 ${active ? "search-list-item-active" : ""}`}
      data-testid={testId}
    >
      <div className="flex items-center gap-1.5">
        {titleMark}
        <span className="text-primary block truncate text-sm font-medium">
          {batch.title || "Untitled batch"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {favourite && (
          <Star
            size={LIST_ITEM_MARKER_ICON_SIZE}
            fill="currentColor"
            className="text-secondary shrink-0"
            aria-label="Favourite"
            data-testid="favourite-marker"
          />
        )}
        <span className="meta-tag">{batch.date}</span>
        <span className="text-secondary text-xs">{recipeCountLabel(batch.recipes.length)}</span>
        {progress && <span className="text-secondary text-xs tabular-nums">{progress}</span>}
      </div>
      {batch.recipes.length > 0 && <BatchLegend recipes={batch.recipes} />}
    </button>
  );
}

/**
 * The batch in the editor, as a phone shows it above the saved ones: a draft is in no list, and a
 * saved one may be far down its own. Shows the batch as edited, not as last saved.
 */
export function CurrentBatch({
  batch,
  favourite,
  titleMark,
  progress,
  onOpen,
}: {
  batch: Batch;
  favourite?: boolean;
  titleMark?: ReactNode;
  progress?: string;
  onOpen: () => void;
}) {
  return (
    <section className="flex flex-col gap-1.5" data-testid="current-batch">
      <h2 className="list-count">Current batch</h2>
      <BatchItem
        batch={batch}
        favourite={favourite}
        active
        titleMark={titleMark}
        progress={progress}
        onClick={onOpen}
        testId="current-batch-open"
      />
    </section>
  );
}

/**
 * The user's saved batches, each loadable into the editor; the {@link selectedId} one is marked as
 * being edited. Presentational: the page owns loading and deletion (the latter from the editor).
 */
export function BatchList({
  batches,
  onLoad,
  selectedId,
  emptyMessage = "No saved batches yet. Save one from the Make page.",
}: {
  batches: SavedBatchJson[];
  onLoad: (batch: SavedBatchJson) => void;
  selectedId?: number;
  emptyMessage?: string;
}) {
  if (batches.length === 0) {
    return (
      <p className="text-secondary p-4 text-sm" data-testid="batch-list-empty">
        {emptyMessage}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2" data-testid="batch-list">
      {batches.map((saved) => (
        <li
          key={saved.id}
          aria-current={saved.id === selectedId ? "true" : undefined}
          data-testid={`batch-list-item-${String(saved.id)}`}
        >
          <BatchItem
            batch={savedBatchToBatch(saved)}
            favourite={saved.favourite}
            active={saved.id === selectedId}
            onClick={() => onLoad(saved)}
            testId={`batch-open-${String(saved.id)}`}
          />
        </li>
      ))}
    </ul>
  );
}
