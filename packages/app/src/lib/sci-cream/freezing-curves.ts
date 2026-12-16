import {
  CompKey,
  CurveKey,
  get_draw_temp_x_axis,
  get_home_freezer_temp,
  get_serving_temp_x_axis,
  get_standard_hardness_x_axis_end,
  get_standard_hardness_x_axis_start,
  get_storage_freezer_temp,
  type MixProperties,
} from "@workspace/sci-cream";

/**
 * A freezing curve's temperatures (°C), one per whole percent: `temps[i]` is the curve's at x
 * value `i`, the percent of the mix's water frozen, or on the hardness curve its "hardness". The
 * crate gives 100, for `i` in `[0, 99]`, falling far below the chart's floor at their cold end.
 */
export type CurveTemps = Float64Array;

/**
 * Reads a recipe's curves between their points, as the crate's `Curves` does, so a reading here
 * matches the crate's own, such as its serving temperature
 */
export interface CurveReader {
  /** The `key` curve's x value (%) at `temp` (°C): 0 warmer than its first point, NaN past it */
  xAxisAtTemp(key: CurveKey, temp: number): number;
  /** The `key` curve's temperature (°C) at `xAxis` (%), NaN outside its x range */
  tempAtXAxis(key: CurveKey, xAxis: number): number;
}

/** A recipe's two freezing curves to draw, a reader to read them between points, and its water */
export interface FreezingCurves {
  /** Hardness against temperature: the frozen water curve shifted by the hardness factor (HF) */
  hardness: CurveTemps;
  /** Percent of the mix's water that is frozen against temperature */
  frozenWater: CurveTemps;
  /** Readings between the curves' points, from the crate */
  read: CurveReader;
  /** Water in g/100 g of mix, to turn frozen water into ice as a share of the whole mix */
  water: number;
}

/** Hardness (%) below which a mix reads as soft, the crate's `STANDARD_HARDNESS_X_AXIS` start */
export const STANDARD_START_HARDNESS = get_standard_hardness_x_axis_start();
/** Hardness (%) from which a mix reads as hard, the crate's `STANDARD_HARDNESS_X_AXIS` end */
export const STANDARD_END_HARDNESS = get_standard_hardness_x_axis_end();

/**
 * Hardness (%) at the serving temperature, the crate's `SERVING_TEMP_X_AXIS`, read on the hardness
 * curve as its `FpdKey.ServingTemp` is
 */
export const SERVING_HARDNESS = get_serving_temp_x_axis();
/**
 * Hardness (%) at which a machine draws ice cream, the crate's `DRAW_TEMP_X_AXIS`, read on the
 * hardness curve as its `FpdKey.DrawTemp` is
 */
export const DRAW_HARDNESS = get_draw_temp_x_axis();

/** A home freezer's temperature (°C), the crate's `HOME_FREEZER_TEMP`, the readout's default */
export const HOME_FREEZER_TEMP = get_home_freezer_temp();
/** A storage freezer's temperature (°C), the crate's `STORAGE_FREEZER_TEMP` */
export const STORAGE_FREEZER_TEMP = get_storage_freezer_temp();

/**
 * How firm a mix reads, split at {@link STANDARD_START_HARDNESS} and {@link STANDARD_END_HARDNESS}
 */
export enum HardnessZone {
  Soft = "Soft",
  Scoopable = "Scoopable",
  Hard = "Hard",
}

/**
 * Reads a mix's curves once, each a copy the WASM getter makes, and reads between their points
 * through the mix, which must outlive the returned curves
 */
export function readFreezingCurves(mix: MixProperties): FreezingCurves {
  return {
    hardness: mix.get_fpd_curve(CurveKey.Hardness),
    frozenWater: mix.get_fpd_curve(CurveKey.FrozenWater),
    read: {
      xAxisAtTemp: (key, temp) => mix.get_fpd_curve_x_axis_at_temp(key, temp),
      tempAtXAxis: (key, xAxis) => mix.get_fpd_curve_temp_at_x_axis(key, xAxis),
    },
    water: mix.get_comp(CompKey.Water),
  };
}

/** The hardness (%) at `temp` (°C), NaN for an unfrozen recipe's flat curve or past the curve */
export function hardnessAt(curves: FreezingCurves, temp: number): number {
  return curves.read.xAxisAtTemp(CurveKey.Hardness, temp);
}

/** The {@link HardnessZone} a hardness (%) falls in, each zone starting at its lower edge */
export function hardnessZone(hardness: number): HardnessZone {
  if (hardness < STANDARD_START_HARDNESS) return HardnessZone.Soft;
  if (hardness < STANDARD_END_HARDNESS) return HardnessZone.Scoopable;
  return HardnessZone.Hard;
}

/** The temperatures (°C) between which a mix is scoopable: `warm` at the soft end */
export function scoopableRange(curves: FreezingCurves): { warm: number; cold: number } {
  return {
    warm: curves.read.tempAtXAxis(CurveKey.Hardness, STANDARD_START_HARDNESS),
    cold: curves.read.tempAtXAxis(CurveKey.Hardness, STANDARD_END_HARDNESS),
  };
}

/** The serving temperature (°C), the crate's: the hardness curve at {@link SERVING_HARDNESS} */
export function servingTemp(curves: FreezingCurves): number {
  return curves.read.tempAtXAxis(CurveKey.Hardness, SERVING_HARDNESS);
}

/** The draw temperature (°C), the crate's: the hardness curve at {@link DRAW_HARDNESS} */
export function drawTemp(curves: FreezingCurves): number {
  return curves.read.tempAtXAxis(CurveKey.Hardness, DRAW_HARDNESS);
}

/** The temperature (°C) at which the mix starts to freeze, the crate's FPD: frozen water at 0% */
export function initialFreezingPoint(curves: FreezingCurves): number {
  return curves.read.tempAtXAxis(CurveKey.FrozenWater, 0);
}

/**
 * Ice as a percent of the whole mix at `temp` (°C): the share of the water that is frozen, scaled
 * by the mix's water content. Frozen water counts only the water; this counts what you bite into.
 */
export function iceShareOfMix(curves: FreezingCurves, temp: number): number {
  return (curves.read.xAxisAtTemp(CurveKey.FrozenWater, temp) * curves.water) / 100;
}

/**
 * The window a freezing chart draws: `x` in percent from `x0` to `x1`, temperature from `y0` at the
 * top down to `y1` at the bottom, with tick steps for each axis.
 */
export interface ChartDomain {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  xStep: number;
  yStep: number;
}

/** The whole chart: 0-100% across, 0 to -30°C down */
export const FULL_DOMAIN: ChartDomain = { x0: 0, x1: 100, y0: 0, y1: -30, xStep: 25, yStep: 5 };

/** Leftmost percent of the focus window, just short of the draw point at 50% hardness */
const FOCUS_X0 = 40;
/** Tick step (°C) in the focus window; its edges snap to multiples of this */
const FOCUS_Y_STEP = 2;
/** Room (°C) above the warmest draw temperature and below the coldest serving or freezer one */
const FOCUS_Y_MARGIN_TOP = 1;
const FOCUS_Y_MARGIN_BOTTOM = 3;

/**
 * A window around the temperatures that matter for the given recipes: from just above the warmest
 * draw temperature down past the colder of the coldest serving temperature and the home freezer,
 * across from {@link FOCUS_X0}%. Falls back to {@link FULL_DOMAIN} when no recipe has readings.
 */
export function focusDomain(recipes: readonly FreezingCurves[]): ChartDomain {
  const draws = recipes.map(drawTemp).filter(Number.isFinite);
  const serves = recipes.map(servingTemp).filter(Number.isFinite);
  if (draws.length === 0 || serves.length === 0) return FULL_DOMAIN;

  const top = Math.max(...draws) + FOCUS_Y_MARGIN_TOP;
  const bottom = Math.min(HOME_FREEZER_TEMP, ...serves) - FOCUS_Y_MARGIN_BOTTOM;
  const y0 = Math.min(-FOCUS_Y_STEP, Math.ceil(top / FOCUS_Y_STEP) * FOCUS_Y_STEP);
  const y1 = Math.floor(bottom / FOCUS_Y_STEP) * FOCUS_Y_STEP;

  return { x0: FOCUS_X0, x1: 100, y0, y1, xStep: 10, yStep: FOCUS_Y_STEP };
}
