"use client";

import { RangeMeter, valueToMeterPct, type MeterRange } from "@/app/_elements/range-meter";
import { useElementSize } from "@/lib/hooks/use-element-size";

/** Overshoot past each acceptable edge of a labelled meter: small, since no labels frame it */
export const LABELLED_PAD_FRAC = 0.08;

/** Estimated width of one label character, in pixels, by label kind (10px and 9px digits) */
const LABEL_CHAR_PX = { acceptable: 6, ideal: 5.5 } as const;

/** Least space left between two labels, in pixels */
const LABEL_GAP_PX = 4;

/** One value printed under the meter, below the edge it marks */
export interface MeterLabel {
  kind: "acceptable" | "ideal";
  edge: "min" | "max";
  text: string;
  /** Position along the track, 0–100, as {@link valueToMeterPct} places the edge */
  pct: number;
}

/**
 * The labels to print under a meter `widthPx` wide: both acceptable edges always, then each ideal
 * edge that fits without touching a label already placed. Until the width is known, only the
 * acceptable edges are shown. Label widths are estimated from their text length.
 */
export function placeMeterLabels(
  range: MeterRange,
  ideal: MeterRange | undefined,
  format: (value: number) => string,
  widthPx: number | undefined,
  padFrac = LABELLED_PAD_FRAC,
): MeterLabel[] {
  const label = (kind: MeterLabel["kind"], edge: MeterLabel["edge"], value: number) => ({
    kind,
    edge,
    text: format(value),
    pct: valueToMeterPct(value, range, padFrac),
  });
  const placed = [label("acceptable", "min", range.min), label("acceptable", "max", range.max)];
  if (!ideal || !widthPx) return placed;

  const span = (l: MeterLabel) => {
    const center = (l.pct / 100) * widthPx;
    const half = (l.text.length * LABEL_CHAR_PX[l.kind]) / 2;
    return [center - half, center + half] as const;
  };
  for (const candidate of [label("ideal", "min", ideal.min), label("ideal", "max", ideal.max)]) {
    const [lo, hi] = span(candidate);
    const clear = placed.every((l) => {
      const [plo, phi] = span(l);
      return hi + LABEL_GAP_PX <= plo || lo >= phi + LABEL_GAP_PX;
    });
    if (clear) placed.push(candidate);
  }
  return placed;
}

/**
 * A thick {@link RangeMeter} with a short overshoot and each range value printed under its edge:
 * the acceptable edges, and the ideal edges, smaller and quieter, where they fit.
 */
export function LabelledRangeMeter({
  range,
  ideal,
  value,
  valueColor,
  format,
  testIdPrefix,
}: {
  range: MeterRange;
  ideal?: MeterRange;
  value?: number;
  valueColor: string;
  format: (value: number) => string;
  testIdPrefix?: string;
}) {
  const { ref, size } = useElementSize<HTMLDivElement>();
  const labels = placeMeterLabels(range, ideal, format, size?.width);
  return (
    <div ref={ref} className="w-full min-w-0">
      <RangeMeter
        range={range}
        ideal={ideal}
        value={value}
        valueColor={valueColor}
        padFrac={LABELLED_PAD_FRAC}
        thick
        testIdPrefix={testIdPrefix}
      />
      <div className="relative mt-1 h-3">
        {labels.map((l) => (
          <span
            key={`${l.kind}-${l.edge}`}
            className={`text-secondary absolute top-0 -translate-x-1/2 leading-none tabular-nums ${
              l.kind === "acceptable" ? "text-[10px]" : "text-[9px] opacity-70"
            }`}
            style={{ left: `${l.pct}%` }}
            data-testid={testIdPrefix ? `${testIdPrefix}-label-${l.kind}-${l.edge}` : undefined}
          >
            {l.text}
          </span>
        ))}
      </div>
    </div>
  );
}
