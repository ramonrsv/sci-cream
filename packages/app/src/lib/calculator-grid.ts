import type { Layout, LayoutItem, ResizeHandleAxis, ResponsiveLayouts } from "react-grid-layout";

import { REACT_GRID_COMPONENT_HEIGHT } from "@/lib/styles/sizes";

// 2160p: 3840px, /2 = 1920px
// 1440p: 2560px, /2 = 1280px
// 1080p: 1920px, /2 =  960px

/** Pixel-width breakpoints for the responsive grid layout */
export const GRID_BREAKPOINTS = { xl: 2080, lg: 1600, md: 1120, sm: 720, xs: 0 };

/** Number of grid columns at each breakpoint */
export const GRID_COLS = { xl: 32, lg: 24, md: 16, sm: 12, xs: 8 };

/** The key of each of the calculator's panels, in the grid and in its layouts */
export type GridPanelId =
  | "recipe"
  | "balancing"
  | "props-chart"
  | "properties"
  | "fpd-graph"
  | "composition"
  | "overview";

/** Default layout of the calculator's panels at each breakpoint */
export const DEFAULT_GRID_LAYOUTS: ResponsiveLayouts = makeDefaultLayouts();

/** Build {@link DEFAULT_GRID_LAYOUTS} from a base item per panel and per-breakpoint overrides */
function makeDefaultLayouts(): ResponsiveLayouts {
  const h = REACT_GRID_COMPONENT_HEIGHT;

  /** Full-width `w`, resolved to each breakpoint's column count before returning */
  const FW = Infinity;

  const horizVert = ["n", "e", "s", "w"] as ResizeHandleAxis[];

  /** Base layout item configuration shared across all breakpoint layouts */
  // prettier-ignore
  const base = {
    "recipe":      { i: "recipe",      h, resizeHandles: horizVert, minW: 5, minH: 6 },
    "overview":    { i: "overview",    h, resizeHandles: horizVert, minW: 4, minH: 6 },
    "props-chart": { i: "props-chart", h, resizeHandles: horizVert, minW: 4, minH: 6 },
    "balancing":   { i: "balancing",   h, resizeHandles: horizVert, minW: 5, minH: 6 },
    "fpd-graph":   { i: "fpd-graph",   h, resizeHandles: horizVert, minW: 5, minH: 8 },
    "properties":  { i: "properties",  h, resizeHandles: horizVert, minW: 4, minH: 6 },
    "composition": { i: "composition", h, resizeHandles: horizVert, minW: 6, minH: 6 },
  } satisfies Record<GridPanelId, Partial<LayoutItem>>;

  /** Merge override properties into a base layout item, producing a fully-typed `LayoutItem` */
  const update = (i: GridPanelId, updates: Partial<LayoutItem>): LayoutItem => {
    return { ...base[i], ...updates } as LayoutItem;
  };

  // prettier-ignore
  const xlLayout: LayoutItem[] = [
    update("recipe",      { x:  0, y:     0, w:   7 }),
    update("overview",    { x:  7, y:     0, w:   8 }),
    update("props-chart", { x: 15, y:     0, w:  10 }),
    update("properties",  { x: 25, y:     0, w:   7 }),
    update("balancing",   { x:  0, y:     h, w:  10 }),
    update("fpd-graph",   { x: 10, y:     h, w:  11 }),
    update("composition", { x: 21, y:     h, w:  11 }),
  ];

  // prettier-ignore
  const lgLayout: LayoutItem[] = [
    update("recipe",      { x:  0, y:     0, w:   7 }),
    update("overview",    { x:  7, y:     0, w:   6 }),
    update("props-chart", { x: 13, y:     0, w:   6 }),
    update("properties",  { x: 19, y:     0, w:   5 }),
    update("balancing",   { x:  0, y:     h, w:   8 }),
    update("fpd-graph",   { x:  8, y:     h, w:   8 }),
    update("composition", { x: 16, y:     h, w:   8 }),
  ];

  // prettier-ignore
  const mdLayout: LayoutItem[] = [
    update("recipe",      { x:  0, y:     0, w:   6 }),
    update("overview",    { x:  6, y:     0, w:   5 }),
    update("props-chart", { x: 11, y:     0, w:   5 }),
    update("balancing",   { x:  0, y:     h, w:   9, h: 10 }),
    update("fpd-graph",   { x:  9, y:     h, w:   7, h: 10 }),
    update("properties",  { x:  0, y:    21, w:   6 }),
    update("composition", { x:  6, y:    21, w:  10 }),
  ];

  // prettier-ignore
  const smLayout: LayoutItem[] = [
    update("recipe",      { x:  0, y:     0, w:   5 }),
    update("overview",    { x:  5, y:     0, w:   7, h: 10 }),
    update("balancing",   { x:  5, y:    10, w:   7 }),
    update("props-chart", { x:  0, y:     h, w:   5, h: 10 }),
    update("fpd-graph",   { x:  0, y:    21, w:   7 }),
    update("properties",  { x:  7, y:    21, w:   5 }),
    update("composition", { x:  0, y:    32, w:  FW }),
  ];

  // prettier-ignore
  const xsLayout: LayoutItem[] = [
    update("recipe",      { x:  0, y:     0, w:  FW }),
    update("overview",    { x:  0, y:     h, w:  FW }),
    update("balancing",   { x:  0, y: h * 2, w:  FW }),
    update("props-chart", { x:  0, y: h * 3, w:  FW }),
    update("fpd-graph",   { x:  0, y: h * 4, w:  FW }),
    update("properties",  { x:  0, y: h * 5, w:  FW }),
    update("composition", { x:  0, y: h * 6, w:  FW }),
  ];

  /** A layout with each `FW` width resolved to the breakpoint's column count */
  const resolveFW = (bp: keyof typeof GRID_COLS, layout: LayoutItem[]) =>
    layout.map((item) => (item.w === FW ? { ...item, w: GRID_COLS[bp] } : item));

  return {
    xl: resolveFW("xl", xlLayout),
    lg: resolveFW("lg", lgLayout),
    md: resolveFW("md", mdLayout),
    sm: resolveFW("sm", smLayout),
    xs: resolveFW("xs", xsLayout),
  };
}

/**
 * A breakpoint's layout as the `update(…)` lines {@link makeDefaultLayouts} declares it with,
 * ordered by row then column, giving `h` only where it differs from the base height, `y` as a
 * multiple of the base height and a full-width `w` as `FW`.
 */
export function formatLayoutItems(layout: Layout, breakpoint: keyof typeof GRID_COLS): string {
  const keyWidth = Math.max(...layout.map((item) => item.i.length)) + 3; // `"key",`
  return [...layout]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(({ i, x, y, w, h }) => {
      const key = `"${i}",`.padEnd(keyWidth);
      const width = w === GRID_COLS[breakpoint] ? "FW" : w;
      const pos = `x: ${pad(x, 2)}, y: ${pad(formatY(y), 5)}, w: ${pad(width, 3)}`;
      const height = h === REACT_GRID_COMPONENT_HEIGHT ? "" : `, h: ${h}`;
      return `    update(${key} { ${pos}${height} }),`;
    })
    .join("\n");
}

/** A `y` as `h` or `h * n` where it is a nonzero multiple of the base height `h` */
function formatY(y: number): string | number {
  const n = y / REACT_GRID_COMPONENT_HEIGHT;
  if (y === 0 || !Number.isInteger(n)) return y;
  return n === 1 ? "h" : `h * ${n}`;
}

/** Right-align a value in `width` characters */
const pad = (value: string | number, width: number) => String(value).padStart(width);
