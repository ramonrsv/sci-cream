import type { KeyboardEvent } from "react";

import {
  Color,
  ThemeColor,
  RANGE_BAND_ALPHA,
  getCssColor,
  statusInkCss,
} from "@/lib/styles/colors";
import { formatCompositionValue } from "@/lib/comp-value-format";

import type { PropKey } from "@workspace/sci-cream";

/**
 * Whether the main recipe's bar wears its status color. When `false` it is drawn in the text color
 * and only its printed value carries the status, so the colored range bands never clash with it.
 */
const STATUS_COLORED_BAR = true;

/** Thickness (px) of the main recipe's bar. */
const BAR_THICKNESS = 6;
/** Padding (px) between a band's edge and the marks inside it, across the value axis. */
const BAND_PAD = 4;
/** Corner radius (px) of a property's track. */
const TRACK_RADIUS = 3;
/** Width (px) of a reference recipe's line. */
const REF_LINE_WIDTH = 2;
/** Gap (px) between the main bar and the first reference line. */
const REF_GAP = 3;
/** Distance (px) between the centers of two neighboring reference lines. */
const REF_PITCH = 5;
/** Length (px) of the tick across the end of a reference line. */
const REF_TICK_LENGTH = 7;
/** Width (px) of the tick across the end of a reference line. */
const REF_TICK_WIDTH = 1.5;
/** How far (px) the target tick reaches past each side of the main bar. */
const TARGET_OVERHANG = 3;
/** Width (px) of the target tick. */
const TARGET_WIDTH = 2.5;
/** Width (px) of the surface-colored gap drawn around the target tick, so it reads on the bar. */
const TARGET_HALO = 1.5;

/** Font size (px) of property names and values. */
const FONT_SIZE = 12;
/** Rough width of one character as a fraction of the font size, to fit labels without measuring. */
const CHAR_WIDTH = 0.56;
/** Height (px) of the row of values above vertical columns. */
const VALUE_ROW = 20;
/** Height (px) given to the property names under vertical columns, two lines of them. */
const NAME_ROWS = 2 * FONT_SIZE + 10;
/** Narrowest column (px) that still prints its value above it; the readout has it otherwise. */
const MIN_VALUE_COLUMN = 30;
/**
 * Widest name column (px) in horizontal rows, and the share of the width it may take. Within those,
 * the column is as wide as its longest name, so the tracks take the rest.
 */
const NAME_COLUMN_MAX = 112;
const NAME_COLUMN_SHARE = 0.32;
/** Width (px) of the value column in horizontal rows. */
const VALUE_COLUMN = 48;
/** Tallest horizontal row (px). */
const MAX_ROW = 40;

/** A tint of `color` at `share` (0–1) over the panel, opaque so stacked fills don't mix. */
function tint(color: string, share: number): string {
  const surface = getCssColor(ThemeColor.Surface);
  return `color-mix(in oklab, ${color} ${String(share * 100)}%, ${surface})`;
}

/**
 * Fills of a property's track: the neutral track over its whole scale, the acceptable range in
 * yellow and the ideal range in green, at {@link RangeMeter}'s band strength.
 */
const TRACK_FILL = tint(getCssColor(ThemeColor.TextSecondary), 0.16);
const ACCEPTABLE_FILL = tint(getCssColor(Color.GraphYellow), RANGE_BAND_ALPHA);
const IDEAL_FILL = tint(getCssColor(Color.GraphGreen), RANGE_BAND_ALPHA);
/** Fill behind the property the readout shows. */
const FOCUS_FILL = tint(getCssColor(ThemeColor.TextSecondary), 0.1);

/** Color of each reference recipe's line, in order: the first darker than the second. */
const REF_COLORS = [
  getCssColor(ThemeColor.TextSecondary),
  tint(getCssColor(ThemeColor.TextSecondary), 0.6),
];

/** Color of the `index`-th reference recipe's line. */
export function refColor(index: number): string {
  return REF_COLORS[Math.min(index, REF_COLORS.length - 1)];
}

/** The values and scale of one property, all of them in real units, ready to draw. */
export interface PropMeter {
  propKey: PropKey;
  label: string;
  range?: { min: number; max: number };
  ideal?: { min: number; max: number };
  mainValue?: number;
  refValues: (number | undefined)[];
  target?: number;
  status: Color;
  /** Position (0–100) of a real value along this property's track. */
  pct: (value: number) => number;
}

/** Width (px) across the value axis of a track holding the main bar and `refCount` lines. */
export function trackThickness(refCount: number): number {
  const lines = refCount > 0 ? REF_GAP + (refCount - 1) * REF_PITCH + REF_LINE_WIDTH : 0;
  return 2 * BAND_PAD + BAR_THICKNESS + lines;
}

/**
 * Height (px) of the plot's SVG in a `height` px container: horizontal rows shrink to fit it down
 * to a minimum pitch, past which the SVG grows taller than it and the container has to scroll.
 */
export function plotHeight({
  height,
  count,
  refCount,
  horizontal,
}: {
  height: number;
  /** Properties plotted, at least one */
  count: number;
  refCount: number;
  horizontal: boolean;
}): number {
  return horizontal ? Math.max(height, rowPitch(height, count, refCount) * count) : height;
}

/** Spacing (px) of horizontal rows in a `height` px container: up to {@link MAX_ROW}, to fit. */
function rowPitch(height: number, count: number, refCount: number): number {
  return Math.max(trackThickness(refCount) + 6, Math.min(MAX_ROW, height / count));
}

/** Text cut to fit `width` px at {@link FONT_SIZE}, with an ellipsis when cut. */
function fitText(text: string, width: number): string {
  const max = Math.floor(width / (FONT_SIZE * CHAR_WIDTH));
  if (text.length <= max) return text;
  return max <= 1 ? "" : `${text.slice(0, max - 1)}…`;
}

/** A vertical column's name over at most two lines of `width` px, cut short where it can't fit. */
function wrapName(text: string, width: number): string[] {
  if (text.length * FONT_SIZE * CHAR_WIDTH <= width) return [text];
  const space = text.indexOf(" ");
  if (space < 0) return [fitText(text, width)];
  return [fitText(text.slice(0, space), width), fitText(text.slice(space + 1), width)];
}

/** One line naming a property and each of its values, for hover and for screen readers. */
export function describeMeter(m: PropMeter, names: string[]): string {
  const fmt = (v: number | undefined) => (v === undefined ? "–" : formatCompositionValue(v).trim());
  const parts = [`${names[0]} ${fmt(m.mainValue)}`];
  m.refValues.forEach((v, j) => parts.push(`${names[j + 1]} ${fmt(v)}`));
  if (m.target !== undefined) parts.push(`Target ${fmt(m.target)}`);
  return `${m.label}: ${parts.join(", ")}`;
}

/**
 * The SVG of {@link PropertiesBarChart}, laid out for a `width` by `height` px container: one
 * column per property, or one row when `horizontal`. Each property is a `<g>` named by its key, its
 * marks carrying `data-part` and, on the value axis, `data-pct`, their position on the track.
 */
export function PropertiesPlot({
  meters,
  names,
  width,
  height,
  horizontal,
  focusKey,
  onFocusKey,
}: {
  meters: PropMeter[];
  /** The main recipe's name, then each reference's */
  names: string[];
  width: number;
  height: number;
  horizontal: boolean;
  /** The property the readout shows, highlighted here */
  focusKey: PropKey | null;
  onFocusKey: (key: PropKey | null) => void;
}) {
  const count = Math.max(1, meters.length);
  const track = trackThickness(names.length - 1);

  // The value axis runs from `base` to `end` px; each property's track is centered at `center(i)`
  // across it. Vertical columns grow up from the base, horizontal rows right from it.
  let base: number, end: number, pitch: number, start: number, svgHeight: number;
  if (horizontal) {
    const longest = Math.max(0, ...meters.map((m) => m.label.length));
    const nameWidth = Math.min(
      Math.ceil(longest * FONT_SIZE * CHAR_WIDTH),
      NAME_COLUMN_MAX,
      width * NAME_COLUMN_SHARE,
    );
    base = nameWidth + 8;
    end = Math.max(base + 1, width - VALUE_COLUMN - 6);
    pitch = rowPitch(height, count, names.length - 1);
    start = 0;
    svgHeight = plotHeight({ height, count, refCount: names.length - 1, horizontal });
  } else {
    base = height - NAME_ROWS;
    end = VALUE_ROW + 4;
    pitch = width / count;
    start = 0;
    svgHeight = height;
  }
  const center = (i: number) => start + pitch * (i + 0.5);
  const at = (pct: number) => base + ((end - base) * pct) / 100;

  /** A rect spanning `from`..`to` px on the value axis and `cross`..`cross + thick` across it. */
  const span = (from: number, to: number, cross: number, thick: number) =>
    horizontal
      ? { x: Math.min(from, to), y: cross, width: Math.abs(to - from), height: thick }
      : { x: cross, y: Math.min(from, to), width: thick, height: Math.abs(to - from) };

  /** A segment across the value axis at `pos` px, from `cross` reaching `length` px. */
  const across = (pos: number, cross: number, length: number) =>
    horizontal
      ? { x1: pos, x2: pos, y1: cross, y2: cross + length }
      : { x1: cross, x2: cross + length, y1: pos, y2: pos };

  const nameWidth = horizontal ? base - 8 : pitch - 4;

  /** A property's whole column or row, for its highlight and for the pointer to land on. */
  const cell = (i: number) =>
    horizontal
      ? { x: 0, y: center(i) - pitch / 2, width, height: pitch }
      : { x: center(i) - pitch / 2, y: 0, width: pitch, height: svgHeight };

  /** Steps the focused property with the arrow keys, Home and End. */
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (meters.length === 0) return;
    const at = meters.findIndex((m) => m.propKey === focusKey);
    const last = meters.length - 1;
    const next: Record<string, number> = {
      ArrowRight: at < 0 ? 0 : Math.min(last, at + 1),
      ArrowDown: at < 0 ? 0 : Math.min(last, at + 1),
      ArrowLeft: at < 0 ? last : Math.max(0, at - 1),
      ArrowUp: at < 0 ? last : Math.max(0, at - 1),
      Home: 0,
      End: last,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    onFocusKey(meters[next[e.key]].propKey);
  };

  return (
    <svg
      width={width}
      height={svgHeight}
      viewBox={`0 0 ${String(width)} ${String(svgHeight)}`}
      className="focus-visible:ring-foc block rounded-sm outline-none focus-visible:ring-2"
      role="group"
      aria-label="Compare chart. Use the arrow keys to read each property's values."
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        // Tabbing in starts on the first property; a click or tap has already picked one.
        if (focusKey !== null || meters.length === 0) return;
        if (e.currentTarget.matches(":focus-visible")) onFocusKey(meters[0].propKey);
      }}
      onBlur={() => onFocusKey(null)}
      onPointerLeave={(e) => {
        if (document.activeElement !== e.currentTarget) onFocusKey(null);
      }}
    >
      {meters.map((m, i) => {
        const c = center(i);
        const trackStart = c - track / 2;
        const barStart = trackStart + BAND_PAD;
        const lineCenter = (j: number) =>
          barStart + BAR_THICKNESS + REF_GAP + j * REF_PITCH + REF_LINE_WIDTH / 2;
        const statusFill = getCssColor(m.status);
        const barFill = STATUS_COLORED_BAR ? statusFill : getCssColor(ThemeColor.TextPrimary);
        const valueText =
          m.mainValue === undefined ? "" : formatCompositionValue(m.mainValue).trim();
        const valueInk = statusInkCss(m.status) ?? getCssColor(ThemeColor.TextPrimary);
        const nameInk = getCssColor(ThemeColor.TextSecondary);

        return (
          <g
            key={m.propKey}
            data-testid="properties-chart-prop"
            data-key={m.propKey}
            data-focused={m.propKey === focusKey || undefined}
          >
            <title>{describeMeter(m, names)}</title>
            {m.propKey === focusKey && (
              <rect {...cell(i)} rx={4} fill={FOCUS_FILL} data-part="focus" />
            )}
            <rect
              {...span(at(0), at(100), trackStart, track)}
              rx={TRACK_RADIUS}
              fill={TRACK_FILL}
              data-part="track"
            />
            {m.range && (
              <rect
                {...span(at(m.pct(m.range.min)), at(m.pct(m.range.max)), trackStart, track)}
                fill={m.ideal ? ACCEPTABLE_FILL : IDEAL_FILL}
                data-part="acceptable"
                data-from={m.pct(m.range.min)}
                data-to={m.pct(m.range.max)}
              />
            )}
            {m.ideal && (
              <rect
                {...span(at(m.pct(m.ideal.min)), at(m.pct(m.ideal.max)), trackStart, track)}
                fill={IDEAL_FILL}
                data-part="ideal"
                data-from={m.pct(m.ideal.min)}
                data-to={m.pct(m.ideal.max)}
              />
            )}
            {m.mainValue !== undefined && (
              <rect
                {...span(at(0), at(m.pct(m.mainValue)), barStart, BAR_THICKNESS)}
                fill={m.status === Color.GraphGray ? statusFill : barFill}
                data-part="bar"
                data-pct={m.pct(m.mainValue)}
                data-status={m.status}
              />
            )}
            {m.refValues.map((value, j) => {
              if (value === undefined) return null;
              const pos = at(m.pct(value));
              const lc = lineCenter(j);
              return (
                <g key={j} data-part="ref" data-ref={j} data-pct={m.pct(value)}>
                  <rect
                    {...span(at(0), pos, lc - REF_LINE_WIDTH / 2, REF_LINE_WIDTH)}
                    fill={refColor(j)}
                  />
                  <line
                    {...across(pos, lc - REF_TICK_LENGTH / 2, REF_TICK_LENGTH)}
                    stroke={refColor(j)}
                    strokeWidth={REF_TICK_WIDTH}
                  />
                </g>
              );
            })}
            {m.target !== undefined && (
              <g data-part="target" data-pct={m.pct(m.target)}>
                <line
                  {...across(
                    at(m.pct(m.target)),
                    barStart - TARGET_OVERHANG - TARGET_HALO,
                    BAR_THICKNESS + 2 * (TARGET_OVERHANG + TARGET_HALO),
                  )}
                  stroke={getCssColor(ThemeColor.Surface)}
                  strokeWidth={TARGET_WIDTH + 2 * TARGET_HALO}
                />
                <line
                  {...across(
                    at(m.pct(m.target)),
                    barStart - TARGET_OVERHANG,
                    BAR_THICKNESS + 2 * TARGET_OVERHANG,
                  )}
                  stroke={getCssColor(ThemeColor.TextPrimary)}
                  strokeWidth={TARGET_WIDTH}
                />
              </g>
            )}
            {horizontal ? (
              <>
                <text
                  x={base - 8}
                  y={c}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={FONT_SIZE}
                  fill={nameInk}
                  data-part="name"
                >
                  <title>{m.label}</title>
                  {fitText(m.label, nameWidth)}
                </text>
                <text
                  x={width - 6}
                  y={c}
                  textAnchor="end"
                  dominantBaseline="central"
                  fontSize={FONT_SIZE}
                  fontWeight={600}
                  fill={valueInk}
                  className="tabular-nums"
                  data-part="value"
                >
                  {valueText}
                </text>
              </>
            ) : (
              <>
                <text
                  x={c}
                  y={base + FONT_SIZE + 4}
                  textAnchor="middle"
                  fontSize={FONT_SIZE}
                  fill={nameInk}
                  data-part="name"
                >
                  <title>{m.label}</title>
                  {wrapName(m.label, nameWidth).map((line, k) => (
                    <tspan key={k} x={c} dy={k === 0 ? 0 : FONT_SIZE + 2}>
                      {line}
                    </tspan>
                  ))}
                </text>
                {pitch >= MIN_VALUE_COLUMN && (
                  <text
                    x={c}
                    y={VALUE_ROW - 6}
                    textAnchor="middle"
                    fontSize={FONT_SIZE}
                    fontWeight={600}
                    fill={valueInk}
                    className="tabular-nums"
                    data-part="value"
                  >
                    {valueText}
                  </text>
                )}
              </>
            )}
            <rect
              {...cell(i)}
              fill="transparent"
              data-part="hit"
              onPointerEnter={() => onFocusKey(m.propKey)}
              onPointerDown={() => onFocusKey(m.propKey)}
            />
          </g>
        );
      })}
    </svg>
  );
}
