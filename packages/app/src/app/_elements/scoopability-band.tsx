"use client";

import type { CurvePoint, PropRange } from "@workspace/sci-cream";

import { valueToMeterPct, type MeterRange } from "@/app/_elements/range-meter";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { rangeStatus } from "@/lib/sci-cream/overview";
import { Color, getCssColor, statusInkCss } from "@/lib/styles/colors";
import { formatTemp } from "@/lib/temperature";

/** How far the band reaches past each edge of the scoopable window, as a fraction of its width */
export const SCOOP_BAND_PAD_FRAC = 0.5;

/** Samples taken along the band to shade it by hardness */
const SCOOP_BAND_STOPS = 24;

/** Hardness, in %, at which the band's shading starts to deepen, and at which it is darkest */
const SHADE_SOFT = 55;
const SHADE_HARD = 90;

/**
 * The hardness, in %, of a mix at `temp` °C, read off its hardness curve, whose points rise in
 * hardness as their temperature falls. Warmer than the curve's first point, the mix isn't frozen,
 * so 0; colder than its last, the curve's last hardness. Between two points it interpolates.
 */
export function hardnessAt(curve: readonly CurvePoint[], temp: number): number {
  if (curve.length === 0 || temp >= curve[0].temp) return 0;
  for (let i = 1; i < curve.length; i++) {
    const [warm, cold] = [curve[i - 1], curve[i]];
    if (temp >= cold.temp) {
      const span = warm.temp - cold.temp;
      const frac = span > 0 ? (warm.temp - temp) / span : 1;
      return warm.x_axis + frac * (cold.x_axis - warm.x_axis);
    }
  }
  return curve[curve.length - 1].x_axis;
}

/**
 * The temperatures the band spans: the scoopable `window` with half its width again on each side,
 * colder at the left, the warmer end held at 0°C at most, where water starts to freeze
 */
export function scoopBandDomain(window: MeterRange): MeterRange {
  const pad = (window.max - window.min) * SCOOP_BAND_PAD_FRAC;
  return { min: window.min - pad, max: Math.min(0, window.max + pad) };
}

/** A CSS gradient shading the band by hardness across `domain`: the harder, the deeper the blue */
export function hardnessGradient(curve: readonly CurvePoint[], domain: MeterRange): string {
  const stops = Array.from({ length: SCOOP_BAND_STOPS + 1 }, (_, i) => {
    const frac = i / SCOOP_BAND_STOPS;
    const hardness = hardnessAt(curve, domain.min + frac * (domain.max - domain.min));
    const depth = Math.max(0, Math.min(1, (hardness - SHADE_SOFT) / (SHADE_HARD - SHADE_SOFT)));
    const percent = Math.round(8 + 62 * depth);
    const blue = getCssColor(Color.GraphBlue);
    return `color-mix(in oklab, ${blue} ${String(percent)}%, transparent) ${(frac * 100).toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

/**
 * A strip of temperatures, from harder at the left to softer at the right, shaded by the recipe's
 * hardness at each, with the profile's Serving Temp range outlined as the scoopable window and the
 * recipe's serving temperature marked in its status color. Its line above says where it scoops.
 */
export function ScoopabilityBand({
  curve,
  servingTemp,
  range,
}: {
  curve: readonly CurvePoint[];
  servingTemp: number;
  range: PropRange;
}) {
  const window = range.acceptable;
  const domain = scoopBandDomain(window);
  const pct = (temp: number) => valueToMeterPct(temp, domain, 0);
  const status = rangeStatus(servingTemp, range);
  const edge = (temp: number) => formatCompositionValue(temp).trim();
  return (
    <div className="shrink-0 px-3 pt-2" data-testid="overview-scoop-band" title={status.word}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-secondary">Scoopability</span>
        <span data-testid="overview-scoop-temp">
          Scoops at{" "}
          <span
            className="comp-val font-semibold"
            style={{
              color: status.color === Color.GraphGreen ? undefined : statusInkCss(status.color),
            }}
          >
            {formatTemp(servingTemp)}
          </span>
        </span>
      </div>
      <div className="relative mt-1.5 h-8" aria-hidden>
        <span
          className="absolute inset-x-0 top-1 h-3 rounded-sm"
          style={{ backgroundImage: hardnessGradient(curve, domain) }}
          data-testid="overview-scoop-strip"
        />
        <span
          className="absolute top-px h-4.5 rounded-[5px] border-[1.5px]"
          style={{
            left: `${pct(window.min)}%`,
            right: `${100 - pct(window.max)}%`,
            borderColor: getCssColor(Color.GraphGreen),
          }}
          data-testid="overview-scoop-window"
        />
        <span
          className="ring-surface absolute top-0 h-5.5 w-1 -translate-x-1/2 rounded-xs ring-2"
          style={{ left: `${pct(servingTemp)}%`, backgroundColor: getCssColor(status.color) }}
          data-testid="overview-scoop-marker"
        />
        <span className="text-secondary absolute top-5.5 left-0 text-[10px]">Harder</span>
        <span className="text-secondary absolute top-5.5 right-0 text-[10px]">Softer</span>
        {[window.min, window.max].map((temp, i) => (
          <span
            key={i}
            className="text-secondary absolute top-5.5 -translate-x-1/2 text-[10px] tabular-nums"
            style={{ left: `${pct(temp)}%` }}
            data-testid={`overview-scoop-edge-${i === 0 ? "min" : "max"}`}
          >
            {edge(temp)}
          </span>
        ))}
      </div>
    </div>
  );
}
