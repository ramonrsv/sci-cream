"use client";

import { useState } from "react";

import { Color, getCssColor } from "@/lib/styles/colors";
import { COLUMN_CHART_HEIGHT_PX } from "@/lib/styles/sizes";

/** Room (px) above the tallest column for its value. */
const VALUE_ROOM = 20;
/** Gap (px) between a column and the value over it. */
const VALUE_GAP = 5;
/** Font size (px) of a value. */
const FONT_SIZE = 12;
/** Corner radius (px) of a column's top. */
const RADIUS = 3;
/** How much of its slot a column fills, the rest being the gap to its neighbors. */
const COLUMN_SHARE = 0.82;
/** Opacity of the columns beside the one pointed at. */
const DIMMED = 0.5;

/** A position along the chart's width, `share` being 0 to 1. */
const percent = (share: number) => `${String(share * 100)}%`;

/** `1,206`, grouped the same on the server and in any browser. */
const formatValue = (value: number) => value.toLocaleString("en");

/** One column of a {@link ColumnChart}. */
export interface ChartColumn {
  /** What it stands for, such as a date, unique within the chart */
  name: string;
  value: number;
}

/**
 * Counts over time as a column each, oldest first, scaled to the largest. The latest shows its
 * value, until a pointer picks another, whose name then shows between the first and last below.
 *
 * To a screen reader it is one image, its name `label` followed by every column and value. Columns
 * are placed by percent, so it fits any width unmeasured, and the server draws it whole.
 */
export function ColumnChart({ label, columns }: { label: string; columns: ChartColumn[] }) {
  const [pointedAt, setPointedAt] = useState<number | undefined>(undefined);
  if (columns.length === 0) return null;

  const last = columns.length - 1;
  const valued = pointedAt ?? last;
  const slot = 1 / columns.length;
  const max = Math.max(1, ...columns.map(({ value }) => value));
  const heightOf = (value: number) => (value / max) * (COLUMN_CHART_HEIGHT_PX - VALUE_ROOM);
  const values = columns.map(({ name, value }) => `${name} ${formatValue(value)}`).join(", ");

  return (
    <div role="img" aria-label={`${label}: ${values}`}>
      <svg
        width="100%"
        height={COLUMN_CHART_HEIGHT_PX}
        className="block overflow-visible"
        onPointerLeave={(e) => {
          // A finger leaves as it lifts, which would hide the value that a tap asked for
          if (e.pointerType !== "touch") setPointedAt(undefined);
        }}
      >
        {/* Clips what reaches below the baseline, so that only a column's top corners are round */}
        <svg width="100%" height={COLUMN_CHART_HEIGHT_PX}>
          {columns.map(({ name, value }, i) => (
            <g
              key={name}
              data-testid="chart-column"
              onPointerEnter={() => setPointedAt(i)}
              onPointerDown={() => setPointedAt(i)}
            >
              <rect
                x={percent(i * slot)}
                width={percent(slot)}
                height={COLUMN_CHART_HEIGHT_PX}
                fill="transparent"
              />
              <rect
                x={percent((i + (1 - COLUMN_SHARE) / 2) * slot)}
                y={COLUMN_CHART_HEIGHT_PX - heightOf(value)}
                width={percent(COLUMN_SHARE * slot)}
                height={heightOf(value) + RADIUS}
                rx={RADIUS}
                fill={getCssColor(Color.GraphBlue)}
                opacity={pointedAt === undefined || pointedAt === i ? 1 : DIMMED}
                data-part="bar"
              />
            </g>
          ))}
        </svg>
        <text
          x={percent((valued + 0.5) * slot)}
          y={COLUMN_CHART_HEIGHT_PX - heightOf(columns[valued].value) - VALUE_GAP}
          textAnchor="middle"
          fontSize={FONT_SIZE}
          className="pointer-events-none fill-current font-medium tabular-nums"
          data-part="value"
        >
          {formatValue(columns[valued].value)}
        </text>
      </svg>
      <div className="border-brd text-txt-sec flex justify-between border-t pt-1 text-xs">
        <span>{columns[0].name}</span>
        {valued > 0 && valued < last && <span>{columns[valued].name}</span>}
        {last > 0 && <span>{columns[last].name}</span>}
      </div>
    </div>
  );
}
