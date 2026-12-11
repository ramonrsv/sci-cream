"use client";

import { useId, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/** Props for {@link Foldable} */
export interface FoldableProps {
  /** Names the content, beside the fold button in either state, such as "Profile" */
  label: string;
  /** A one-line stand-in for the content, shown after the label while folded */
  summary: ReactNode;
  /** Whether it starts unfolded */
  defaultOpen?: boolean;
  /** Where to remember whether it's folded, across visits; not remembered without one */
  persistKey?: string;
  /** Prefixes the test ids of the block and its button */
  testIdPrefix?: string;
  children: ReactNode;
}

/**
 * A block of controls that folds down to its label and a one-line summary, for a panel that wants
 * its room back. A chevron button before the label folds and unfolds it.
 */
export function Foldable({
  label,
  summary,
  defaultOpen = true,
  persistKey,
  testIdPrefix,
  children,
}: FoldableProps) {
  const [open, setOpen] = usePersistedState(persistKey, defaultOpen, {
    isValid: (value) => typeof value === "boolean",
  });
  const contentId = useId();
  return (
    <div data-testid={testIdPrefix} data-open={open}>
      <button
        type="button"
        className="flex w-full min-w-0 cursor-pointer items-center gap-1 text-left"
        aria-expanded={open}
        aria-controls={contentId}
        title={open ? `Fold the ${label.toLowerCase()}` : `Unfold the ${label.toLowerCase()}`}
        onClick={() => setOpen(!open)}
        data-testid={testIdPrefix && `${testIdPrefix}-toggle`}
      >
        <ChevronRight
          size={COMPONENT_ACTION_ICON_SIZE - 6}
          className={`text-secondary shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
          aria-hidden
        />
        <span className="text-secondary shrink-0">{label}</span>
        {!open && <span className="ml-1.5 min-w-0 truncate font-medium">{summary}</span>}
      </button>
      {open && (
        <div id={contentId} className="pt-1.5">
          {children}
        </div>
      )}
    </div>
  );
}
