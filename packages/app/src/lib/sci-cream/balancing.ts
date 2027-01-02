import { getTypicalBalancingKeys, type PropKey } from "@workspace/sci-cream";

import { roundToCompositionValueFormat } from "@/lib/comp-value-format";
import type { Recipe, RecipeSummary } from "@/lib/recipe/recipe";
import { filterActiveKeys } from "@/lib/sci-cream/sci-cream";
import { Color, TARGET_COLOR_STEP, getTargetColor } from "@/lib/styles/colors";

/** The properties Balancing shows by default: the crate's typical balancing keys, in their order */
export const BALANCING_DEFAULT_PROPERTIES: Set<PropKey> = new Set(getTypicalBalancingKeys());

/** The properties Balancing shows on auto: the active {@link BALANCING_DEFAULT_PROPERTIES} */
export function getBalancingAutoKeys(main: Recipe, refs: RecipeSummary[]): Set<PropKey> {
  return filterActiveKeys(BALANCING_DEFAULT_PROPERTIES, main, refs);
}

/** `steps` of {@link TARGET_COLOR_STEP} as a whole percent, such as "5%" for one step */
function stepsAsPercent(steps: number): string {
  return `${String(Math.round(steps * TARGET_COLOR_STEP * 100))}%`;
}

/** How far a value may be off its target and still grade green, as a percent, such as "5%" */
export const TARGET_GOOD_PERCENT = stepsAsPercent(1);

/** The word for each target status color, from good to far off; an exact match is "Met" */
const TARGET_STATUS_WORDS: ReadonlyMap<Color, string> = new Map([
  [Color.GraphGreen, "Good"],
  [Color.GraphYellow, "Close"],
  [Color.GraphOrange, "Off"],
  [Color.GraphRedDull, "Far off"],
]);

/** How near a value sits to its target: a status color, a word for it, and by how much it is off */
export interface TargetStatus {
  /** A status color: green when good, then yellow, orange and red as it moves away */
  color: Color;
  /** The status in a word or two, such as "Close", or "Met" when {@link met} */
  word: string;
  /** Whether the value matches the target as shown, both rounded to the displayed precision */
  met: boolean;
  /**
   * How far the value is from its target, as a signed fraction of the target, positive when over;
   * undefined for a target of zero, which has no scale to measure by
   */
  offFrac: number | undefined;
}

/**
 * The status of `value` against `target`, by how far off it is as a fraction of the target, in the
 * steps of {@link getTargetColor}, so Balancing grades as the app's target colors do: good within
 * one {@link TARGET_COLOR_STEP}, close within two, off within three, and far off past that. It's
 * met only when the two match as shown, rounded as composition values display. A target of zero
 * is good only when met. Undefined when there's no target, or no value to grade.
 */
export function targetStatus(
  value: number | undefined,
  target: number | undefined,
): TargetStatus | undefined {
  if (value === undefined || target === undefined || Number.isNaN(value) || Number.isNaN(target)) {
    return undefined;
  }

  const met = roundToCompositionValueFormat(value) === roundToCompositionValueFormat(target);

  if (target === 0) {
    return met
      ? { color: Color.GraphGreen, word: "Met", met, offFrac: undefined }
      : { color: Color.GraphRedDull, word: "Far off", met, offFrac: undefined };
  }

  const color = getTargetColor(value, target);
  const offFrac = (value - target) / Math.abs(target);
  return { color, word: met ? "Met" : (TARGET_STATUS_WORDS.get(color) ?? ""), met, offFrac };
}

/** The target status colors in order, with what each means, for the legend */
export const TARGET_STATUS_LEGEND: readonly (readonly [Color, string])[] = [
  [Color.GraphGreen, `Good, within ${stepsAsPercent(1)}`],
  [Color.GraphYellow, `Close, within ${stepsAsPercent(2)}`],
  [Color.GraphOrange, `Off, within ${stepsAsPercent(3)}`],
  [Color.GraphRedDull, "Far off"],
];

/** The words for counts of the statuses short of good, in order, as the summary line lists them */
const UNMET_COUNT_WORDS: readonly (readonly [Color, string])[] = [
  [Color.GraphYellow, "close"],
  [Color.GraphOrange, "off"],
  [Color.GraphRedDull, "far off"],
];

/** A summary of `statuses`: how many targets there are, how many are good, how the rest stand */
export function summarizeTargets(statuses: readonly TargetStatus[]): {
  total: number;
  good: number;
  /** The rest by status, such as "1 close, 2 off", leaving out those with none */
  rest: string;
} {
  const count = (color: Color) => statuses.filter((status) => status.color === color).length;
  return {
    total: statuses.length,
    good: count(Color.GraphGreen),
    rest: UNMET_COUNT_WORDS.map(([color, word]) => [count(color), word] as const)
      .filter(([n]) => n > 0)
      .map(([n, word]) => `${String(n)} ${word}`)
      .join(", "),
  };
}
