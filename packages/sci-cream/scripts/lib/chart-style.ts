/**
 * What the Reference's charts share: how their numbers are written, and the page's colors, each
 * with a fallback that reads on light and dark, for a chart's file opened by itself.
 */

/** Names, titles, and values. */
export const INK = "var(--color-text-primary, #808080)";
/** Ticks, notes, and the lines and bands that marks are compared with. */
export const MUTED = "var(--color-text-secondary, #808080)";
/** Grid lines. */
export const GRID = "var(--color-border, #80808040)";
/** The page behind the chart, for a ring that parts a mark from what it overlaps. */
export const SURFACE = "var(--color-bg-page, transparent)";
/** Marks of a chart's first, or only, group. */
export const BLUE = "var(--color-cat-blue, #2a78d6)";
/** Marks of a chart's second group. */
export const ORANGE = "var(--color-cat-orange, #eb6834)";

/** `value` to a tenth, without a trailing zero. */
export const round = (value: number) => String(Math.round(value * 10) / 10);
