import { PropKey, getMixProperty, type MixProperties, type PropRange } from "@workspace/sci-cream";
import { fpd } from "@workspace/sci-cream/constants";

import { roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { isRecipeEmpty, type RecipeSummary } from "@/lib/recipe/recipe";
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

/** A property of a mix, graded against the range a profile gives it, if any */
export interface GradedProperty {
  propKey: PropKey;
  range: PropRange | undefined;
  /** The value, rounded as it's displayed */
  value: number | undefined;
  status: RangeStatus;
}

/** `propKey` of `mix` with its status in `ranges`, graded rounded, as shown, like in Balancing */
export function gradeProperty(
  mix: MixProperties,
  propKey: PropKey,
  ranges: ReadonlyMap<PropKey, PropRange>,
): GradedProperty {
  const range = ranges.get(propKey);
  const value = roundToCompositionValueFormat(getMixProperty(mix, propKey));
  return { propKey, range, value, status: rangeStatus(value, range) };
}

/** The properties the Overview shows on auto even in range; any other only when off */
export const OVERVIEW_CORE_PROPERTIES: ReadonlySet<PropKey> = new Set([
  PropKey.TotalFats,
  PropKey.MilkFat,
  PropKey.MSNF,
  PropKey.TotalSolids,
  PropKey.POD,
  PropKey.Salt,
  PropKey.StabilizersPerWater,
  PropKey.EmulsifiersPerFat,
  PropKey.ServingTemp,
  PropKey.YolkSolids,
  PropKey.CocoaSNF,
  PropKey.NutSNF,
  PropKey.Alcohol,
]);

/**
 * The properties the Overview shows on auto, in the order of `ranges`, the profile's: each off its
 * ideal band or range, and each of {@link OVERVIEW_CORE_PROPERTIES} the recipe has any of. An empty
 * recipe, with nothing to grade, gets the core ones in `ranges`.
 */
export function getOverviewAutoKeys(
  main: RecipeSummary,
  ranges: ReadonlyMap<PropKey, PropRange>,
): Set<PropKey> {
  const ranged = [...ranges.keys()];
  if (isRecipeEmpty(main)) {
    return new Set(ranged.filter((key) => OVERVIEW_CORE_PROPERTIES.has(key)));
  }

  const graded = ranged.map((key) => gradeProperty(main.mixProperties, key, ranges));
  const off = new Set(
    graded
      .filter(({ status: { color } }) => color !== Color.GraphGreen && color !== Color.GraphGray)
      .map(({ propKey }) => propKey),
  );

  // @todo Remove once Egg Fat's range, calculated from Yolk Solids', is dropped from the crate
  if (off.has(PropKey.YolkSolids)) off.delete(PropKey.EggFat);

  const isPresent = (value: number | undefined) =>
    value !== undefined && !Number.isNaN(value) && value !== 0;
  return new Set(
    graded
      .filter(
        ({ propKey, value }) =>
          off.has(propKey) || (OVERVIEW_CORE_PROPERTIES.has(propKey) && isPresent(value)),
      )
      .map(({ propKey }) => propKey),
  );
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

/** Hardness (%) below which a mix is soft, the start of the crate's `STANDARD_HARDNESS_X_AXIS` */
const STANDARD_START = fpd.STANDARD_HARDNESS_X_AXIS.start;
/** Hardness (%) from which a mix is hard, the end of the crate's `STANDARD_HARDNESS_X_AXIS` */
const STANDARD_END = fpd.STANDARD_HARDNESS_X_AXIS.end;

/**
 * The hardness zones at a serving temperature, in order, split at the ends of the crate's standard
 * range, 5 points either side of its 75% hardness for the ideal serving temperature. Its hard end
 * is sourced there; its soft end is not. Built-in recipes that span the range, read at -14°C, show
 * where the zones lie: Grand Marnier Ice Cream (67%, soft), Standard Base (77%, standard), and
 * Underbelly's chocolates (88%, hard).
 */
export const HARDNESS_ZONES: readonly HardnessZone[] = [
  { label: "Soft", min: HARDNESS_TRACK.min, max: STANDARD_START },
  { label: "Standard", min: STANDARD_START, max: STANDARD_END },
  { label: "Hard", min: STANDARD_END, max: HARDNESS_TRACK.max },
];

/** The zone `hardness` falls in, the outer zones taking any value past their span */
export function getHardnessZone(hardness: number): HardnessZone {
  return (
    HARDNESS_ZONES.find((zone) => hardness < zone.max) ?? HARDNESS_ZONES[HARDNESS_ZONES.length - 1]
  );
}
