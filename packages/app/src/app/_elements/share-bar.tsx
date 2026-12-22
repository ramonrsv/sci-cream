/** Shares under this percent draw as a fixed sliver, and their legend entry drops the percent */
const SLIVER_BELOW_PERCENT = 1;

/** A share's percent to one decimal, without a trailing `.0`, or `<0.1` when it rounds to zero */
export function formatSharePercent(percent: number): string {
  if (percent > 0 && percent < 0.05) return "<0.1";
  return percent.toFixed(1).replace(/\.0$/, "");
}

/** One segment of a {@link ShareBar}, its share a percent of the whole */
export interface ShareSegment {
  /** Unique within the bar, set as the segment's `data-<dataAttr>` attribute */
  id: string;
  /** Name in the legend and in the bar's label */
  name: string;
  percent: number;
  /** CSS color of the segment and of its legend swatch */
  color: string;
}

/**
 * A thin bar, a segment per share sized by its percent, over a legend naming each. A share under
 * 1% draws as a visible sliver, its legend entry leaving the percent to the bar's label, which
 * reads `label` followed by every share. Renders nothing without segments.
 */
export function ShareBar({
  label,
  segments,
  dataAttr,
  testId,
}: {
  label: string;
  segments: ShareSegment[];
  dataAttr: string;
  testId: string;
}) {
  if (segments.length === 0) return null;

  const shares = segments.map((s) => `${s.name} ${formatSharePercent(s.percent)}%`).join(", ");
  const isSliver = (segment: ShareSegment) => segment.percent < SLIVER_BELOW_PERCENT;

  return (
    <div className="mb-3" data-testid={testId}>
      <div
        role="img"
        aria-label={`${label}: ${shares}`}
        className="mb-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
      >
        {segments.map((segment) => (
          <span
            key={segment.id}
            {...{ [`data-${dataAttr}`]: segment.id }}
            style={{
              flex: isSliver(segment) ? "0 0 3px" : `${segment.percent} 0 0`,
              backgroundColor: segment.color,
            }}
          />
        ))}
      </div>
      <ul className="text-secondary flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-hidden>
        {segments.map((segment) => (
          <li key={segment.id} className="flex items-center gap-1.25">
            <span
              className="size-2 shrink-0 rounded-xs"
              style={{ backgroundColor: segment.color }}
            />
            {segment.name}
            {!isSliver(segment) && ` ${formatSharePercent(segment.percent)}%`}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A cell's share of its column's total as a thin line under it, in `color`, drawn by `.cell-line`.
 * Put it in the cell, made `relative`. Its width is `fraction` (0 to 1, clamped) of the cell's; it
 * is `aria-hidden`, as the cell states its value as a number.
 */
export function CellLine({ fraction, color }: { fraction: number; color: string }) {
  const share = Math.min(Math.max(fraction, 0), 1);
  return (
    <span
      className="cell-line"
      style={{ "--share": share, backgroundColor: color } as React.CSSProperties}
      data-share={share}
      aria-hidden
    />
  );
}

/**
 * A row's share of the whole as a thin line under it, in `color`, drawn by `.share-line`. Put it in
 * the row's first cell, made `relative`, inside an `@container` as wide as the table. Its width is
 * `fraction` (0 to 1, clamped) of the row's; it is `aria-hidden`, as the row states its share as a
 * number too. `className` can place it otherwise, such as nearer the bottom of a shorter row.
 */
export function ShareLine({
  fraction,
  color,
  className,
}: {
  fraction: number;
  color: string;
  className?: string;
}) {
  const share = Math.min(Math.max(fraction, 0), 1);
  return (
    <span
      className={className === undefined ? "share-line" : `share-line ${className}`}
      style={{ "--share": share, backgroundColor: color } as React.CSSProperties}
      data-share={share}
      aria-hidden
    />
  );
}
