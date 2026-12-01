"use client";

import type { Layout, LayoutItem } from "react-grid-layout";

import { CopyButton } from "@/app/_elements/copyable-field";
import { GRID_COLS, formatLayoutItems } from "@/lib/calculator-grid";

/** A grid item's key, position, and size, overlaid on its corner */
export function GridDebugLabel({ i, layout }: { i: string; layout: Layout }) {
  const item: LayoutItem | undefined = layout.find((it) => it.i === i);
  const text = item
    ? `${i} · x ${item.x} y ${item.y} · w ${item.w} h ${item.h}`
    : `${i} · not in layout`;

  return (
    <div className="grid-debug pointer-events-none absolute bottom-1 left-1 z-50 px-1.5 py-0.5">
      {text}
    </div>
  );
}

/** The active breakpoint, its columns, and the grid width, with a copy of its layout */
export function GridDebugBar({
  breakpoint,
  cols,
  width,
  layout,
}: {
  breakpoint: keyof typeof GRID_COLS;
  cols: number;
  width: number;
  layout: Layout;
}) {
  return (
    <div className="grid-debug fixed right-4 bottom-4 z-50 flex items-center gap-2 px-2 py-1">
      <span>{`${breakpoint} · ${cols} cols · ${Math.round(width)}px`}</span>
      <CopyButton
        text={formatLayoutItems(layout, breakpoint)}
        label="Copy layout"
        testId="grid-debug-copy"
      />
    </div>
  );
}
