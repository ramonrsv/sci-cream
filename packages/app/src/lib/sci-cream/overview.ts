import type { CurvePoint, PropRange } from "@workspace/sci-cream";

import { Color, getRangeColor } from "@/lib/styles/colors";

/** Where a value sits in its range: the status color {@link getRangeColor} grades it, and why */
export interface RangeStatus {
  /** A status color, `GraphGray` for a value or range that can't be graded */
  color: Color;
  /** The status in a few words, such as "Just below range" */
  word: string;
  /** The status in one or two short words, for a narrow tile, such as "Slightly low" */
  short: string;
}

/** Whether `range` has width to grade within: a composed range can come out empty */
export function isGradableRange(range: PropRange): boolean {
  return range.acceptable.max > range.acceptable.min;
}

/**
 * The status of `value` in `range`, graded as the chart and Balancing grade it, with the side
 * it falls on: green within the ideal band, or the acceptable range without one; yellow outside
 * the ideal band; orange just outside the acceptable range; red past that. A property the profile
 * gives no range is not graded. Its short word names the side in plainer terms where the full one
 * runs long: "Slightly low" for "Just below range", "Too low" for "Below range".
 */
export function rangeStatus(value: number | undefined, range: PropRange | undefined): RangeStatus {
  const same = (color: Color, word: string) => ({ color, word, short: word });
  if (range === undefined) return same(Color.GraphGray, "No range");
  if (value === undefined || Number.isNaN(value) || !isGradableRange(range)) {
    return same(Color.GraphGray, "Not graded");
  }

  const color = getRangeColor(value, range);
  const { acceptable, ideal } = range;
  const low = value < acceptable.min;
  switch (color) {
    case Color.GraphGreen:
      return same(color, ideal ? "Ideal" : "In range");
    case Color.GraphYellow:
      return same(color, ideal && value < ideal.min ? "Below ideal" : "Above ideal");
    case Color.GraphOrange:
      return low
        ? { color, word: "Just below range", short: "Slightly low" }
        : { color, word: "Just above range", short: "Slightly high" };
    default:
      return low
        ? { color, word: "Below range", short: "Too low" }
        : { color, word: "Above range", short: "Too high" };
  }
}

/**
 * The status colors in order of severity, each with what a count of it is called in the summary,
 * one short word so the counts fit one line in a narrow panel, and what that word means in full
 */
export const STATUS_COUNT_WORDS: readonly (readonly [Color, string, string])[] = [
  [Color.GraphGreen, "good", "in the ideal band, or in range where there is none"],
  [Color.GraphYellow, "fair", "in range, outside the ideal band"],
  [Color.GraphOrange, "marginal", "just out of range"],
  [Color.GraphRedDull, "out", "out of range"],
];

/** How many of `statuses` there are of each status color, in order of severity, leaving out none */
export function countStatuses(statuses: readonly RangeStatus[]): { color: Color; count: number }[] {
  return STATUS_COUNT_WORDS.map(([color]) => ({
    color,
    count: statuses.filter((status) => status.color === color).length,
  }));
}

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

/** The temperature, in °C, to read a mix's hardness at for a Serving Temp range: its midpoint */
export function hardnessReadingTemp(serving: PropRange): number {
  return (serving.acceptable.min + serving.acceptable.max) / 2;
}

/** A span of hardness, in %, named for how a mix served within it scoops */
export interface HardnessZone {
  label: string;
  min: number;
  max: number;
}

/**
 * Hardness values, in %, printed near the ends of the zones' track for scale, each ticked to tell
 * it from a bound between zones. Not sourced: rounded just past the built-in recipes at -14°C.
 */
export const HARDNESS_SCALE_MARKS = [60, 90];

/** The span of hardness, in %, the zones' track covers: the scale marks, and a little past each */
export const HARDNESS_TRACK = { min: 58, max: 92 };

/**
 * The hardness zones at a serving temperature, in order. Estimated, with no source: the inner
 * bounds sit about midway between built-in recipes taken as examples, read at -14°C: Grand Marnier
 * Ice Cream (67%, soft), Standard Base (77%, standard), and Underbelly's chocolates (88%, hard).
 */
export const HARDNESS_ZONES: readonly HardnessZone[] = [
  { label: "Soft", min: HARDNESS_TRACK.min, max: 72 },
  { label: "Standard", min: 72, max: 82 },
  { label: "Hard", min: 82, max: HARDNESS_TRACK.max },
];

/** The zone `hardness` falls in, the outer zones taking any value past their span */
export function getHardnessZone(hardness: number): HardnessZone {
  return (
    HARDNESS_ZONES.find((zone) => hardness < zone.max) ?? HARDNESS_ZONES[HARDNESS_ZONES.length - 1]
  );
}
