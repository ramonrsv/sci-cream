"use client";

import { valueToMeterPct } from "@/app/_elements/range-meter";
import { formatCompositionValue } from "@/lib/comp-value-format";
import {
  HARDNESS_SCALE_MARKS,
  HARDNESS_TRACK,
  HARDNESS_ZONES,
  getHardnessZone,
  type HardnessZone,
} from "@/lib/sci-cream/overview";
import { Color, getCssColor } from "@/lib/styles/colors";
import { formatTemp } from "@/lib/temperature";

/** Each zone's strength of the blue the calculator draws the recipe's curves in, soft to hard */
const ZONE_TINT_PERCENTS = [25, 60, 100];

/** The `i`th zone's color: the blue at its strength, fainter for a softer zone */
const zoneTint = (i: number) =>
  `color-mix(in oklab, ${getCssColor(Color.GraphBlue)} ${String(ZONE_TINT_PERCENTS[i])}%, transparent)`;

/** Flex sizing that gives a zone its share of the track */
const zoneGrow = (zone: HardnessZone) => ({ flexBasis: 0, flexGrow: zone.max - zone.min });

/**
 * A recipe's `hardness` at `temp`, its profile's serving temperature, then its label, and its zone
 * at the right end; under them, a track of the zones, marked at the hardness, with the bounds
 * printed where zones meet and a value near each end for scale, ticked to tell it from a bound.
 * A zone is a way of serving, not a fault: nothing takes a status color.
 */
export function HardnessZones({ temp, hardness }: { temp: number; hardness: number }) {
  const current = getHardnessZone(hardness);
  return (
    <div className="flex shrink-0 flex-col gap-1 px-3 pt-2" data-testid="overview-hardness">
      <div className="flex items-baseline gap-2" data-testid="overview-hardness-line">
        <span
          className="comp-val shrink-0 text-xl leading-none font-semibold"
          data-testid="overview-hardness-figure"
        >
          {formatCompositionValue(hardness).trim()}
          <span className="text-secondary ml-px text-xs font-normal">%</span>
        </span>
        <span
          className="text-secondary min-w-0 flex-1 truncate text-xs"
          data-testid="overview-hardness-label"
        >
          Hardness at {formatTemp(temp, Number.isInteger(temp) ? 0 : 1)}
        </span>
        <span
          className="flex shrink-0 items-center gap-1 text-[11px] font-medium whitespace-nowrap"
          data-testid="overview-hardness-zone"
        >
          <span
            className="size-1.5 rounded-full"
            style={{ backgroundColor: zoneTint(HARDNESS_ZONES.indexOf(current)) }}
            aria-hidden
          />
          {current.label}
        </span>
      </div>
      {/* `my-1` clears the marker, which stands taller than the track, of the lines around it */}
      <div className="range-meter-flat relative my-1 flex h-1.5 gap-0.5" aria-hidden>
        {HARDNESS_ZONES.map((zone, i) => (
          <div
            key={zone.label}
            className="rounded-xs"
            style={{ ...zoneGrow(zone), backgroundColor: zoneTint(i) }}
          />
        ))}
        <span
          className="range-meter-marker bg-txt-prim"
          style={{ left: `${valueToMeterPct(hardness, HARDNESS_TRACK, 0)}%` }}
          data-testid="overview-hardness-marker"
        />
      </div>
      <div className="relative h-3" aria-hidden data-testid="overview-hardness-bounds">
        {[
          ...HARDNESS_ZONES.slice(1).map(({ min }) => ({ value: min, mark: false })),
          ...HARDNESS_SCALE_MARKS.map((value) => ({ value, mark: true })),
        ].map(({ value, mark }) => (
          <span
            key={value}
            className="text-secondary absolute top-0 -translate-x-1/2 text-[10px] leading-none tabular-nums"
            style={{ left: `${valueToMeterPct(value, HARDNESS_TRACK, 0)}%` }}
            data-testid={mark ? "overview-hardness-mark" : "overview-hardness-bound"}
          >
            {formatCompositionValue(value).trim()}
            {mark && (
              <span
                className="absolute -top-1.25 left-1/2 h-0.75 w-px -translate-x-1/2 bg-current"
                data-testid="overview-hardness-mark-tick"
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
