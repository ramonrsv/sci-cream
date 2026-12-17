import { Color, ThemeColor, getCssColor, statusInkCss } from "@/lib/styles/colors";
import { formatCompositionValue } from "@/lib/comp-value-format";

import { type PropMeter, refColor } from "./properties-plot";

/** Width and height (px) of a line swatch in the readout; the line runs across its middle. */
const LINE_SWATCH_WIDTH = 14;
const SWATCH_HEIGHT = 10;
/** Width (px) of the target's tick swatch, which stands upright across its box. */
const TICK_SWATCH_WIDTH = 4;

/** One series in the {@link CompareReadout}: its name, how the chart draws it, and its value. */
interface ReadoutEntry {
  label: string;
  color: string;
  swatch: "dot" | "line" | "tick";
  value?: number;
  ink?: string;
}

/**
 * The block under the chart that names each series, like a legend, and shows its value for the
 * property under the pointer or the keyboard. Its first line names the property; under it, two
 * columns hold the main recipe and the target, then the references. Each line has a fixed height
 * and each name is truncated, its full name on hover, so moving between properties never shifts
 * the layout. The target's entry shows whenever any displayed property has a target, so it doesn't
 * come and go; with nothing picked, every name stays and each value is a dash.
 */
export function CompareReadout({
  meter,
  names,
  hasTarget,
}: {
  meter?: PropMeter;
  names: string[];
  hasTarget: boolean;
}) {
  const main: ReadoutEntry = {
    label: names[0],
    color: getCssColor(meter ? meter.status : Color.GraphGreen),
    swatch: "dot",
    value: meter?.mainValue,
    ink: meter && (statusInkCss(meter.status) ?? undefined),
  };
  const target: ReadoutEntry | undefined = hasTarget
    ? {
        label: "Target",
        color: getCssColor(ThemeColor.TextPrimary),
        swatch: "tick",
        value: meter?.target,
      }
    : undefined;
  const refEntries: ReadoutEntry[] = names
    .slice(1)
    .map((label, j) => ({ label, color: refColor(j), swatch: "line", value: meter?.refValues[j] }));

  return (
    <div
      className={[
        "border-brd text-secondary grid shrink-0 auto-rows-5 grid-cols-2",
        "items-center gap-x-4 overflow-hidden border-t px-3 py-1 text-xs",
      ].join(" ")}
      data-testid="properties-chart-legend"
      aria-live="polite"
    >
      <span
        className="col-span-2 min-w-0 truncate"
        title={meter?.label}
        data-testid="properties-chart-readout-prop"
      >
        {meter ? (
          <span className="text-primary font-semibold">{meter.label}</span>
        ) : (
          "Pick a property"
        )}
      </span>
      <ReadoutCell entry={main} picked={meter !== undefined} />
      {target ? <ReadoutCell entry={target} picked={meter !== undefined} /> : <span />}
      {refEntries.map((entry, j) => (
        <ReadoutCell key={j} entry={entry} picked={meter !== undefined} />
      ))}
    </div>
  );
}

/** One series in the {@link CompareReadout}: its swatch, its name and its value, or a dash. */
function ReadoutCell({ entry, picked }: { entry: ReadoutEntry; picked: boolean }) {
  const { label, color, swatch, value, ink } = entry;
  const swatchWidth = swatch === "tick" ? TICK_SWATCH_WIDTH : LINE_SWATCH_WIDTH;
  return (
    <span
      className="flex min-w-0 items-center gap-1.5"
      data-testid="properties-chart-readout-entry"
      data-swatch={swatch}
    >
      {swatch === "dot" ? (
        <span
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden
        />
      ) : (
        <svg width={swatchWidth} height={SWATCH_HEIGHT} className="shrink-0" aria-hidden>
          {swatch === "tick" ? (
            <line
              x1={swatchWidth / 2}
              x2={swatchWidth / 2}
              y1={0}
              y2={SWATCH_HEIGHT}
              stroke={color}
              strokeWidth={2.5}
            />
          ) : (
            <line
              x1={0}
              x2={swatchWidth}
              y1={SWATCH_HEIGHT / 2}
              y2={SWATCH_HEIGHT / 2}
              stroke={color}
              strokeWidth={2}
            />
          )}
        </svg>
      )}
      <span className="min-w-0 flex-1 truncate" title={label}>
        {label}
      </span>
      <span
        className="text-primary min-w-[5ch] shrink-0 text-right font-semibold tabular-nums"
        style={picked && ink ? { color: ink } : undefined}
        data-testid="properties-chart-readout-value"
      >
        {picked && value !== undefined ? formatCompositionValue(value).trim() : "–"}
      </span>
    </span>
  );
}
