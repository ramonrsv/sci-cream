import { test, expect, type Locator, type Page } from "@playwright/test";

import { GUIDE_THEMES, type GuideTheme } from "@/lib/guide-screenshots";
import { verify } from "@/lib/util";

import { parkCursor } from "@/__tests__/e2e/util";

/**
 * Where a callout's badge sits on its box: centered on a corner, or beside it, centered vertically.
 * Beside suits a target in a crowded row, where a corner badge would cover its neighbour.
 */
export type BadgePlacement =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "left"
  | "right";

/** A side of a rectangle. */
export type Side = "left" | "top" | "right" | "bottom";

/** A lettered highlight on one element of a shot. */
export interface Callout {
  /** The letter the guide's prose refers to the element by. */
  label: string;
  /** The element the callout marks. */
  target: Locator;
  /** Where the badge sits, `top-left` by default. */
  placement?: BadgePlacement;
  /** Whether a box outlines the element, as by default, or the badge marks it alone. */
  outline?: "box" | "none";
  /**
   * Where sides of the box sit, in CSS pixels outside the element; negative is inside. A side set
   * here is used as given, where the rest are placed to keep boxes apart; see {@link boxOffsets}.
   * For an element whose content is lopsided, such as a label beside its input, a side kept out
   * while the other is pulled in won't look misplaced.
   */
  outset?: Partial<Record<Side, number>>;
}

/** What a guide image shows, and what it highlights. */
export interface Shot {
  /**
   * Path under `public/images/guide/`, without theme or extension: `["calculator", "editor"]` is
   * captured as `calculator/editor.light.png` and `.dark.png`, and named `calculator/editor.png`.
   */
  name: string[];
  /** The element the image shows. */
  frame: Locator;
  /**
   * Other elements the image shows beside the frame, such as a popup that a portal renders outside
   * it. Each is kept visible and inside the image, and may hold callouts.
   */
  include?: Locator[];
  callouts?: Callout[];
  /** Plain page background kept around the frame and its callouts, in CSS pixels. */
  padding?: number;
  /**
   * Leave focus where the setup left it, for a shot that needs it, such as an open search whose
   * query a blur would clear. By default the focused element is blurred before capture.
   */
  keepFocus?: boolean;
}

/** What a shot's setup is given: a fresh page, already in its theme, and the browser's name. */
export interface ShotContext {
  page: Page;
  browserName: string;
}

/**
 * The widest a guide screenshot shows on a docs page, in CSS pixels; a wider one is scaled down
 * to fit. It is the article's share of `.doc-shell` (`max-w-6xl`, 1152px): less the `page-gutters`
 * padding, the `md:w-44` contents rail, and the `md:gap-8` beside it.
 */
const DOCS_ARTICLE_MAX_WIDTH = 1152 - 16 - 176 - 32;

/** Default {@link Shot.padding}, room for corner badges outside the frame. */
const DEFAULT_PADDING = 16;

/** Callout metrics in CSS pixels, as the reader sees them; see {@link calloutScale}. */
const BADGE_SIZE = 20;
const BADGE_FONT_SIZE = 13;
const BADGE_GAP = 4;
const BOX_STROKE = 2;
const BOX_RADIUS = 6;
const HALO = 1;
/** How far outside its element a box sits, where no neighbour is in the way. */
const BOX_OUTSET = 3;
/** The least space between two boxes, or between a nested box and the line around it. */
const BOX_GAP = 3;
/** The furthest inside its element a box may be pulled, before its line covers the content. */
const BOX_MAX_INSET = 3;

/** Slack for floating-point error, in CSS pixels, when checking boxes are apart. */
const EPSILON = 1e-6;

/** The app's color tokens a callout is drawn in, which each theme sets. */
const CALLOUT_COLOR = "--color-alert-important";
const CALLOUT_INK = "--color-bg-page";

/** Attribute marking what the capture keeps visible: the frame, and the callouts' layer. */
const KEEP_VISIBLE = "data-guide-keep-visible";

/** An axis-aligned rectangle in CSS pixels, relative to the viewport. */
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far each side of a box sits outside its element; negative is inside. */
type Offsets = Record<Side, number>;

/** A callout as drawn: its box, if it has one, and its badge, in CSS pixels. */
interface DrawnCallout {
  label: string;
  box?: Rect;
  badge: Rect;
}

/**
 * Define a guide shot: one test per theme, each driving a fresh page into state with `setup`,
 * then capturing the shot it returns.
 */
export function guideShot(title: string, setup: (context: ShotContext) => Promise<Shot>) {
  for (const theme of GUIDE_THEMES) {
    test.describe(theme, () => {
      test.use({ colorScheme: theme });

      test(title, async ({ page, browserName }) => {
        await captureShot(page, theme, await setup({ page, browserName }));
      });
    });
  }
}

/** Capture a shot against its image in `theme`: all but its frame hidden, its callouts drawn. */
async function captureShot(page: Page, theme: GuideTheme, shot: Shot) {
  const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  expect(isDark, "the page's theme").toBe(theme === "dark");

  const specs = shot.callouts ?? [];
  const labels = specs.map((callout) => callout.label);
  expect(new Set(labels).size, `callout labels ${labels.join(",")} are not distinct`).toBe(
    labels.length,
  );

  await shot.frame.scrollIntoViewIfNeeded();
  await parkCursor(page);
  if (!shot.keepFocus) await blurActiveElement(page);

  const frame = await measure(shot.frame, "frame");
  const scale = calloutScale(frame);
  const included: Rect[] = [];
  for (const [i, locator] of (shot.include ?? []).entries()) {
    included.push(await measure(locator, `included element ${i + 1}`));
  }
  const elements: Rect[] = [];
  for (const { label, target } of specs) {
    const rect = await measure(target, `callout ${label}`);
    verify(
      [frame, ...included].some((shown) => contains(shown, rect)),
      `Callout ${label} lies outside the frame and every included element`,
    );
    elements.push(rect);
  }

  const offsets = boxOffsets(specs, elements, scale);
  const callouts: DrawnCallout[] = specs.map(({ label, placement = "top-left", outline }, i) => {
    const box = offsetRect(elements[i], offsets[i]);
    return {
      label,
      box: outline === "none" ? undefined : box,
      badge: badgeRect(box, placement, scale),
    };
  });
  verifyApart(callouts, BOX_STROKE * scale, BOX_GAP * scale);

  const clip = wholePixels(
    outset(
      union([
        frame,
        ...included,
        ...callouts.flatMap(({ box, badge }) => (box ? [box, badge] : [badge])),
      ]),
      shot.padding ?? DEFAULT_PADDING,
    ),
  );
  const viewport = page.viewportSize();
  verify(
    viewport && contains({ x: 0, y: 0, ...viewport }, clip),
    `Shot ${shot.name.join("/")} needs ${clip.width}x${clip.height} at (${clip.x}, ${clip.y}), ` +
      `outside the ${viewport?.width}x${viewport?.height} viewport; grow the viewport in the ` +
      `spec, or lower its padding where the frame is near the viewport's edge`,
  );

  await hideAllBut(page, [shot.frame, ...(shot.include ?? [])]);
  await drawCallouts(page, callouts, scale);

  const file = `${shot.name.at(-1)}.${theme}.png`;
  await expect
    .soft(page)
    .toHaveScreenshot([...shot.name.slice(0, -1), file], {
      clip,
      scale: "device",
      animations: "disabled",
      caret: "hide",
    });
}

/**
 * Take focus from whatever holds it, typically a field the setup just filled, so that the shot
 * shows no focus ring, caret or the buttons a focused field adds.
 */
async function blurActiveElement(page: Page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
}

/** The box `locator` occupies, which must be rendered and non-empty. */
async function measure(locator: Locator, what: string): Promise<Rect> {
  const rect = await locator.boundingBox();
  verify(rect && rect.width > 0 && rect.height > 0, `The ${what} isn't rendered`);
  return rect;
}

/**
 * How much larger than its nominal size to draw a callout, so that a shot wider than the docs
 * article, which shows it scaled down, still shows its callouts at their nominal size.
 */
function calloutScale(frame: Rect): number {
  return Math.max(1, frame.width / DOCS_ARTICLE_MAX_WIDTH);
}

/** An unknown in {@link boxOffsets}: one side's offset, or a centered axis's, both sides' alike. */
interface Offset {
  value: number;
  label: string;
}

/** A pair of facing sides, whose offsets together may come to `limit` at most. */
interface Spacing {
  sides: [Offset, Offset];
  limit: number;
}

/**
 * Each callout's box offsets, set so boxes keep {@link BOX_GAP} apart in packed layouts.
 *
 * A side `outset` sets is used as given. Every other starts {@link BOX_OUTSET} out, and where two
 * boxes would come closer than the gap, their facing sides are pulled in, the pair parted along the
 * axis their elements overlap least. A box moves both sides of an axis alike, staying centered on
 * its element, unless `outset` sets one of them. Pulls are shared evenly, each box pulling in only
 * as far as its tightest neighbour needs, so every pair ends the gap apart. Nested boxes, one
 * element inside the other, are left alone; {@link verifyApart} checks them.
 *
 * A box pulled more than {@link BOX_MAX_INSET} inside its element throws: its line would cover the
 * content, so an `outset` must say where it goes.
 */
function boxOffsets(callouts: Callout[], elements: Rect[], scale: number): Offsets[] {
  const outsetBy = BOX_OUTSET * scale;
  const gap = BOX_GAP * scale;

  // Offsets still to place, which start at the default and pull in from it
  const open = new Set<Offset>();
  const sides = callouts.map(({ label, outset: set = {} }): Record<Side, Offset> => {
    const offsetFor = (side: Side): Offset => {
      const value = set[side];
      if (value !== undefined) return { value: value * scale, label };
      const offset = { value: outsetBy, label };
      open.add(offset);
      return offset;
    };
    // An axis whose sides `outset` leaves both unset moves as one, keeping the box centered
    const axis = (a: Side, b: Side): [Offset, Offset] => {
      if (set[a] !== undefined || set[b] !== undefined) return [offsetFor(a), offsetFor(b)];
      const shared = offsetFor(a);
      return [shared, shared];
    };
    const [left, right] = axis("left", "right");
    const [top, bottom] = axis("top", "bottom");
    return { left, top, right, bottom };
  });

  const spacings: Spacing[] = [];
  for (const [i, a] of callouts.entries()) {
    for (const [j, b] of callouts.entries()) {
      if (j <= i || a.outline === "none" || b.outline === "none") continue;
      const [ea, eb] = [elements[i], elements[j]];
      if (contains(ea, eb) || contains(eb, ea)) continue;

      const [boxA, boxB] = [offsetRect(ea, valuesOf(sides[i])), offsetRect(eb, valuesOf(sides[j]))];
      if (!intersects(outset(boxA, gap / 2), outset(boxB, gap / 2))) continue;

      const xOverlap = overlap(ea.x, ea.width, eb.x, eb.width);
      const stacked = overlap(ea.y, ea.height, eb.y, eb.height) <= xOverlap;
      const [near, far] = (stacked ? ea.y <= eb.y : ea.x <= eb.x) ? [i, j] : [j, i];
      const [nearSide, farSide]: [Side, Side] = stacked ? ["bottom", "top"] : ["right", "left"];
      spacings.push({
        sides: [sides[near][nearSide], sides[far][farSide]],
        limit: edge(elements[far], farSide) - edge(elements[near], nearSide) - gap,
      });
    }
  }

  // Raise every open offset together, from below; one whose spacing fills is placed there
  for (;;) {
    const filling = spacings.filter(({ sides }) => sides.some((side) => open.has(side)));
    const fill = ({ sides, limit }: Spacing) => {
      const placed = sides.reduce((sum, side) => sum + (open.has(side) ? 0 : side.value), 0);
      return (limit - placed) / sides.filter((side) => open.has(side)).length;
    };
    const level = Math.min(outsetBy, ...filling.map(fill));
    if (filling.length === 0 || level >= outsetBy) break;
    for (const spacing of filling.filter((s) => fill(s) <= level + EPSILON)) {
      for (const side of spacing.sides) {
        if (!open.delete(side)) continue;
        verify(
          level >= -BOX_MAX_INSET * scale - EPSILON,
          `Callout ${side.label}'s box would sit ${(-level / scale).toFixed(2)}px inside its ` +
            `element to keep ${BOX_GAP}px from its neighbours; set its \`outset\`, ` +
            `or use \`outline: "none"\``,
        );
        side.value = level;
      }
    }
  }

  return sides.map(valuesOf);
}

/** The values `sides` hold. */
function valuesOf(sides: Record<Side, Offset>): Offsets {
  return {
    left: sides.left.value,
    top: sides.top.value,
    right: sides.right.value,
    bottom: sides.bottom.value,
  };
}

/** How far the spans `[a, a + aLength]` and `[b, b + bLength]` overlap; negative is a gap. */
function overlap(a: number, aLength: number, b: number, bLength: number): number {
  return Math.min(a + aLength, b + bLength) - Math.max(a, b);
}

/** Where `side` of `rect` lies, along its axis. */
function edge(rect: Rect, side: Side): number {
  const edges: Record<Side, number> = {
    left: rect.x,
    top: rect.y,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
  };
  return edges[side];
}

/** `rect` with each side moved out by its offset; a negative offset moves it in. */
function offsetRect(rect: Rect, offsets: Offsets): Rect {
  return {
    x: rect.x - offsets.left,
    y: rect.y - offsets.top,
    width: rect.width + offsets.left + offsets.right,
    height: rect.height + offsets.top + offsets.bottom,
  };
}

/** The badge's square for a callout's box. */
function badgeRect(box: Rect, placement: BadgePlacement, scale: number): Rect {
  const size = BADGE_SIZE * scale;
  const gap = BADGE_GAP * scale;
  const [left, right, top, bottom] = [box.x, box.x + box.width, box.y, box.y + box.height];
  const middle = box.y + box.height / 2;

  const [cx, cy] = {
    "top-left": [left, top],
    "top-right": [right, top],
    "bottom-left": [left, bottom],
    "bottom-right": [right, bottom],
    left: [left - gap - size / 2, middle],
    right: [right + gap + size / 2, middle],
  }[placement];
  return { x: cx - size / 2, y: cy - size / 2, width: size, height: size };
}

/** `rect` grown by `by` on every side. */
function outset(rect: Rect, by: number): Rect {
  return {
    x: rect.x - by,
    y: rect.y - by,
    width: rect.width + 2 * by,
    height: rect.height + 2 * by,
  };
}

/** The smallest rectangle holding all of `rects`. */
function union(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** `rect` grown out to whole CSS pixels, so the capture is whole device pixels at any scale. */
function wholePixels(rect: Rect): Rect {
  const x = Math.floor(rect.x);
  const y = Math.floor(rect.y);
  const right = Math.ceil(rect.x + rect.width);
  const bottom = Math.ceil(rect.y + rect.height);
  return { x, y, width: right - x, height: bottom - y };
}

/** Whether `inner` lies wholly within `outer`. */
function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/** Whether `a` and `b` share any area; touching edges don't count. */
function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Whether `rect` covers part of `box`'s line, which is `stroke` wide inside its edges. */
function onLine(rect: Rect, box: Rect, stroke: number): boolean {
  return intersects(rect, box) && !contains(outset(box, -stroke), rect);
}

/**
 * Verify no two callouts run into each other. Boxes keep `gap` apart, or, nested one inside the
 * other, `gap` inside the outer one's line; a badge may touch neither another badge nor another
 * callout's line. {@link boxOffsets} places boxes so; this catches an `outset` that doesn't.
 */
function verifyApart(callouts: DrawnCallout[], stroke: number, gap: number) {
  for (const [i, a] of callouts.entries()) {
    for (const b of callouts.slice(i + 1)) {
      const pair = `Callouts ${a.label} and ${b.label}`;
      if (a.box && b.box) {
        const [outer, inner] = contains(b.box, a.box) ? [b.box, a.box] : [a.box, b.box];
        verify(
          contains(outer, inner)
            ? contains(outset(outer, -stroke - gap + EPSILON), inner)
            : !intersects(outset(a.box, gap / 2 - EPSILON), outset(b.box, gap / 2 - EPSILON)),
          `${pair}'s boxes are closer than ${BOX_GAP}px; change an \`outset\`, or a target`,
        );
      }
      verify(
        !intersects(a.badge, b.badge),
        `${pair} have overlapping badges; move one with \`placement\``,
      );
      verify(
        !(b.box && onLine(a.badge, b.box, stroke)) && !(a.box && onLine(b.badge, a.box, stroke)),
        `${pair} run into each other, one's badge on the other's box; move it with \`placement\``,
      );
    }
  }
}

/**
 * Hide everything on the page but `shown`, leaving the page background `body` paints around it.
 * Hidden rather than covered, so layout holds and each element keeps its own shadow.
 */
async function hideAllBut(page: Page, shown: Locator[]) {
  for (const locator of shown) {
    await locator.evaluate((el, mark) => el.setAttribute(mark, ""), KEEP_VISIBLE);
  }
  await page.addStyleTag({
    content:
      `body *:not([${KEEP_VISIBLE}], [${KEEP_VISIBLE}] *) { visibility: hidden; }\n` +
      `[${KEEP_VISIBLE}] { visibility: visible; }`,
  });
}

/**
 * Draw `callouts` on a layer over the page: each one's box, where it has one, and its badge.
 *
 * The layer is fixed to the viewport, which the rectangles are measured against, and ignores the
 * pointer. Colors are the app's tokens, so each theme draws its own; a token the stylesheet lacks
 * throws, rather than drawing nothing.
 */
async function drawCallouts(page: Page, callouts: DrawnCallout[], scale: number) {
  const metrics = {
    fontSize: BADGE_FONT_SIZE * scale,
    stroke: BOX_STROKE * scale,
    radius: BOX_RADIUS * scale,
    halo: HALO * scale,
  };
  await page.evaluate(
    async ({ callouts, metrics, color, ink, keepVisible }) => {
      const root = getComputedStyle(document.documentElement);
      for (const token of [color, ink]) {
        if (!root.getPropertyValue(token).trim()) throw new Error(`No color token ${token}`);
      }

      const px = (n: number) => `${n}px`;
      const place = (el: HTMLElement, { x, y, width, height }: Rect) =>
        Object.assign(el.style, {
          position: "absolute",
          left: px(x),
          top: px(y),
          width: px(width),
          height: px(height),
          boxSizing: "border-box",
          boxShadow: `0 0 0 ${px(metrics.halo)} var(${ink})`,
        });

      const layer = document.createElement("div");
      layer.setAttribute(keepVisible, "");
      Object.assign(layer.style, {
        position: "fixed",
        inset: "0",
        pointerEvents: "none",
        zIndex: "2147483647",
      });
      for (const { label, box, badge } of callouts) {
        if (box) {
          const outline = document.createElement("div");
          place(outline, box);
          Object.assign(outline.style, {
            border: `${px(metrics.stroke)} solid var(${color})`,
            borderRadius: px(metrics.radius),
          });
          layer.append(outline);
        }

        const letter = document.createElement("div");
        place(letter, badge);
        letter.textContent = label;
        Object.assign(letter.style, {
          borderRadius: "9999px",
          background: `var(${color})`,
          color: `var(${ink})`,
          fontSize: px(metrics.fontSize),
          fontWeight: "700",
          lineHeight: px(badge.height),
          textAlign: "center",
        });

        layer.append(letter);
      }
      document.body.append(layer);
      await document.fonts.ready;
    },
    { callouts, metrics, color: CALLOUT_COLOR, ink: CALLOUT_INK, keepVisible: KEEP_VISIBLE },
  );
}
