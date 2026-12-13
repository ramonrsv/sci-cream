"use client";

import { Select } from "@/app/_elements/selects/select";

/**
 * An invisible, single-row stand-in that occupies the same height as a selects toolbar.
 *
 * Placed at the top of a column sitting beside a `*View` (which renders a toolbar above its
 * content), it pushes the column's content down by exactly the toolbar's height — so the two line
 * up regardless of how tall the toolbar actually renders, with no hardcoded offset.
 *
 * Placed in a toolbar line with `className` "-mr-1.5 w-0 overflow-hidden", it keeps the line a
 * select's height without taking room in it. Being invisible, its select takes no focus.
 */
export function ToolbarSpacer({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`invisible flex items-center ${className}`}
      data-testid="toolbar-spacer"
    >
      <Select value={0} onChange={() => undefined} options={[{ value: 0, label: " " }]} />
    </div>
  );
}
