import type { PropRange } from "@workspace/sci-cream";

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
