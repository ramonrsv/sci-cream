/**
 * The Reference's map of the bulk sweeteners: sweetness across, freezing point depression up, each
 * as its constant in `constants::pod` and `constants::pac`, against sucrose at 100 and 100.
 *
 * Drawn for the app alone, which inlines it (`data-inline`), so its colors and font are the page's.
 */
import type { pac, pod } from "../../src/ts/constants";

/** A constant that both modules have. */
type Constant = keyof typeof pod & keyof typeof pac;

/** The values the map plots, by module and constant. */
export type SweetenerValues = Record<"pod" | "pac", Record<Constant, number>>;

/** Where a dot's label goes, from the dot. */
type Side = "above" | "above left" | "below" | "left" | "right";

/** A sweetener on the map: the constant holding its values, and the side its label fits on. */
interface Sweetener {
  constant: Constant;
  side: Side;
}

/** The groups the map tells apart, by the color of their dots. */
const GROUPS: { name: string; color: string; sweeteners: Sweetener[] }[] = [
  {
    name: "Sugars",
    color: "var(--color-cat-blue, #2a78d6)",
    sweeteners: [
      { constant: "SUCROSE", side: "below" },
      { constant: "GLUCOSE", side: "above" },
      { constant: "FRUCTOSE", side: "above" },
      { constant: "GALACTOSE", side: "below" },
      { constant: "LACTOSE", side: "below" },
      { constant: "MALTOSE", side: "above" },
      { constant: "TREHALOSE", side: "below" },
    ],
  },
  {
    name: "Polyols",
    color: "var(--color-cat-orange, #eb6834)",
    sweeteners: [
      { constant: "ERYTHRITOL", side: "left" },
      { constant: "MALTITOL", side: "above left" },
      { constant: "SORBITOL", side: "left" },
      { constant: "XYLITOL", side: "left" },
      { constant: "GLYCERIN", side: "right" },
    ],
  },
];

/** Size of the drawing, in its own units, and the plot's edges in it. */
const SIZE = { width: 480, height: 416 };
const PLOT = { left: 34, right: 466, top: 34, bottom: 372 };
/** The ranges the axes span, and their ticks. */
const POD = { min: 0, max: 200, ticks: [0, 50, 100, 150, 200] };
const PAC = { min: 50, max: 400, ticks: [100, 200, 300, 400] };
/** Sucrose's POD and PAC, which every other is relative to. */
const SUCROSE = 100;

/** Radii of a dot and of the invisible target around it that shows its values. */
const DOT_RADIUS = 5;
const TARGET_RADIUS = 11;

/** A label's offset from its dot, and how its text aligns there. */
const LABEL: Record<Side, { dx: number; dy: number; anchor: string }> = {
  above: { dx: 0, dy: -11, anchor: "middle" },
  "above left": { dx: 5, dy: -11, anchor: "end" },
  below: { dx: 0, dy: 19, anchor: "middle" },
  left: { dx: -11, dy: 4, anchor: "end" },
  right: { dx: 11, dy: 4, anchor: "start" },
};

/** The page's colors, each with a fallback that reads on light and dark, for the file by itself. */
const INK = "var(--color-text-primary, #808080)";
const MUTED = "var(--color-text-secondary, #808080)";
const GRID = "var(--color-border, #80808040)";
const SURFACE = "var(--color-bg-page, transparent)";

/** `value` to a tenth, without a trailing zero. */
const round = (value: number) => String(Math.round(value * 10) / 10);

const xOf = (pod: number) =>
  round(PLOT.left + ((pod - POD.min) / (POD.max - POD.min)) * (PLOT.right - PLOT.left));
const yOf = (pac: number) =>
  round(PLOT.bottom - ((pac - PAC.min) / (PAC.max - PAC.min)) * (PLOT.bottom - PLOT.top));

/** A line across the plot at `pac`, or down it at `pod`. */
const across = (pac: number) => `<path d="M${PLOT.left} ${yOf(pac)}H${PLOT.right}"/>`;
const down = (pod: number) => `<path d="M${xOf(pod)} ${PLOT.top}V${PLOT.bottom}"/>`;

/** The dot and label of `sweetener`, whose values show over the dot. */
function mark({ constant, side }: Sweetener, color: string, values: SweetenerValues): string {
  const [pod, pac] = [values.pod[constant], values.pac[constant]];
  if (pod < POD.min || pod > POD.max || pac < PAC.min || pac > PAC.max) {
    throw new Error(`${constant}, at POD ${pod} and PAC ${pac}, is off the sweetener map`);
  }
  const name = constant[0] + constant.slice(1).toLowerCase();
  const { dx, dy, anchor } = LABEL[side];
  const weight = constant === "SUCROSE" ? "; font-weight: 600" : "";
  return `<g transform="translate(${xOf(pod)} ${yOf(pac)})">
<title>${name}: POD ${round(pod)}, PAC ${round(pac)}</title>
<circle r="${TARGET_RADIUS}" style="fill: transparent"/>
<circle r="${DOT_RADIUS}" style="fill: ${color}; stroke: ${SURFACE}; stroke-width: 2; paint-order: stroke"/>
<text x="${dx}" y="${dy}" text-anchor="${anchor}" style="fill: ${INK}; stroke: ${SURFACE}; stroke-width: 4; stroke-linejoin: round; paint-order: stroke${weight}">${name}</text>
</g>`;
}

/** The map of `values` as an SVG file. */
export function sweetenerMap(values: SweetenerValues): string {
  const legend = GROUPS.map(({ name, color }, i) => {
    const x = PLOT.right - (GROUPS.length - i) * 68 + 8;
    return `<circle cx="${x}" cy="12" r="${DOT_RADIUS}" style="fill: ${color}"/><text x="${x + 10}" y="16" style="fill: ${INK}">${name}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE.width} ${SIZE.height}" style="font-size: 12.5px">
<!-- Generated by scripts/gen-figures.ts from the crate's constants; edit scripts/lib/sweetener-map.ts -->
${legend.join("\n")}
<g style="stroke: ${GRID}">
${[...PAC.ticks.map(across), ...POD.ticks.map(down)].join("\n")}
</g>
<g style="stroke: ${MUTED}; stroke-width: 1.5; stroke-dasharray: 6 4">
${across(SUCROSE)}
${down(SUCROSE)}
</g>
<g style="fill: ${MUTED}; font-variant-numeric: tabular-nums">
${PAC.ticks.map((pac) => `<text x="${PLOT.left - 8}" y="${Number(yOf(pac)) + 4}" text-anchor="end">${pac}</text>`).join("\n")}
${POD.ticks.map((pod) => `<text x="${xOf(pod)}" y="${PLOT.bottom + 18}" text-anchor="middle">${pod}</text>`).join("\n")}
</g>
<g style="fill: ${INK}">
<text x="0" y="16">↑ Freezing point depression (PAC)</text>
<text x="${PLOT.right}" y="${SIZE.height - 6}" text-anchor="end">Sweetness (POD) →</text>
</g>
<g style="fill: ${MUTED}; font-style: italic">
<text x="${PLOT.left + 8}" y="${PLOT.top + 18}">Softer, less sweet</text>
<text x="${PLOT.right - 8}" y="${PLOT.top + 18}" text-anchor="end">Softer, sweeter</text>
</g>
${GROUPS.flatMap(({ color, sweeteners }) => sweeteners.map((s) => mark(s, color, values))).join("\n")}
</svg>
`;
}
