import type { PropRange } from "@workspace/sci-cream";

import { Color, getRangeColor } from "@/lib/styles/colors";

/** Where a value sits in its range: the status color {@link getRangeColor} grades it, and why */
export interface RangeStatus {
  /** A status color, `GraphGray` for a value or range that can't be graded */
  color: Color;
  /** The status in a few words, such as "Below ideal" */
  word: string;
}

/** Whether `range` has width to grade within: a composed range can come out empty */
export function isGradableRange(range: PropRange): boolean {
  return range.acceptable.max > range.acceptable.min;
}

/**
 * The status of `value` in `range`, graded as the chart and the watchers grade it, with the side
 * it falls on: green within the ideal band, or the acceptable range without one; yellow outside
 * the ideal band; orange just outside the acceptable range; red past that. A property the profile
 * gives no range is not graded.
 */
export function rangeStatus(value: number | undefined, range: PropRange | undefined): RangeStatus {
  if (range === undefined) return { color: Color.GraphGray, word: "No range" };
  if (value === undefined || Number.isNaN(value) || !isGradableRange(range)) {
    return { color: Color.GraphGray, word: "Not graded" };
  }

  const color = getRangeColor(value, range);
  const { acceptable, ideal } = range;
  switch (color) {
    case Color.GraphGreen:
      return { color, word: ideal ? "Ideal" : "In range" };
    case Color.GraphYellow:
      return { color, word: ideal && value < ideal.min ? "Below ideal" : "Above ideal" };
    case Color.GraphOrange:
      return { color, word: value < acceptable.min ? "Just below range" : "Just above range" };
    default:
      return { color, word: value < acceptable.min ? "Below range" : "Above range" };
  }
}

/** The status colors in order of severity, with what a count of each is called in the summary */
export const STATUS_COUNT_WORDS: readonly (readonly [Color, string])[] = [
  [Color.GraphGreen, "good"],
  [Color.GraphYellow, "acceptable"],
  [Color.GraphOrange, "just out of range"],
  [Color.GraphRedDull, "out of range"],
];

/** How many of `statuses` there are of each status color, in order of severity, leaving out none */
export function countStatuses(statuses: readonly RangeStatus[]): { color: Color; count: number }[] {
  return STATUS_COUNT_WORDS.map(([color]) => ({
    color,
    count: statuses.filter((status) => status.color === color).length,
  }));
}
