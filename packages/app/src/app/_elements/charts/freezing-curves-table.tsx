import { getCssColor } from "@/lib/styles/colors";
import { formatTemp } from "@/lib/temperature";
import {
  DRAW_HARDNESS,
  SERVING_HARDNESS,
  drawTemp,
  hardnessAt,
  hardnessZone,
  iceShareOfMix,
  initialFreezingPoint,
  servingTemp,
} from "@/lib/sci-cream/freezing-curves";

import {
  FROZEN_WATER_DASH,
  FROZEN_WATER_WIDTH,
  HARDNESS_WIDTH,
  type CurveSeries,
} from "./freezing-curves-chart";

/** Width and height (px) of a line swatch in the key */
const SWATCH_WIDTH = 18;
const SWATCH_HEIGHT = 6;

/** Shown in place of a reading a recipe doesn't have, such as an empty recipe's */
const MISSING = "–";

/**
 * A temperature as the table prints it: one decimal, no unit, since the headers carry it. A point
 * at or above 0°C is missing, as an empty recipe's are, its curves sitting at 0°C.
 */
const temp = (value: number) => (Number.isFinite(value) && value < 0 ? value.toFixed(1) : MISSING);

/** A key entry: a line swatch, solid or dashed, and its name */
function KeyLine({ label, dash }: { label: string; dash?: string }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <svg width={SWATCH_WIDTH} height={SWATCH_HEIGHT} aria-hidden className="shrink-0">
        <line
          x1={1}
          x2={SWATCH_WIDTH - 1}
          y1={SWATCH_HEIGHT / 2}
          y2={SWATCH_HEIGHT / 2}
          stroke="currentColor"
          strokeWidth={dash ? FROZEN_WATER_WIDTH : HARDNESS_WIDTH}
          strokeDasharray={dash}
        />
      </svg>
      {label}
    </span>
  );
}

/** The key to the chart's line styles: solid for hardness, dashed for frozen water */
export function FreezingCurvesKey({ className = "" }: { className?: string }) {
  return (
    <span className={`flex ${className}`}>
      <KeyLine label="Hardness" />
      <KeyLine label="Frozen water" dash={FROZEN_WATER_DASH} />
    </span>
  );
}

/**
 * The Freezing Curves panel's foot: a row per recipe of the points its chart marks (where it starts
 * freezing, draws and serves, in °C) and, at the `readout` temperature, how hard it is, in which
 * band, and how much of the mix is ice. The first header cell is the chart's key, naming the two
 * line styles; each row names its recipe by the color its lines wear.
 */
export function FreezingCurvesTable({
  series,
  readout,
}: {
  series: CurveSeries[];
  readout: number;
}) {
  return (
    <div className="border-brd shrink-0 overflow-x-auto border-t px-2 pb-1.5">
      <table
        className="w-full border-collapse text-sm tabular-nums"
        data-testid="freezing-curves-table"
      >
        <thead className="text-txt-sec text-xs leading-tight">
          <tr className="[&>th]:px-1.5 [&>th]:pt-1.5 [&>th]:pb-1 [&>th]:align-bottom [&>th]:font-medium">
            <th scope="col" className="text-left" data-testid="freezing-curves-key">
              <FreezingCurvesKey className="flex-col gap-0.5" />
            </th>
            <th scope="col" className="text-right">
              Starts
              <br />
              freezing
            </th>
            <th scope="col" className="text-right">
              Draw
              <br />
              <span className="font-normal">{DRAW_HARDNESS}% hard</span>
            </th>
            <th scope="col" className="text-right">
              Serve
              <br />
              <span className="font-normal">{SERVING_HARDNESS}% hard</span>
            </th>
            <th
              scope="col"
              className="bg-page rounded-t-md text-right"
              data-testid="freezing-curves-at"
            >
              At {formatTemp(readout)}
              <br />
              <span className="font-normal">hardness · ice</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {series.map(({ id, name, color, curves }) => {
            const hardness = hardnessAt(curves, readout);
            const ice = iceShareOfMix(curves, readout);
            return (
              <tr
                key={id}
                className="border-brd border-t [&>td]:px-1.5 [&>td]:py-1 [&>td]:text-right [&>td]:whitespace-nowrap"
                data-testid={`freezing-curves-row-${id}`}
              >
                <th scope="row" className="max-w-40 px-1.5 py-1 text-left font-normal">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-0.75 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: getCssColor(color) }}
                      aria-hidden
                    />
                    <span className="truncate" title={name}>
                      {name}
                    </span>
                  </span>
                </th>
                <td>{temp(initialFreezingPoint(curves))}</td>
                <td>{temp(drawTemp(curves))}</td>
                <td className="font-semibold">{temp(servingTemp(curves))}</td>
                <td className="bg-page leading-tight">
                  {Number.isFinite(hardness) ? (
                    <>
                      {Math.round(hardness)}%{" "}
                      <span className="text-txt-sec text-xs">
                        {hardnessZone(hardness).toLowerCase()}
                      </span>
                      <span className="text-txt-sec block text-xs">
                        {Number.isFinite(ice) ? `${Math.round(ice)}% of mix is ice` : MISSING}
                      </span>
                    </>
                  ) : (
                    MISSING
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
