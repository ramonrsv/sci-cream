/** Width and height (px) of a line swatch; the line runs across its middle */
const LINE_SWATCH_WIDTH = 16;
const LINE_SWATCH_HEIGHT = 8;
/** Stroke width (px) of a line swatch */
const LINE_SWATCH_STROKE = 2;

/**
 * One entry of a {@link ChartLegend}: a series' name and how the chart draws it, as a `dot` for a
 * filled series (bars, a recipe's color) or a `line` for a stroked one, with `dash` its pattern.
 */
export interface LegendEntry {
  label: string;
  color: string;
  swatch: "dot" | "line";
  dash?: number[];
}

/**
 * A chart's legend as a strip at the foot of its panel, like the Overview and Balancing legends:
 * a swatch and a name per series, wrapping onto more lines as they run out of room. A long name,
 * such as a recipe's, is cut short with its whole text on hover.
 */
export function ChartLegend({ entries, testId }: { entries: LegendEntry[]; testId?: string }) {
  return (
    <div
      className="border-brd text-secondary flex shrink-0 flex-wrap gap-x-4 gap-y-1 border-t px-3 py-1.5 text-xs"
      data-testid={testId}
    >
      {entries.map(({ label, color, swatch, dash }, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1.5" data-swatch={swatch}>
          {swatch === "dot" ? (
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden
            />
          ) : (
            <svg
              width={LINE_SWATCH_WIDTH}
              height={LINE_SWATCH_HEIGHT}
              className="shrink-0"
              aria-hidden
            >
              <line
                x1={0}
                x2={LINE_SWATCH_WIDTH}
                y1={LINE_SWATCH_HEIGHT / 2}
                y2={LINE_SWATCH_HEIGHT / 2}
                stroke={color}
                strokeWidth={LINE_SWATCH_STROKE}
                strokeDasharray={dash?.length ? dash.join(" ") : undefined}
              />
            </svg>
          )}
          <span className="max-w-40 truncate" title={label}>
            {label}
          </span>
        </span>
      ))}
    </div>
  );
}
