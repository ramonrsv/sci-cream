import { CurveKey } from "@workspace/sci-cream";

import type { FreezingCurves } from "@/lib/sci-cream/freezing-curves";

/** A straight freezing curve: `start` °C at 0%, falling `slope` °C per percent */
export interface Line {
  slope: number;
  start: number;
}

/** A curve's 100 temperatures along `line`, one per whole percent, as the crate gives them */
export const lineTemps = ({ slope, start }: Line) =>
  Float64Array.from({ length: 100 }, (_, i) => start - slope * i);

/**
 * Freezing curves along two straight lines, with `water` g/100 g, read between their points as the
 * crate reads its curves: 0% warmer than a line's start, NaN past its 99% end or on a flat line
 */
export function straightCurves(hardness: Line, frozenWater: Line, water: number): FreezingCurves {
  const lines = { [CurveKey.Hardness]: hardness, [CurveKey.FrozenWater]: frozenWater };
  return {
    hardness: lineTemps(hardness),
    frozenWater: lineTemps(frozenWater),
    read: {
      xAxisAtTemp: (key, temp) => {
        const { slope, start } = lines[key];
        if (temp > start) return 0;
        const xAxis = slope > 0 ? (start - temp) / slope : NaN;
        return xAxis <= 99 ? xAxis : NaN;
      },
      tempAtXAxis: (key, xAxis) => {
        const { slope, start } = lines[key];
        return xAxis >= 0 && xAxis <= 99 ? start - slope * xAxis : NaN;
      },
    },
    water,
  };
}
