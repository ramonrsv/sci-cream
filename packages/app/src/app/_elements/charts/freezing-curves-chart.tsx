"use client";

import { type KeyboardEvent, type PointerEvent, type ReactNode, useId } from "react";

import type { Bounds, PropRange } from "@workspace/sci-cream";

import { useElementSize } from "@/lib/hooks/use-element-size";
import { isGradableRange, rangeStatus } from "@/lib/sci-cream/overview";
import {
  type CategoryColor,
  Color,
  StatusInk,
  ThemeColor,
  getCssColor,
  statusInkCss,
} from "@/lib/styles/colors";
import { formatTemp } from "@/lib/temperature";
import {
  type ChartDomain,
  type CurveTemps,
  type FreezingCurves,
  DRAW_HARDNESS,
  HOME_FREEZER_TEMP,
  SERVING_HARDNESS,
  STANDARD_END_HARDNESS,
  STANDARD_START_HARDNESS,
  STORAGE_FREEZER_TEMP,
  drawTemp,
  hardnessAt,
  initialFreezingPoint,
  servingTemp,
} from "@/lib/sci-cream/freezing-curves";

/** One recipe on the chart: its slot id, its name, the color it wears and its curves. */
export interface CurveSeries {
  id: string;
  name: string;
  color: CategoryColor;
  curves: FreezingCurves;
}

/** Space (px) around the plot for band labels above, temperature ticks left and percent below */
const MARGIN = { top: 24, right: 16, bottom: 34, left: 42 };
/** Size (px) drawn at until the container is measured, as on the server and in jsdom */
const FALLBACK_SIZE = { width: 480, height: 300 };
/** Size (px) of tick, label and band text */
const FONT_SIZE = 12;
/** Stroke width (px) of a hardness line, which the table's key matches */
export const HARDNESS_WIDTH = 2.4;
/** Stroke width (px) of a frozen water line, which the table's key matches */
export const FROZEN_WATER_WIDTH = 1.6;
/** Stroke width (px) of a point's ring */
const RING_WIDTH = 2.5;
/** Dash pattern of the frozen water lines, telling them from the solid hardness lines */
export const FROZEN_WATER_DASH = "4 3";
/** The freezer lines: the home one dotted, the storage one dashed and shown only in full range */
const FREEZERS = [
  { mark: "freezer", name: "Home", temp: HOME_FREEZER_TEMP, dash: "2 4", fullOnly: false },
  {
    mark: "storage-freezer",
    name: "Storage",
    temp: STORAGE_FREEZER_TEMP,
    dash: "8 4",
    fullOnly: true,
  },
];
/** Radii (px) of the serving ring, the draw ring and a readout dot */
const SERVE_RADIUS = 5;
const DRAW_RADIUS = 3.5;
const READOUT_RADIUS = 4;
/** Vertical room (px) per serving label, and their distance in from the plot's right edge */
const SERVE_LABEL_GAP = 17;
const SERVE_LABEL_INSET = 6;
/** Distance (px) from a serving label's text end back to its color dot */
const SERVE_DOT_OFFSET = 64;
/** Radius (px) of the color dot that starts a point's label, tying it to its recipe */
const LABEL_DOT_RADIUS = 4;
/** How far (px) a label's leader stops short of its dot's center */
const LABEL_LEAD_GAP = LABEL_DOT_RADIUS + 3;
/**
 * How far right (px) of its point a point's label starts: its leader leaves the point's side, off
 * the column every recipe's point of that kind shares, so it can't pass through another's
 */
const LABEL_LEAD_X = 16;
/** How far (px) a point label's baseline sits below the lowest curve or point over its width */
const POINT_LABEL_DROP = 15;
/** Rough width (px) of a character at {@link FONT_SIZE}, to size a label before it's drawn */
const CHAR_WIDTH = FONT_SIZE * 0.56;
/** How far (°C) an arrow key moves the readout, and the step a pointer's reading rounds to */
const KEY_STEP = 0.5;
const POINTER_STEP = 0.1;

/** Shades for the bands: soft and hard are tinted, the scoopable range is left clear */
const TEXT = getCssColor(ThemeColor.TextPrimary);
const TEXT_SECONDARY = getCssColor(ThemeColor.TextSecondary);
const SURFACE = getCssColor(ThemeColor.Surface);
const GRID = getCssColor(ThemeColor.Border);
const SOFT_FILL = `color-mix(in oklab, ${TEXT_SECONDARY} 6%, transparent)`;
const HARD_FILL = `color-mix(in oklab, ${TEXT_SECONDARY} 13%, transparent)`;
const BAND_EDGE = `color-mix(in oklab, ${TEXT_SECONDARY} 40%, transparent)`;
/**
 * Shades for the serving band, green and yellow as the range meters shade, though lighter, since
 * this band spans the plot behind the curves, its ruled edges, and the ink of its label
 */
const servingTint = (color: Color, percent: number) =>
  `color-mix(in oklab, ${getCssColor(color)} ${String(percent)}%, transparent)`;
const SERVING_IDEAL_FILL = servingTint(Color.GraphGreen, 13);
const SERVING_OUTER_FILL = servingTint(Color.GraphYellow, 13);
const SERVING_EDGE = servingTint(Color.GraphGreen, 55);
const SERVING_INK = getCssColor(StatusInk.Green);
/** Height (px) the serving band needs in view for its label to fit inside it */
const SERVING_LABEL_ROOM = 20;
/** Where (px) the serving band's label sits: its baseline under the band's top, and its inset */
const SERVING_LABEL_DROP = 14;
const SERVING_LABEL_INSET = 6;

/**
 * The serving band's shades, coldest first: its ideal band green, with yellow over the rest of the
 * acceptable range on either side, or the whole range green where there is no ideal band
 */
function servingBandShades({ acceptable, ideal }: PropRange): { bounds: Bounds; fill: string }[] {
  if (!ideal) return [{ bounds: acceptable, fill: SERVING_IDEAL_FILL }];
  return [
    { bounds: { min: acceptable.min, max: ideal.min }, fill: SERVING_OUTER_FILL },
    { bounds: ideal, fill: SERVING_IDEAL_FILL },
    { bounds: { min: ideal.max, max: acceptable.max }, fill: SERVING_OUTER_FILL },
  ].filter(({ bounds }) => bounds.max > bounds.min);
}

/** Rounds `value` to the nearest multiple of `step`, keeping one decimal clean of float noise */
const roundTo = (value: number, step: number) =>
  Number((Math.round(value / step) * step).toFixed(1));

/** Clamps `temp` into the domain's temperature range, which runs from `y0` down to `y1` */
const clampTemp = (temp: number, { y0, y1 }: ChartDomain) => Math.min(y0, Math.max(y1, temp));

/** Ticks from `from` to `to` by `step`, either way, starting on a multiple of `step` */
function ticks(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  if (from <= to) for (let v = Math.ceil(from / step) * step; v <= to; v += step) out.push(v);
  else for (let v = Math.floor(from / step) * step; v >= to; v -= step) out.push(v);
  return out;
}

/**
 * A label for one recipe's point: a dot in the recipe's color at `dot`, a thin line of that color
 * leading from `point` toward it, and the text, in `ink`, haloed off the curves. The text follows
 * the dot, or with `textEnd` ends there, right-aligned, as the serving labels stack, and `status`,
 * a serving label's grade, is kept on it as `data-status`. Tying each label to one recipe's point
 * keeps the draw and first freezing labels from reading as every recipe's.
 */
function PointLabel({
  mark,
  recipe,
  point,
  dot,
  textEnd,
  strong = false,
  ink = TEXT,
  status,
  children,
}: {
  mark: string;
  recipe: CurveSeries;
  point: { x: number; y: number };
  dot: { x: number; y: number };
  textEnd?: number;
  strong?: boolean;
  ink?: string;
  status?: Color;
  children: ReactNode;
}) {
  const color = getCssColor(recipe.color);
  // The line stops short of the dot, along its own direction
  const length = Math.hypot(dot.x - point.x, dot.y - point.y);
  const stop = length > 0 ? Math.max(0, 1 - LABEL_LEAD_GAP / length) : 0;
  const endX = point.x + (dot.x - point.x) * stop;
  const endY = point.y + (dot.y - point.y) * stop;
  return (
    <g data-mark={mark} data-recipe={recipe.id} data-status={status}>
      <path
        d={`M${point.x} ${point.y}L${endX} ${endY}`}
        stroke={color}
        strokeOpacity={0.55}
        strokeWidth={1}
        fill="none"
      />
      <circle cx={dot.x} cy={dot.y} r={LABEL_DOT_RADIUS} fill={color} />
      <text
        x={textEnd ?? dot.x + LABEL_DOT_RADIUS + 4}
        y={dot.y + FONT_SIZE / 3}
        textAnchor={textEnd === undefined ? "start" : "end"}
        fill={ink}
        fontWeight={strong ? 500 : undefined}
        paintOrder="stroke"
        stroke={SURFACE}
        strokeWidth={3}
      >
        {children}
      </text>
    </g>
  );
}

/**
 * Hardness and frozen water against temperature for up to three recipes, drawn as SVG over soft,
 * scoopable and hard bands. Each recipe wears its own color; hardness is solid and frozen water
 * dashed. Serving points (75% hard) are ringed and labelled in the plot's clear corner, draw points
 * (50% frozen) are ringed, and with the full range shown the first freezing points are dotted. A
 * dotted line marks a home freezer's -18°C, and with the full range shown a dashed one a storage
 * freezer's -25°C.
 *
 * `serving`, a profile's Serving Temp range, shades the temperatures a mix should serve at in a
 * band across the plot, and colors each serving label by where its temperature falls in it, as the
 * Overview grades it: green inside, orange just outside, red past that. Without it, as on the home
 * page, neither shows.
 *
 * `domain` sets what's shown, from {@link focusDomain} or {@link FULL_DOMAIN}. `readout` is a
 * temperature to read across, set by pointing at the chart or with the arrow keys once it has
 * focus, and reported through `onReadoutChange`; `undefined` hides it. The chart is a slider for
 * that temperature to assistive tech, since the curves' numbers are in the panel's table.
 *
 * Colors are CSS variables, so the chart follows the theme without re-rendering. Fills its parent.
 */
export function FreezingCurvesChart({
  series,
  domain,
  readout,
  onReadoutChange,
  serving,
}: {
  series: CurveSeries[];
  domain: ChartDomain;
  serving?: PropRange;
  readout?: number;
  onReadoutChange?: (temp: number | undefined) => void;
}) {
  const { ref, size } = useElementSize<HTMLDivElement>();
  const clipId = `freezing-curves-${useId()}`;

  const { width, height } = size && size.width > 0 && size.height > 0 ? size : FALLBACK_SIZE;
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(0, height - MARGIN.top - MARGIN.bottom);
  const left = MARGIN.left;
  const top = MARGIN.top;
  const right = left + plotWidth;
  const bottom = top + plotHeight;

  const { x0, x1, y0, y1 } = domain;
  const x = (percent: number) => left + ((percent - x0) / (x1 - x0)) * plotWidth;
  const y = (temp: number) => top + ((y0 - temp) / (y0 - y1)) * plotHeight;
  const inTemps = (temp: number) => Number.isFinite(temp) && temp <= y0 && temp >= y1;
  /** Whether a point is frozen and in range: an empty recipe's curves sit at 0°C, unfrozen */
  const shows = (temp: number) => temp < 0 && inTemps(temp);

  /** A curve as an SVG path, stopping where it runs out; points at or above 0°C aren't frozen */
  const path = (curve: CurveTemps) => {
    let d = "";
    for (const [percent, temp] of curve.entries()) {
      if (!Number.isFinite(temp)) break;
      if (temp >= 0) continue;
      d += `${d ? "L" : "M"}${x(percent).toFixed(1)} ${y(temp).toFixed(1)}`;
    }
    return d;
  };

  const bands = [
    { name: "Soft", from: 0, to: STANDARD_START_HARDNESS, fill: SOFT_FILL },
    { name: "Scoopable", from: STANDARD_START_HARDNESS, to: STANDARD_END_HARDNESS, fill: "none" },
    { name: "Hard", from: STANDARD_END_HARDNESS, to: 100, fill: HARD_FILL },
  ]
    .map((band) => ({ ...band, from: Math.max(band.from, x0), to: Math.min(band.to, x1) }))
    .filter((band) => band.to > band.from);

  const first = series[0];
  // Focus leaves out what lies off the recipes' own range: first freezing and the storage freezer
  const showFull = x0 === 0;
  const freezers = FREEZERS.filter(
    ({ temp, fullOnly }) => (showFull || !fullOnly) && inTemps(temp),
  );
  // The serving band, cut to the temperatures in view; an empty composed range has none
  const servingRange = serving && isGradableRange(serving) ? serving : undefined;
  const bandSpan = ({ min, max }: Bounds) => {
    const warm = Math.min(max, y0);
    const cold = Math.max(min, y1);
    return warm > cold ? { y: y(warm), height: y(cold) - y(warm) } : undefined;
  };
  const servingBand = servingRange && bandSpan(servingRange.acceptable);
  const servingShades = servingRange ? servingBandShades(servingRange) : [];
  const servingEdges = servingRange
    ? [servingRange.acceptable.max, servingRange.acceptable.min].filter(inTemps)
    : [];
  const servingLabel =
    servingRange && servingBand && servingBand.height >= SERVING_LABEL_ROOM
      ? `Serving ${formatTemp(servingRange.acceptable.min, 0)} to ` +
        formatTemp(servingRange.acceptable.max, 0)
      : undefined;
  /** The serving band's label's baseline and the span (px) its text covers */
  const servingLabelBox = servingLabel &&
    servingBand && {
      baseline: servingBand.y + SERVING_LABEL_DROP,
      from: left + SERVING_LABEL_INSET,
      to: left + SERVING_LABEL_INSET + servingLabel.length * CHAR_WIDTH,
    };

  const draw = first && drawTemp(first.curves);
  const freezing = first && initialFreezingPoint(first.curves);

  // The draw and first freezing labels name the first recipe's points, led to them in its color.
  // Each sits under every recipe's point and every line across its own width, dot to text end,
  // where the falling curves leave room, and under the serving band's label where they'd meet.
  const percentAt = (px: number) => x0 + ((px - left) / plotWidth) * (x1 - x0);
  const labelY = (dotX: number, text: string, points: number[]) => {
    const endPx = dotX + LABEL_DOT_RADIUS + 4 + text.length * CHAR_WIDTH;
    const from = Math.max(x0, Math.floor(percentAt(dotX - LABEL_DOT_RADIUS)));
    const to = Math.min(x1, Math.ceil(percentAt(endPx)));
    const temps = [...points];
    for (const { curves } of series) {
      for (let i = from; i <= to; i++) temps.push(curves.hardness[i], curves.frozenWater[i]);
    }
    const lowest = Math.max(top, ...temps.filter(shows).map(y));
    let below = lowest + POINT_LABEL_DROP;
    const box = servingLabelBox;
    if (box && dotX - LABEL_DOT_RADIUS < box.to && endPx > box.from) {
      if (Math.abs(below - box.baseline) < SERVE_LABEL_GAP) below = box.baseline + SERVE_LABEL_GAP;
    }
    return Math.min(below, bottom - 4);
  };
  const drawText = draw !== undefined ? `Draw ${formatTemp(draw)}` : "";
  const drawDotX = x(DRAW_HARDNESS) + LABEL_LEAD_X;
  const drawLabelY = labelY(
    drawDotX,
    drawText,
    series.map((s) => drawTemp(s.curves)),
  );
  const freezingText = freezing !== undefined ? `Starts freezing ${formatTemp(freezing)}` : "";
  const freezingDotX = x(0) + LABEL_LEAD_X;
  const freezingLabelY = labelY(
    freezingDotX,
    freezingText,
    series.map((s) => initialFreezingPoint(s.curves)),
  );

  // Serving labels stack down the clear corner right of the curves, each led to its point
  let serveLabels = series
    .map((s) => ({ s, temp: servingTemp(s.curves) }))
    .filter(({ temp }) => shows(temp))
    .map(({ s, temp }) => ({ s, temp, pointY: y(temp), labelY: y(temp) }))
    .sort((a, b) => a.pointY - b.pointY);
  for (let i = 1; i < serveLabels.length; i++) {
    const prev = serveLabels[i - 1];
    serveLabels[i].labelY = Math.max(serveLabels[i].labelY, prev.labelY + SERVE_LABEL_GAP);
  }
  const overflow = (serveLabels.at(-1)?.labelY ?? 0) - (bottom - SERVE_LABEL_GAP / 2);
  if (overflow > 0) serveLabels = serveLabels.map((l) => ({ ...l, labelY: l.labelY - overflow }));
  const serveTextX = right - SERVE_LABEL_INSET;
  const serveDotX = serveTextX - SERVE_DOT_OFFSET;

  const showReadout = readout !== undefined && inTemps(readout);

  /** Sets the readout from a pointer's height over the plot */
  const readPointer = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!onReadoutChange || rect.height <= 0) return;
    const py = ((event.clientY - rect.top) / rect.height) * height;
    const temp = y0 - ((py - top) / plotHeight) * (y0 - y1);
    onReadoutChange(clampTemp(roundTo(temp, POINTER_STEP), domain));
  };

  /** Moves the readout with the up and down arrow keys, starting from the freezer's -18°C */
  const readKey = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!onReadoutChange || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    const from = readout ?? clampTemp(HOME_FREEZER_TEMP, domain);
    const step = event.key === "ArrowUp" ? KEY_STEP : -KEY_STEP;
    onReadoutChange(clampTemp(roundTo(from + step, KEY_STEP), domain));
  };

  const hide = () => onReadoutChange?.(undefined);
  const readoutNow = readout ?? clampTemp(HOME_FREEZER_TEMP, domain);

  return (
    <div ref={ref} className="h-full w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="focus-visible:ring-foc block outline-none focus-visible:ring-2"
        style={{ fontSize: FONT_SIZE, fontVariantNumeric: "tabular-nums" }}
        tabIndex={0}
        role="slider"
        aria-label="Freezing curves: temperature to read hardness and ice at"
        aria-orientation="vertical"
        aria-valuemin={y1}
        aria-valuemax={y0}
        aria-valuenow={readoutNow}
        aria-valuetext={formatTemp(readoutNow)}
        onPointerMove={readPointer}
        onPointerDown={readPointer}
        onPointerLeave={hide}
        onKeyDown={readKey}
        onBlur={hide}
        data-testid="freezing-curves-chart"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={left} y={top} width={plotWidth} height={plotHeight} />
          </clipPath>
        </defs>

        {bands.map(({ name, from, to, fill }) => (
          <g key={name} data-band={name}>
            <rect x={x(from)} y={top} width={x(to) - x(from)} height={plotHeight} fill={fill} />
            {x(to) - x(from) > 44 && (
              <text
                x={(x(from) + x(to)) / 2}
                y={top - 8}
                textAnchor="middle"
                fill={name === "Scoopable" ? TEXT : TEXT_SECONDARY}
                fontWeight={name === "Scoopable" ? 500 : 400}
              >
                {name}
              </text>
            )}
          </g>
        ))}
        {[STANDARD_START_HARDNESS, STANDARD_END_HARDNESS]
          .filter((edge) => edge > x0 && edge < x1)
          .map((edge) => (
            <line key={edge} x1={x(edge)} x2={x(edge)} y1={top} y2={bottom} stroke={BAND_EDGE} />
          ))}

        {servingBand && (
          <g data-mark="serving-band">
            {servingShades.map(({ bounds, fill }) => {
              const span = bandSpan(bounds);
              return (
                span && (
                  <rect
                    key={bounds.min}
                    x={left}
                    y={span.y}
                    width={plotWidth}
                    height={span.height}
                    fill={fill}
                    data-shade={fill === SERVING_IDEAL_FILL ? "ideal" : "outer"}
                  />
                )
              );
            })}
          </g>
        )}

        {ticks(y0, y1, domain.yStep).map((temp) => (
          <g key={temp}>
            {temp !== 0 && <line x1={left} x2={right} y1={y(temp)} y2={y(temp)} stroke={GRID} />}
            <text x={left - 8} y={y(temp) + 4} textAnchor="end" fill={TEXT_SECONDARY}>
              {temp}
            </text>
          </g>
        ))}
        {ticks(x0, x1, domain.xStep).map((percent) => (
          <text
            key={percent}
            x={x(percent)}
            y={bottom + 16}
            textAnchor="middle"
            fill={TEXT_SECONDARY}
          >
            {percent}
          </text>
        ))}
        <text x={left + plotWidth / 2} y={height - 3} textAnchor="middle" fill={TEXT_SECONDARY}>
          Hardness, % of water frozen
        </text>
        <text x={left - 6} y={top - 8} textAnchor="end" fill={TEXT_SECONDARY}>
          °C
        </text>

        {freezers.map(({ mark, name, temp, dash }) => (
          <g key={mark} data-mark={mark}>
            <line
              x1={left}
              x2={right}
              y1={y(temp)}
              y2={y(temp)}
              stroke={TEXT_SECONDARY}
              strokeDasharray={dash}
            />
            <text x={left + 6} y={y(temp) - 5} fill={TEXT_SECONDARY}>
              {name} freezer {formatTemp(temp, 0)}
            </text>
          </g>
        ))}

        {servingEdges.map((temp) => (
          <line
            key={temp}
            x1={left}
            x2={right}
            y1={y(temp)}
            y2={y(temp)}
            stroke={SERVING_EDGE}
            data-mark="serving-edge"
          />
        ))}

        {/* The first recipe is drawn last, so it sits on top */}
        <g clipPath={`url(#${clipId})`} fill="none" strokeLinejoin="round">
          {[...series].reverse().map((s) => (
            <g key={s.id} data-series={s.id} stroke={getCssColor(s.color)}>
              <path
                d={path(s.curves.frozenWater)}
                strokeWidth={FROZEN_WATER_WIDTH}
                strokeDasharray={FROZEN_WATER_DASH}
                data-line="frozen-water"
              />
              <path d={path(s.curves.hardness)} strokeWidth={HARDNESS_WIDTH} data-line="hardness" />
            </g>
          ))}
        </g>

        {servingLabel && servingBand && (
          <text
            x={left + SERVING_LABEL_INSET}
            y={servingBand.y + SERVING_LABEL_DROP}
            fill={SERVING_INK}
            fontWeight={500}
            paintOrder="stroke"
            stroke={SURFACE}
            strokeWidth={4}
            data-mark="serving-band-label"
          >
            {servingLabel}
          </text>
        )}

        {series.map((s) => {
          const color = getCssColor(s.color);
          const serve = servingTemp(s.curves);
          const sDraw = drawTemp(s.curves);
          const sFreezing = initialFreezingPoint(s.curves);
          return (
            <g key={s.id} data-points={s.id}>
              {showFull && shows(sFreezing) && (
                <circle cx={x(0)} cy={y(sFreezing)} r={3} fill={color} data-mark="freezing" />
              )}
              {shows(sDraw) && (
                <circle
                  cx={x(DRAW_HARDNESS)}
                  cy={y(sDraw)}
                  r={DRAW_RADIUS}
                  fill={SURFACE}
                  stroke={color}
                  strokeWidth={2}
                  data-mark="draw"
                />
              )}
              {shows(serve) && (
                <circle
                  cx={x(SERVING_HARDNESS)}
                  cy={y(serve)}
                  r={SERVE_RADIUS}
                  fill={SURFACE}
                  stroke={color}
                  strokeWidth={RING_WIDTH}
                  data-mark="serve"
                />
              )}
            </g>
          );
        })}

        {draw !== undefined && shows(draw) && (
          <PointLabel
            mark="draw-label"
            recipe={first}
            point={{ x: x(DRAW_HARDNESS) + DRAW_RADIUS + 1, y: y(draw) }}
            dot={{ x: drawDotX, y: drawLabelY - FONT_SIZE / 3 }}
          >
            {drawText}
          </PointLabel>
        )}
        {showFull && freezing !== undefined && shows(freezing) && (
          <PointLabel
            mark="freezing-label"
            recipe={first}
            point={{ x: x(0) + 4, y: y(freezing) }}
            dot={{ x: freezingDotX, y: freezingLabelY - FONT_SIZE / 3 }}
          >
            {freezingText}
          </PointLabel>
        )}

        {serveLabels.length > 0 && (
          <g data-mark="serve-labels">
            <text
              x={serveTextX}
              y={serveLabels[0].labelY - 14}
              textAnchor="end"
              fill={TEXT_SECONDARY}
              fontSize={FONT_SIZE - 0.5}
              paintOrder="stroke"
              stroke={SURFACE}
              strokeWidth={3}
            >
              Serve, {SERVING_HARDNESS}% hard
            </text>
            {serveLabels.map(({ s, temp, pointY, labelY }) => {
              const status = servingRange && rangeStatus(temp, servingRange).color;
              return (
                <PointLabel
                  key={s.id}
                  mark="serve-label"
                  recipe={s}
                  point={{ x: x(SERVING_HARDNESS) + SERVE_RADIUS + 1, y: pointY }}
                  dot={{ x: serveDotX, y: labelY }}
                  textEnd={serveTextX}
                  strong
                  ink={(status && statusInkCss(status)) ?? TEXT}
                  status={status}
                >
                  {formatTemp(temp)}
                </PointLabel>
              );
            })}
          </g>
        )}

        {showReadout && (
          <g data-mark="readout">
            <line x1={left} x2={right} y1={y(readout)} y2={y(readout)} stroke={TEXT} />
            {series.map((s) => {
              const percent = hardnessAt(s.curves, readout);
              if (!(percent >= x0 && percent <= x1)) return null;
              return (
                <circle
                  key={s.id}
                  cx={x(percent)}
                  cy={y(readout)}
                  r={READOUT_RADIUS}
                  fill={getCssColor(s.color)}
                  stroke={SURFACE}
                  strokeWidth={2}
                />
              );
            })}
            <rect x={2} y={y(readout) - 10} width={left - 4} height={20} rx={6} fill={TEXT} />
            <text x={left - 6} y={y(readout) + 4} textAnchor="end" fill={SURFACE} fontWeight={600}>
              {readout.toFixed(1)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
