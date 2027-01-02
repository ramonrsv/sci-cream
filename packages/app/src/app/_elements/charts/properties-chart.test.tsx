import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, act, fireEvent } from "@testing-library/react";

import { Color, ThemeColor, getCssColor, statusInkCss } from "@/lib/styles/colors";
import { PropertiesBarChart, PropertiesChartView } from "@/app/_elements/charts/properties-chart";
import { plotHeight, refColor, trackThickness } from "@/app/_elements/charts/properties-plot";
import {
  computeMeterDomain,
  resolveMeterDomain,
  valueToMeterPct,
} from "@/app/_elements/range-meter";
import { NormMode, NORM_MODE_SHORT_LABELS } from "@/app/_elements/selects/normalize-toggle-select";
import { ColorMode, resolveStatusColor } from "@/app/_elements/selects/color-toggle-select";
import type { TargetsMap } from "@/app/_elements/balancing/balancing";
import { filterActiveSlots } from "@/lib/recipe/recipe";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import {
  applyQtyToggle,
  formatCompositionValue,
  roundToCompositionValueFormat,
} from "@/lib/comp-value-format";
import { getSelectedOptionLabel, openPanelSettings } from "@/__tests__/unit/select";
import { COMPARE_DEFAULT_PROPERTIES } from "@/lib/sci-cream/compare";
import { UNCONDITIONAL_AUTO_PROPERTIES } from "@/lib/sci-cream/sci-cream";

import {
  CompKey,
  RatioKey,
  PropKey,
  MixProperties,
  getMixProperty,
  getMixScopePropKeys,
  isPropKeyQuantity,
  prop_key_as_short_str,
  type Bounds,
} from "@workspace/sci-cream";

import { STORAGE_KEYS } from "@/lib/storage-keys";

import { RecipeID } from "@/__tests__/assets";
import {
  ICE_CREAM_RANGES,
  makeMockRecipeContext,
  getCompLabel,
  configCustomKeysAll,
  setKeyFilterSelect,
  setNormModeSelect,
  setColorModeSelect,
} from "@/__tests__/unit/util";

/** A landscape container, so the chart draws vertical columns with room for their values. */
const DEFAULT_SIZE = { width: 800, height: 300 };

// Drive the chart's layout by controlling the measured container size. `null` leaves the chart
// unmeasured, as on production's first paint, when it draws nothing yet.
let mockSize: { width: number; height: number } | null = DEFAULT_SIZE;

vi.mock("@/lib/hooks/use-element-size", () => ({
  useElementSize: () => ({ ref: { current: null }, size: mockSize }),
}));

/** Every property's `<g>`, in drawing order. */
function propGroups(): Element[] {
  return Array.from(document.querySelectorAll('[data-testid="properties-chart-prop"]'));
}

/** The `<g>` of `propKey`. */
function group(propKey: PropKey): Element {
  const g = document.querySelector(`[data-testid="properties-chart-prop"][data-key="${propKey}"]`);
  expect(g).not.toBeNull();
  return g!;
}

/** The first mark of `propKey` whose `data-part` is `name`, or `null`. */
function part(propKey: PropKey, name: string): Element | null {
  return group(propKey).querySelector(`[data-part="${name}"]`);
}

/** Every mark of `propKey` whose `data-part` is `name`. */
function parts(propKey: PropKey, name: string): Element[] {
  return Array.from(group(propKey).querySelectorAll(`[data-part="${name}"]`));
}

/** A mark's position on its 0–100 track. */
function pctOf(el: Element | null, attr = "data-pct"): number {
  expect(el).not.toBeNull();
  return Number(el!.getAttribute(attr));
}

/** Each series the readout names, in order: the main recipe, the target, then each reference. */
function readoutLabels(): string[] {
  return screen
    .getAllByTestId("properties-chart-readout-entry")
    .map((entry) => entry.querySelector("[title]")!.textContent);
}

/** The value the readout shows for each series, in the order of {@link readoutLabels}. */
function readoutValues(): string[] {
  return screen.getAllByTestId("properties-chart-readout-value").map((v) => v.textContent);
}

/** Each drawn property's key, in order. */
function shownKeys(): (string | null)[] {
  return propGroups().map((g) => g.getAttribute("data-key"));
}

/** The full name of each drawn property, in order. */
function shownLabels(): string[] {
  return propGroups().map((g) => g.querySelector('[data-part="name"] > title')!.textContent);
}

/**
 * The qty-toggled true (unnormalized) value the chart uses before normalizing, or `undefined` when
 * the property is absent or zero (`applyQtyToggle` returns `undefined` for an exact-zero value).
 *
 * Mirrors the chart's own rounding to the displayed precision, so it is only a geometry mirror —
 * the precision itself is pinned independently by the TargetCentered test below.
 */
function truePropValue(
  mixProps: MixProperties,
  mixTotal: number,
  propKey: PropKey,
): number | undefined {
  return roundToCompositionValueFormat(
    applyQtyToggle(
      getMixProperty(mixProps, propKey),
      mixTotal,
      mixTotal,
      QtyToggle.Percentage,
      isPropKeyQuantity(propKey),
    ),
  );
}

/** `propKey`'s acceptable range in {@link ICE_CREAM_RANGES}, which the chart is given */
function acceptableRange(propKey: PropKey): Bounds | undefined {
  return ICE_CREAM_RANGES.get(propKey)?.acceptable;
}

/** Expected normalized (0–100) main bar length for a single-recipe render — mirrors the chart. */
function expectedMainNorm(mixProps: MixProperties, mixTotal: number, propKey: PropKey): number {
  const range = acceptableRange(propKey);
  const value = truePropValue(mixProps, mixTotal, propKey);
  const domain = computeMeterDomain([range?.min, range?.max, value]);
  return domain === undefined || value === undefined || Number.isNaN(value)
    ? NaN
    : valueToMeterPct(value, domain);
}

/** Convenience: build active recipes from a mock context and render the bar chart with them */
function renderFromContext(
  recipeIds: RecipeID[],
  propKeys: PropKey[] = getMixScopePropKeys(),
  targets?: TargetsMap,
  normMode?: NormMode,
  colorMode?: ColorMode,
) {
  const recipeCtx = makeMockRecipeContext(recipeIds);
  const active = filterActiveSlots(recipeCtx.recipes);
  return {
    recipeCtx,
    active,
    ...render(
      <PropertiesBarChart
        main={active[0]}
        ranges={ICE_CREAM_RANGES}
        refs={active.slice(1)}
        propKeys={propKeys}
        targets={targets}
        normMode={normMode}
        colorMode={colorMode}
      />,
    ),
  };
}

/** A rect's extent along the value axis in vertical columns: its top and bottom edges. */
function verticalEdges(el: Element): { top: number; bottom: number } {
  const y = Number(el.getAttribute("y"));
  return { top: y, bottom: y + Number(el.getAttribute("height")) };
}

// ---------------------------------------------------------------------------
// PropertiesBarChart
// ---------------------------------------------------------------------------

describe("PropertiesBarChart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSize = DEFAULT_SIZE;
  });

  afterEach(() => {
    cleanup();
  });

  // ---- Rendering -------------------------------------------------------------------------------

  describe("Rendering", () => {
    it("draws one group per property, in order, named by its short string", () => {
      const propKeys: PropKey[] = [PropKey.AbsPAC, PropKey.FPD, PropKey.MSNF];
      renderFromContext([RecipeID.Main], propKeys);
      expect(propGroups().map((g) => g.getAttribute("data-key"))).toEqual(propKeys);
      expect(shownLabels()).toEqual(propKeys.map(prop_key_as_short_str));
    });

    it("draws nothing until its container is measured", () => {
      mockSize = null;
      renderFromContext([RecipeID.Main]);
      expect(screen.getByTestId("properties-chart").querySelector("svg")).toBeNull();
      // The legend still reserves its strip, so the panel does not shift once the plot appears.
      expect(screen.getByTestId("properties-chart-legend")).toBeInTheDocument();
    });

    it("gives every property a neutral track the full length of its scale", () => {
      renderFromContext([RecipeID.Main], [PropKey.MSNF, PropKey.AbsPAC]);
      for (const key of [PropKey.MSNF, PropKey.AbsPAC]) {
        expect(parts(key, "track")).toHaveLength(1);
      }
    });

    it("sizes each track to hold the main bar and one line per reference", () => {
      expect(trackThickness(0)).toBe(14);
      expect(trackThickness(1)).toBe(19);
      expect(trackThickness(2)).toBe(24);
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB], [PropKey.MSNF]);
      expect(Number(part(PropKey.MSNF, "track")!.getAttribute("width"))).toBe(trackThickness(2));
    });

    it("draws its colors from theme tokens, so a theme switch needs no repaint", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA], [PropKey.MSNF], { [PropKey.MSNF]: 10 });
      for (const name of ["track", "acceptable", "ideal", "bar"]) {
        expect(part(PropKey.MSNF, name)!.getAttribute("fill")).toContain("var(--");
      }
      expect(part(PropKey.MSNF, "value")!.getAttribute("fill")).toContain("var(--");
    });
  });

  // ---- Main bar --------------------------------------------------------------------------------

  describe("Main bar", () => {
    it("normalizes the main bar onto each property's own 0–100 track", () => {
      const propKeys: PropKey[] = [PropKey.MSNF, PropKey.AbsPAC];
      const { recipeCtx } = renderFromContext([RecipeID.Main], propKeys);
      const { mixProperties, mixTotal } = recipeCtx.recipes[0];

      for (const key of propKeys) {
        const pct = pctOf(part(key, "bar"));
        expect(pct).toBeCloseTo(expectedMainNorm(mixProperties, mixTotal!, key));
        expect(pct).toBeGreaterThanOrEqual(0);
        expect(pct).toBeLessThanOrEqual(100);
      }
    });

    it("colors the bar and its printed value by the main recipe's status", () => {
      const { recipeCtx } = renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      const { mixProperties, mixTotal } = recipeCtx.recipes[0];
      const value = truePropValue(mixProperties, mixTotal!, PropKey.MSNF);
      const status = resolveStatusColor(ColorMode.Auto, {
        range: ICE_CREAM_RANGES.get(PropKey.MSNF),
        value,
        target: undefined,
      });

      const bar = part(PropKey.MSNF, "bar")!;
      expect(bar.getAttribute("data-status")).toBe(status);
      expect(bar.getAttribute("fill")).toBe(getCssColor(status));
      expect(part(PropKey.MSNF, "value")!.getAttribute("fill")).toBe(
        statusInkCss(status) ?? getCssColor(ThemeColor.TextPrimary),
      );
    });

    it("draws a gray bar and no bands for a property without a range", () => {
      const noRangeKey = getMixScopePropKeys().find(
        (k) => !acceptableRange(k) && k !== PropKey.EmulsifiersPerFat,
      )!;
      renderFromContext([RecipeID.Main], [noRangeKey]);
      expect(part(noRangeKey, "acceptable")).toBeNull();
      expect(part(noRangeKey, "ideal")).toBeNull();
      const bar = part(noRangeKey, "bar");
      if (bar) expect(bar.getAttribute("fill")).toBe(getCssColor(Color.GraphGray));
    });

    it("grows from the base of the track, at the bottom of a vertical column", () => {
      renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      const track = verticalEdges(part(PropKey.MSNF, "track")!);
      const bar = verticalEdges(part(PropKey.MSNF, "bar")!);
      expect(bar.bottom).toBeCloseTo(track.bottom);
      expect(bar.top).toBeGreaterThan(track.top);
    });

    it("prints the main value as the composition panels format it", () => {
      const { recipeCtx } = renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      const { mixProperties, mixTotal } = recipeCtx.recipes[0];
      const value = truePropValue(mixProperties, mixTotal!, PropKey.MSNF)!;
      expect(part(PropKey.MSNF, "value")).toHaveTextContent(formatCompositionValue(value).trim());
    });

    it("leaves the values out when the columns are too narrow to print them", () => {
      mockSize = { width: 300, height: 200 };
      renderFromContext([RecipeID.Main]);
      expect(document.querySelectorAll('[data-part="value"]')).toHaveLength(0);
    });
  });

  // ---- Ranges ----------------------------------------------------------------------------------

  describe("Ranges", () => {
    it("shades the acceptable range at its place on the normalized track", () => {
      const { recipeCtx } = renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      const { mixProperties, mixTotal } = recipeCtx.recipes[0];
      const range = acceptableRange(PropKey.MSNF)!;
      const value = truePropValue(mixProperties, mixTotal!, PropKey.MSNF);
      const domain = computeMeterDomain([range.min, range.max, value])!;

      const band = part(PropKey.MSNF, "acceptable");
      expect(pctOf(band, "data-from")).toBeCloseTo(valueToMeterPct(range.min, domain));
      expect(pctOf(band, "data-to")).toBeCloseTo(valueToMeterPct(range.max, domain));
    });

    it("shades the ideal range green over a yellow acceptable one, else the range green", () => {
      // MSNF has an ideal band, 10-12, inside its acceptable range, 5-15; MilkFat has none.
      expect(ICE_CREAM_RANGES.get(PropKey.MSNF)).toEqual({
        acceptable: { min: 5, max: 15 },
        ideal: { min: 10, max: 12 },
      });
      expect(ICE_CREAM_RANGES.get(PropKey.MilkFat)?.ideal).toBeNull();
      renderFromContext(
        [RecipeID.Main],
        [PropKey.MSNF, PropKey.MilkFat],
        undefined,
        NormMode.FillRange,
      );

      const yellow = getCssColor(Color.GraphYellow);
      const green = getCssColor(Color.GraphGreen);
      expect(part(PropKey.MSNF, "acceptable")!.getAttribute("fill")).toContain(yellow);
      const ideal = part(PropKey.MSNF, "ideal");
      expect(ideal!.getAttribute("fill")).toContain(green);
      // FillRange frames 5-15 over 1/7 to 6/7 of the track, so 10-12 lands at 50% to 70% of it.
      expect(pctOf(ideal, "data-from")).toBeCloseTo(100 / 7 + (500 / 7) * 0.5);
      expect(pctOf(ideal, "data-to")).toBeCloseTo(100 / 7 + (500 / 7) * 0.7);

      expect(part(PropKey.MilkFat, "acceptable")!.getAttribute("fill")).toContain(green);
      expect(part(PropKey.MilkFat, "ideal")).toBeNull();
    });

    it("spans the shading across the whole track, behind the bar and every reference", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB], [PropKey.MSNF]);
      const track = part(PropKey.MSNF, "track")!;
      const band = part(PropKey.MSNF, "acceptable")!;
      expect(band.getAttribute("x")).toBe(track.getAttribute("x"));
      expect(band.getAttribute("width")).toBe(track.getAttribute("width"));
    });
  });

  // ---- References ------------------------------------------------------------------------------

  describe("References", () => {
    it("draws each reference as a line from the base, ending in a tick", () => {
      const { active } = renderFromContext(
        [RecipeID.Main, RecipeID.RefA, RecipeID.RefB],
        [PropKey.MSNF],
      );
      const refs = parts(PropKey.MSNF, "ref");
      expect(refs.map((r) => r.getAttribute("data-ref"))).toEqual(["0", "1"]);

      const track = verticalEdges(part(PropKey.MSNF, "track")!);
      const values = active.map((r) => truePropValue(r.mixProperties, r.mixTotal!, PropKey.MSNF));
      const { domain, padFrac } = resolveMeterDomain(NormMode.FullSpread, {
        range: acceptableRange(PropKey.MSNF),
        mainValue: values[0],
        refValues: values.slice(1),
      });

      refs.forEach((ref, j) => {
        expect(pctOf(ref)).toBeCloseTo(valueToMeterPct(values[j + 1]!, domain!, padFrac));
        const line = ref.querySelector("rect")!;
        expect(line.getAttribute("fill")).toBe(refColor(j));
        // Anchored to the base, like the main bar, so its length reads as its value.
        expect(verticalEdges(line).bottom).toBeCloseTo(track.bottom);
        expect(ref.querySelector("line")!.getAttribute("stroke")).toBe(refColor(j));
      });
    });

    it("draws the first reference darker than the second", () => {
      expect(refColor(0)).toBe(getCssColor(ThemeColor.TextSecondary));
      expect(refColor(1)).not.toBe(refColor(0));
      expect(refColor(5)).toBe(refColor(1));
    });

    it("places the main bar first, on the left, and the references beside it", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA], [PropKey.MSNF]);
      const barX = Number(part(PropKey.MSNF, "bar")!.getAttribute("x"));
      const refX = Number(part(PropKey.MSNF, "ref")!.querySelector("rect")!.getAttribute("x"));
      expect(barX).toBeLessThan(refX);
    });

    it("draws no main bar for an empty main recipe, but still draws the references", () => {
      renderFromContext([RecipeID.RefA], [PropKey.MSNF]);
      expect(part(PropKey.MSNF, "bar")).toBeNull();
    });
  });

  // ---- Targets ---------------------------------------------------------------------------------

  describe("Targets", () => {
    const MSNF = PropKey.MSNF;
    const SALT = PropKey.Salt;
    const ABS_PAC = PropKey.AbsPAC;

    it("draws a target tick only on the properties that have a target", () => {
      renderFromContext([RecipeID.Main], [MSNF, SALT, ABS_PAC], { [MSNF]: 10, [SALT]: 0.2 });
      expect(part(MSNF, "target")).not.toBeNull();
      expect(part(SALT, "target")).not.toBeNull();
      expect(part(ABS_PAC, "target")).toBeNull();
      for (const key of [MSNF, SALT]) {
        expect(pctOf(part(key, "target"))).toBeGreaterThanOrEqual(0);
        expect(pctOf(part(key, "target"))).toBeLessThanOrEqual(100);
      }
    });

    it("keeps a zero target and drops a NaN one", () => {
      renderFromContext([RecipeID.Main], [MSNF, SALT], { [MSNF]: 0, [SALT]: NaN });
      expect(part(MSNF, "target")).not.toBeNull();
      expect(part(SALT, "target")).toBeNull();
    });

    it("draws the target in ink over a gap of the panel color, on top of the references", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA], [MSNF], { [MSNF]: 10 });
      const lines = part(MSNF, "target")!.querySelectorAll("line");
      expect(lines[0].getAttribute("stroke")).toBe(getCssColor(ThemeColor.Surface));
      expect(lines[1].getAttribute("stroke")).toBe(getCssColor(ThemeColor.TextPrimary));
      const order = Array.from(group(MSNF).querySelectorAll("[data-part]")).map((el) =>
        el.getAttribute("data-part"),
      );
      expect(order.indexOf("target")).toBeGreaterThan(order.indexOf("ref"));
    });

    it("draws the target at the precision it was entered with", () => {
      renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: 10.6 });
      const coarse = pctOf(part(MSNF, "target"));
      cleanup();
      renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: 10.567 });
      // A hand-entered target is what the balancer aims for, so its tick is not snapped to 10.6.
      expect(pctOf(part(MSNF, "target"))).not.toBe(coarse);
    });

    it("lists the target in the readout", () => {
      renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: 10 });
      const entries = screen.getAllByTestId("properties-chart-readout-entry");
      expect(entries).toHaveLength(2);
      expect(entries[1]).toHaveTextContent("Target");
      expect(entries[1]).toHaveAttribute("data-swatch", "tick");
    });

    it("leaves the target out of the readout when no displayed key has one", () => {
      renderFromContext([RecipeID.Main], [MSNF], { [SALT]: 0.2 });
      expect(screen.getAllByTestId("properties-chart-readout-entry")).toHaveLength(1);
    });
  });

  // ---- Description -----------------------------------------------------------------------------

  describe("Description", () => {
    it("names every value of a property in its title, for hover and screen readers", () => {
      const { recipeCtx } = renderFromContext([RecipeID.Main, RecipeID.RefA], [PropKey.MSNF], {
        [PropKey.MSNF]: 10.567,
      });
      const [main, refA] = recipeCtx.recipes;
      const fmt = (v: number | undefined) => formatCompositionValue(v).trim();
      const mainValue = truePropValue(main.mixProperties, main.mixTotal!, PropKey.MSNF);
      const refValue = truePropValue(refA.mixProperties, refA.mixTotal!, PropKey.MSNF);
      expect(group(PropKey.MSNF).querySelector(":scope > title")).toHaveTextContent(
        `MSNF: Recipe ${fmt(mainValue)}, Ref A ${fmt(refValue)}, Target 10.6`,
      );
    });
  });

  // ---- Normalization modes --------------------------------------------------------------------

  describe("Normalization modes", () => {
    const MSNF = PropKey.MSNF;

    it("FullSpread (default) frames each property over the union of its points", () => {
      const { recipeCtx } = renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: 10 });
      const { mixProperties, mixTotal } = recipeCtx.recipes[0];
      expect(pctOf(part(MSNF, "bar"))).toBeCloseTo(
        expectedMainNorm(mixProperties, mixTotal!, MSNF),
      );
    });

    it("TargetCentered maps the target to the middle of the track (50%)", () => {
      renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: 10 }, NormMode.TargetCentered);
      expect(pctOf(part(MSNF, "target"))).toBeCloseTo(50);
    });

    it("ValueCentered maps the main value to the middle of the track (50%)", () => {
      renderFromContext([RecipeID.Main], [MSNF], undefined, NormMode.ValueCentered);
      expect(pctOf(part(MSNF, "bar"))).toBeCloseTo(50);
    });

    it("lands the bar on the target when the target is the value the chart prints", () => {
      // The number a user would type into the target box after reading it off the chart.
      renderFromContext([RecipeID.Main], [MSNF]);
      const typed = parseFloat(part(MSNF, "value")!.textContent);
      cleanup();

      // TargetCentered pins the target to 50%, so the bar must sit on the tick, not merely near it.
      renderFromContext([RecipeID.Main], [MSNF], { [MSNF]: typed }, NormMode.TargetCentered);
      expect(pctOf(part(MSNF, "bar"))).toBeCloseTo(50, 12);
    });

    it("FillRange frames the acceptable range with symmetric padding on the track", () => {
      renderFromContext([RecipeID.Main], [MSNF], undefined, NormMode.FillRange);
      const band = part(MSNF, "acceptable");
      // domain === range, so the band sits at the padded range edges regardless of the values.
      expect(pctOf(band, "data-from")).toBeCloseTo(100 / 7);
      expect(pctOf(band, "data-to")).toBeCloseTo(600 / 7);
    });
  });

  // ---- Orientation -----------------------------------------------------------------------------

  describe("Orientation", () => {
    it("draws vertical columns in a landscape container", () => {
      renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      expect(screen.getByTestId("properties-chart")).toHaveAttribute(
        "data-orientation",
        "vertical",
      );
      expect(part(PropKey.MSNF, "bar")!.getAttribute("width")).toBe("6");
    });

    it("rotates to horizontal rows, growing right from the base, in a portrait container", () => {
      mockSize = { width: 320, height: 560 };
      renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      expect(screen.getByTestId("properties-chart")).toHaveAttribute(
        "data-orientation",
        "horizontal",
      );
      const track = part(PropKey.MSNF, "track")!;
      const bar = part(PropKey.MSNF, "bar")!;
      expect(bar.getAttribute("height")).toBe("6");
      expect(bar.getAttribute("x")).toBe(track.getAttribute("x"));
      expect(part(PropKey.MSNF, "name")).toHaveAttribute("text-anchor", "end");
    });

    it("fits the rows' name column to the longest name, so the tracks take the rest", () => {
      mockSize = { width: 360, height: 560 };
      const trackX = () => Number(part(PropKey.MSNF, "track")!.getAttribute("x"));
      renderFromContext([RecipeID.Main], [PropKey.MSNF]);
      const short = trackX();
      cleanup();
      renderFromContext([RecipeID.Main], [PropKey.MSNF, PropKey.ServingTemp]);
      const long = trackX();
      expect(short).toBeLessThan(long);
      // The longest name still prints whole, after its hover title.
      expect(part(PropKey.ServingTemp, "name")!.lastChild!.textContent).toBe(
        prop_key_as_short_str(PropKey.ServingTemp),
      );
    });
  });

  // ---- Readout ---------------------------------------------------------------------------------

  describe("Readout", () => {
    const MSNF = PropKey.MSNF;
    const SALT = PropKey.Salt;

    /** Puts the pointer over `propKey`'s column or row. */
    function hover(propKey: PropKey) {
      fireEvent.pointerOver(part(propKey, "hit")!);
    }

    it("names only the main recipe without references or targets", () => {
      renderFromContext([]);
      const entries = screen.getAllByTestId("properties-chart-readout-entry");
      expect(entries).toHaveLength(1);
      expect(entries[0]).toHaveAttribute("data-swatch", "dot");
    });

    it("lists each reference as a line, on the line under the main recipe", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB]);
      expect(readoutLabels()).toEqual(["Recipe", "Ref A", "Ref B"]);
      const swatches = screen
        .getAllByTestId("properties-chart-readout-entry")
        .map((entry) => entry.getAttribute("data-swatch"));
      expect(swatches).toEqual(["dot", "line", "line"]);
    });

    it("keeps every name and shows dashes until a property is picked", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA], [MSNF], { [MSNF]: 10 });
      expect(screen.getByTestId("properties-chart-readout-prop")).toHaveTextContent(
        "Pick a property",
      );
      expect(readoutLabels()).toEqual(["Recipe", "Target", "Ref A"]);
      expect(readoutValues()).toEqual(["–", "–", "–"]);
      expect(document.querySelector('[data-part="focus"]')).toBeNull();
    });

    it("shows every value of the property under the pointer, and highlights it", () => {
      const { active } = renderFromContext([RecipeID.Main, RecipeID.RefA], [MSNF, SALT], {
        [MSNF]: 10.567,
      });
      hover(MSNF);

      const fmt = (v: number | undefined) => formatCompositionValue(v).trim();
      const [main, refA] = active.map((r) => truePropValue(r.mixProperties, r.mixTotal!, MSNF));
      expect(screen.getByTestId("properties-chart-readout-prop")).toHaveTextContent("MSNF");
      expect(readoutValues()).toEqual([fmt(main), "10.6", fmt(refA)]);
      expect(group(MSNF)).toHaveAttribute("data-focused", "true");
      expect(part(MSNF, "focus")).not.toBeNull();
      expect(part(SALT, "focus")).toBeNull();
    });

    it("prints the main value in its status ink, as the chart does", () => {
      renderFromContext([RecipeID.Main], [MSNF]);
      hover(MSNF);
      const value = screen.getAllByTestId("properties-chart-readout-value")[0];
      const ink = part(MSNF, "value")!.getAttribute("fill")!;
      if (ink === getCssColor(ThemeColor.TextPrimary)) {
        expect(value.getAttribute("style")).toBeNull();
      } else {
        expect(value.getAttribute("style")).toContain(ink);
      }
    });

    it("keeps the target's entry for a property without a target, showing a dash", () => {
      renderFromContext([RecipeID.Main], [MSNF, SALT], { [MSNF]: 10 });
      hover(SALT);
      expect(readoutLabels()).toEqual(["Recipe", "Target"]);
      expect(readoutValues()[1]).toBe("–");
    });

    it("keeps the same lines and entries between properties, so nothing shifts", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB], [MSNF, SALT], {
        [MSNF]: 10,
      });
      const readout = screen.getByTestId("properties-chart-legend");
      const shape = () =>
        Array.from(readout.children).map((child) => [child.className, child.children.length]);
      const before = shape();
      hover(MSNF);
      const picked = shape();
      hover(SALT);
      expect(shape()).toEqual(picked);
      // Only the property's slot changes inside; the series keep their entries and classes.
      expect(picked.slice(1)).toEqual(before.slice(1));
      // Two columns of lines of fixed height under the property's line, which spans both, each
      // cut short rather than wrapped, with a fixed slot for each value.
      expect(readout).toHaveClass("grid-cols-2", "auto-rows-5", "overflow-hidden");
      expect(screen.getByTestId("properties-chart-readout-prop")).toHaveClass(
        "col-span-2",
        "truncate",
      );
      for (const value of screen.getAllByTestId("properties-chart-readout-value")) {
        expect(value).toHaveClass("min-w-[5ch]", "shrink-0");
      }
    });

    it("puts the main recipe and the target on one line and the references on the next", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA, RecipeID.RefB], [MSNF], { [MSNF]: 10 });
      const cells = Array.from(screen.getByTestId("properties-chart-legend").children);
      expect(cells).toHaveLength(5);
      expect(cells.slice(1).map((c) => c.querySelector("[title]")!.textContent)).toEqual([
        "Recipe",
        "Target",
        "Ref A",
        "Ref B",
      ]);
    });

    it("keeps the target's place on the main recipe's line when there is no target", () => {
      renderFromContext([RecipeID.Main, RecipeID.RefA], [MSNF]);
      const cells = Array.from(screen.getByTestId("properties-chart-legend").children);
      expect(cells).toHaveLength(4);
      expect(cells[2]).toBeEmptyDOMElement();
      expect(cells[3]).toHaveTextContent("Ref A");
    });

    it("keeps each name readable in a narrow panel, cut short with its full name on hover", () => {
      mockSize = { width: 300, height: 200 };
      renderFromContext([RecipeID.Main, RecipeID.RefA], [MSNF]);
      for (const entry of screen.getAllByTestId("properties-chart-readout-entry")) {
        const name = entry.querySelector("[title]")!;
        expect(name).not.toHaveClass("sr-only");
        expect(name).toHaveClass("truncate", "min-w-0");
        expect(name).toHaveAttribute("title", name.textContent);
      }
    });

    it("clears the readout when the pointer leaves the chart", () => {
      renderFromContext([RecipeID.Main], [MSNF]);
      hover(MSNF);
      fireEvent.pointerLeave(screen.getByRole("group"));
      expect(readoutValues()).toEqual(["–"]);
    });

    it("picks a property on a tap", () => {
      renderFromContext([RecipeID.Main], [MSNF, SALT]);
      fireEvent.pointerDown(part(SALT, "hit")!);
      expect(group(SALT)).toHaveAttribute("data-focused", "true");
    });

    it("steps through the properties with the arrow keys, Home and End", () => {
      const keys = [MSNF, SALT, PropKey.AbsPAC];
      renderFromContext([RecipeID.Main], keys);
      const chart = screen.getByRole("group");
      const focused = () =>
        propGroups()
          .filter((g) => g.hasAttribute("data-focused"))
          .map((g) => g.getAttribute("data-key"));

      fireEvent.keyDown(chart, { key: "ArrowRight" });
      expect(focused()).toEqual([MSNF]);
      fireEvent.keyDown(chart, { key: "ArrowDown" });
      expect(focused()).toEqual([SALT]);
      fireEvent.keyDown(chart, { key: "End" });
      expect(focused()).toEqual([PropKey.AbsPAC]);
      fireEvent.keyDown(chart, { key: "ArrowRight" });
      expect(focused()).toEqual([PropKey.AbsPAC]);
      fireEvent.keyDown(chart, { key: "ArrowLeft" });
      expect(focused()).toEqual([SALT]);
      fireEvent.keyDown(chart, { key: "Home" });
      expect(focused()).toEqual([MSNF]);
      fireEvent.keyDown(chart, { key: "ArrowUp" });
      expect(focused()).toEqual([MSNF]);
    });

    it("is reachable by keyboard and clears its pick when focus leaves", () => {
      renderFromContext([RecipeID.Main], [MSNF]);
      const chart = screen.getByRole("group");
      expect(chart).toHaveAttribute("tabindex", "0");
      fireEvent.keyDown(chart, { key: "Home" });
      fireEvent.blur(chart);
      expect(group(MSNF)).not.toHaveAttribute("data-focused");
    });

    it("announces the readout's changes politely", () => {
      renderFromContext([RecipeID.Main], [MSNF]);
      expect(screen.getByTestId("properties-chart-legend")).toHaveAttribute("aria-live", "polite");
    });
  });
});

// ---------------------------------------------------------------------------
// PropertiesChartView (toolbar + bare)
// ---------------------------------------------------------------------------

describe("PropertiesChartView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSize = DEFAULT_SIZE;
  });

  afterEach(async () => {
    cleanup();
    await vi.waitFor(() => {}, { timeout: 100 });
  });

  /** Convenience: build active recipes from a mock context and render the view with them */
  function renderViewFromContext(recipeIds: RecipeID[]) {
    const recipeCtx = makeMockRecipeContext(recipeIds);
    const active = filterActiveSlots(recipeCtx.recipes);
    return {
      recipeCtx,
      ...render(
        <PropertiesChartView main={active[0]} ranges={ICE_CREAM_RANGES} refs={active.slice(1)} />,
      ),
    };
  }

  describe("Header Rendering", () => {
    it("should name the panel Compare in its header", () => {
      renderViewFromContext([RecipeID.Main]);
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Compare");
    });

    it("should keep the properties, scale and colors in the gear, not the header", () => {
      const { container } = renderViewFromContext([RecipeID.Main]);
      for (const id of ["#key-filter-select", "#normalize-toggle-select", "#color-toggle-select"]) {
        expect(container.querySelector(id)).not.toBeInTheDocument();
      }

      const settings = openPanelSettings(container)!;
      expect(settings).toHaveTextContent("Properties");
      expect(settings).toHaveTextContent("Scale");
      expect(settings).toHaveTextContent("Colors");
      for (const id of ["#key-filter-select", "#normalize-toggle-select", "#color-toggle-select"]) {
        expect(settings.querySelector(id)).toBeInTheDocument();
      }
    });

    it("should mark the gear changed only once a setting moves off its default", async () => {
      const { container } = renderViewFromContext([RecipeID.Main]);
      expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();
      await setNormModeSelect(container, NormMode.FillRange);
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
    });

    it("should render the underlying chart", () => {
      renderViewFromContext([RecipeID.Main]);
      expect(screen.getByTestId("properties-chart").querySelector("svg")).toBeInTheDocument();
    });

    it("should render NormModeSelect defaulting to Full Spread", () => {
      const { container } = renderViewFromContext([RecipeID.Main]);
      expect(getSelectedOptionLabel(container, "#normalize-toggle-select")).toBe(
        NORM_MODE_SHORT_LABELS[NormMode.FullSpread],
      );
    });
  });

  describe("Property Key Filtering", () => {
    it("should default to KeyFilter.Auto", () => {
      const { container } = renderViewFromContext([RecipeID.Main]);
      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.Auto);
    });

    it("should have some property keys selected by default", () => {
      renderViewFromContext([RecipeID.Main]);
      const labels = shownLabels();
      expect(labels.length).toBeGreaterThan(0);
      expect(labels).toContain(getCompLabel(CompKey.TotalFats));
    });

    it("should show all labels if explicitly selected", async () => {
      const { container } = renderViewFromContext([]);
      expect(shownLabels().length).toBeGreaterThan(0);

      await configCustomKeysAll(container);

      await waitFor(() => {
        expect(shownLabels().length).toBe(getMixScopePropKeys().length);
      });
    });

    it("Auto filter hides default keys that are inactive in the recipe", () => {
      renderViewFromContext([RecipeID.Main]);
      const labels = shownLabels();
      expect(labels).toContain(prop_key_as_short_str(PropKey.TotalFats));

      // NutSNF is a default key but inactive (no nuts in the main recipe), so it is filtered out.
      expect(labels).not.toContain(prop_key_as_short_str(PropKey.NutSNF));
    });

    it("draws default keys in their order on Auto, in the property order on Custom", async () => {
      const { container } = renderViewFromContext([RecipeID.Main]);
      const shown = shownKeys();
      expect(shown.slice(0, 4)).toEqual([
        PropKey.TotalFats,
        PropKey.MilkFat,
        PropKey.MSNF,
        PropKey.TotalSolids,
      ]);
      expect(shown).toEqual([...COMPARE_DEFAULT_PROPERTIES].filter((key) => shown.includes(key)));

      await setKeyFilterSelect(container, KeyFilter.Custom);
      expect(shownKeys()).toEqual(
        getMixScopePropKeys().filter((key) => COMPARE_DEFAULT_PROPERTIES.has(key)),
      );
    });

    it("Auto filter shows unconditional keys but no inactive keys for an empty recipe", () => {
      renderViewFromContext([]);
      const labels = shownLabels();
      for (const key of UNCONDITIONAL_AUTO_PROPERTIES) {
        expect(labels).toContain(prop_key_as_short_str(key));
      }
      // TotalFats is a default key, but inactive in an empty recipe and not unconditional.
      expect(labels).not.toContain(prop_key_as_short_str(PropKey.TotalFats));
    });
  });

  describe("Data Values", () => {
    it("should handle zero and NaN property values", async () => {
      const { container, recipeCtx } = renderViewFromContext([]);

      await configCustomKeysAll(container);

      const EmulsPerFatPropKey = PropKey.EmulsifiersPerFat;
      const AbsPACPropKey = PropKey.AbsPAC;
      const EmulsPerFatLabel = prop_key_as_short_str(EmulsPerFatPropKey);
      const AbsPACLabel = prop_key_as_short_str(AbsPACPropKey);

      await waitFor(() => expect(shownLabels().length).toBe(getMixScopePropKeys().length));
      expect(shownLabels()).toContain(EmulsPerFatLabel);
      expect(shownLabels()).toContain(AbsPACLabel);

      const mixProps = recipeCtx.recipes[0].mixProperties;
      expect(mixProps.get_ratio(RatioKey.EmulsifiersPerFat)).toBeNaN();
      expect(mixProps.get_ratio(RatioKey.AbsPAC)).toBe(0);
      expect(getMixProperty(mixProps, EmulsPerFatPropKey)).toBeNaN();
      expect(getMixProperty(mixProps, AbsPACPropKey)).toBe(0);

      // Neither draws a bar on an empty recipe: a NaN value is not drawable, and a zero value is
      // treated as absent (`undefined`), matching BalancingRow's meter.
      expect(part(EmulsPerFatPropKey, "bar")).toBeNull();
      expect(part(AbsPACPropKey, "bar")).toBeNull();
    });

    it("draws no bars for an empty recipe, leaving only the acceptable-range bands", () => {
      const { container } = renderFromContext([]);
      // Every property is absent or zero on an empty recipe, so no bar is drawn.
      expect(container.querySelectorAll('[data-part="bar"]')).toHaveLength(0);
      // Keys that carry an acceptable range still render their band.
      expect(container.querySelectorAll('[data-part="acceptable"]').length).toBeGreaterThan(0);
    });

    it("should normalize values and use plain (unscaled) labels", async () => {
      const { container, recipeCtx } = renderViewFromContext([RecipeID.Main]);

      await configCustomKeysAll(container);

      await waitFor(() => expect(shownLabels().length).toBe(getMixScopePropKeys().length));

      const { mixProperties, mixTotal } = recipeCtx.recipes[0];
      for (const key of [
        PropKey.EmulsifiersPerFat,
        PropKey.StabilizersPerWater,
        PropKey.AbsPAC,
        PropKey.ServingTemp,
      ]) {
        expect(shownLabels()).toContain(prop_key_as_short_str(key));
        const expected = expectedMainNorm(mixProperties, mixTotal!, key);
        // An absent/zero property yields no bar; a real value normalizes onto its track.
        if (Number.isNaN(expected)) {
          expect(part(key, "bar")).toBeNull();
        } else {
          expect(pctOf(part(key, "bar"))).toBeCloseTo(expected);
        }
      }
    });
  });

  // ---- Select persistence -----------------------------------------------------------------

  describe("Select persistence", () => {
    const FILTER_KEY = `${STORAGE_KEYS.propertiesChartPanelView}:filter`;
    const NORM_KEY = `${STORAGE_KEYS.propertiesChartPanelView}:norm`;
    const COLOR_KEY = `${STORAGE_KEYS.propertiesChartPanelView}:color`;

    beforeEach(() => {
      localStorage.clear();
    });

    it("writes the KeyFilter leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const active = filterActiveSlots(recipeCtx.recipes);
      const { container } = render(
        <PropertiesChartView
          main={active[0]}
          ranges={ICE_CREAM_RANGES}
          persistKey={STORAGE_KEYS.propertiesChartPanelView}
        />,
      );
      await act(async () => {});

      await setKeyFilterSelect(container, KeyFilter.Custom);
      await act(async () => {});

      expect(localStorage.getItem(FILTER_KEY)).toBe(JSON.stringify(KeyFilter.Custom));
    });

    it("restores the KeyFilter value on remount", async () => {
      localStorage.setItem(FILTER_KEY, JSON.stringify(KeyFilter.Custom));
      const recipeCtx = makeMockRecipeContext([]);
      const active = filterActiveSlots(recipeCtx.recipes);
      const { container } = render(
        <PropertiesChartView
          main={active[0]}
          ranges={ICE_CREAM_RANGES}
          persistKey={STORAGE_KEYS.propertiesChartPanelView}
        />,
      );
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#key-filter-select")).toBe(KeyFilter.Custom);
    });

    it("writes the NormMode leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const active = filterActiveSlots(recipeCtx.recipes);
      const { container } = render(
        <PropertiesChartView
          main={active[0]}
          ranges={ICE_CREAM_RANGES}
          persistKey={STORAGE_KEYS.propertiesChartPanelView}
        />,
      );
      await act(async () => {});

      await setNormModeSelect(container, NormMode.FillRange);
      await act(async () => {});

      expect(localStorage.getItem(NORM_KEY)).toBe(JSON.stringify(NormMode.FillRange));
    });

    it("restores the NormMode value on remount", async () => {
      localStorage.setItem(NORM_KEY, JSON.stringify(NormMode.TargetCentered));
      const recipeCtx = makeMockRecipeContext([]);
      const active = filterActiveSlots(recipeCtx.recipes);
      const { container } = render(
        <PropertiesChartView
          main={active[0]}
          ranges={ICE_CREAM_RANGES}
          persistKey={STORAGE_KEYS.propertiesChartPanelView}
        />,
      );
      await act(async () => {});

      expect(getSelectedOptionLabel(container, "#normalize-toggle-select")).toBe(
        NORM_MODE_SHORT_LABELS[NormMode.TargetCentered],
      );
    });

    it("writes the ColorMode leaf key when the select changes", async () => {
      const recipeCtx = makeMockRecipeContext([]);
      const active = filterActiveSlots(recipeCtx.recipes);
      const { container } = render(
        <PropertiesChartView
          main={active[0]}
          ranges={ICE_CREAM_RANGES}
          persistKey={STORAGE_KEYS.propertiesChartPanelView}
        />,
      );
      await act(async () => {});

      await setColorModeSelect(container, ColorMode.Range);
      await act(async () => {});

      expect(localStorage.getItem(COLOR_KEY)).toBe(JSON.stringify(ColorMode.Range));
    });
  });
});

describe("plotHeight", () => {
  it("should fill the container in vertical columns, however many properties there are", () => {
    expect(plotHeight({ height: 300, count: 200, refCount: 2, horizontal: false })).toBe(300);
  });

  it("should fit horizontal rows to the container while they can shrink", () => {
    expect(plotHeight({ height: 300, count: 5, refCount: 2, horizontal: true })).toBe(300);
  });

  it("should grow past the container once rows reach their minimum pitch", () => {
    const pitch = trackThickness(2) + 6;
    expect(plotHeight({ height: 300, count: 100, refCount: 2, horizontal: true })).toBe(
      pitch * 100,
    );
  });
});
