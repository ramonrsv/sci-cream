import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  CurveKey,
  IceCreamBase,
  PropKey,
  Severity,
  Style,
  getMixProperty,
  getMixScopePropKeys,
  prop_key_as_med_str,
  type IssueView,
} from "@workspace/sci-cream";

import { PropertiesOverviewPanel } from "@/app/_components/properties-overview-panel";
import type { ProfileProps } from "@/app/_elements/profile-editor";
import { KeyFilter } from "@/app/_elements/selects/key-filter-select";
import { DEFAULT_PROFILE_SETTING } from "@/lib/sci-cream/profile";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { formatCompositionValue, roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { getHardnessZone, getOverviewAutoKeys, rangeStatus } from "@/lib/sci-cream/overview";
import { Color } from "@/lib/styles/colors";

import { RecipeID } from "@/__tests__/assets";
import { selectOptionByLabel } from "@/__tests__/unit/select";
import { ICE_CREAM_RANGES, makeMockRecipeContext } from "@/__tests__/unit/util";

const PROFILE: ProfileProps = {
  settingState: [DEFAULT_PROFILE_SETTING, () => {}],
  detected: { style: Style.IceCream, base: IceCreamBase.Normal, flavors: [] },
};

/** The panel's props but its issues, with an empty main recipe, as the calculator opens */
const EMPTY_PROPS = {
  profile: PROFILE,
  main: makeMockRecipeContext([]).recipes[0],
  ranges: ICE_CREAM_RANGES,
};

const WARNING: IssueView = {
  severity: Severity.Warning,
  keys: [PropKey.POD],
  message: "The ideal POD band is out of reach",
};

const ERROR: IssueView = {
  severity: Severity.Error,
  keys: [PropKey.MSNF],
  message: "The MSNF range is empty",
};

describe("PropertiesOverviewPanel", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  // ---- Panel Chrome -----------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector("#properties-overview-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });
  });

  // ---- Profile ---------------------------------------------------------------------------

  describe("Profile", () => {
    it("should show the profile's editor", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector('[data-testid="profile-editor"]')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="profile-base-detected"]')).toHaveTextContent(
        "Detected: Normal",
      );
    });

    it("should show no issues chip without issues", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector('[data-testid="issues-chip"]')).not.toBeInTheDocument();
    });

    it("should list the profile's issues, errors first, from a chip by the panel's name", () => {
      const { container } = render(
        <PropertiesOverviewPanel {...EMPTY_PROPS} issues={[WARNING, ERROR]} />,
      );
      // Straight in the header line with the status, not in the actions at its right end
      expect(container.querySelector('.toolbar > [data-testid="issues-chip"]')).toBeInTheDocument();
      const toggle = container.querySelector('.toolbar [data-testid="issues-chip-toggle"]')!;
      expect(toggle).toHaveAccessibleName("Profile issues: 1 error, 1 warning");

      fireEvent.click(toggle);
      const lines = screen.getAllByTestId("issue");
      expect(lines.map((line) => line.textContent)).toEqual([ERROR.message, WARNING.message]);
      expect(lines.map((line) => line.dataset.severity)).toEqual([
        Severity.Error,
        Severity.Warning,
      ]);
    });
  });

  // ---- Property Rows ---------------------------------------------------------------------

  describe("Property Rows", () => {
    const main = makeMockRecipeContext([RecipeID.Main]).recipes[0];
    const renderMain = () =>
      render(<PropertiesOverviewPanel {...EMPTY_PROPS} main={main} issues={[]} />);
    const presetFilter = (filter: KeyFilter) =>
      localStorage.setItem(
        `${STORAGE_KEYS.propertiesOverviewPanelView}:filter`,
        JSON.stringify(filter),
      );

    it("should show a hint and no rows or counts for an empty recipe", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector('[data-testid="overview-empty"]')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="overview-rows"]')).not.toBeInTheDocument();
      expect(container.querySelector('[data-testid="overview-counts"]')).not.toBeInTheDocument();
    });

    it("should show a row for each of the auto properties, in the profile's order", () => {
      const { container } = renderMain();
      const auto = getOverviewAutoKeys(main, ICE_CREAM_RANGES);
      expect(auto.size).toBeLessThan(ICE_CREAM_RANGES.size);
      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual(
        [...ICE_CREAM_RANGES.keys()]
          .filter((key) => auto.has(key))
          .map((key) => `overview-row-${key}`),
      );
    });

    it("should show a row for each graded property on Ranged, in the profile's order", () => {
      presetFilter(KeyFilter.Ranged);
      const { container } = renderMain();
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual(
        [...ICE_CREAM_RANGES.keys()].map((key) => `overview-row-${key}`),
      );
      expect(rows[0]).toHaveTextContent(prop_key_as_med_str([...ICE_CREAM_RANGES.keys()][0]));
    });

    it("should show each property's value and grade it against its range", () => {
      presetFilter(KeyFilter.Ranged);
      const { container } = renderMain();
      for (const [key, range] of ICE_CREAM_RANGES) {
        const raw = getMixProperty(main.mixProperties, key);
        const row = container.querySelector(`[data-testid="overview-row-${key}"]`)!;
        const value = container.querySelector(`[data-testid="overview-value-${key}"]`)!;
        expect(value.textContent).toContain(formatCompositionValue(raw).trim());
        expect(row.getAttribute("data-status")).toBe(
          rangeStatus(Number(formatCompositionValue(raw).trim()), range).color,
        );
      }
    });

    it("should draw a meter of the range with its bounds below it on each graded row", () => {
      const { container } = renderMain();
      const meter = container.querySelector(`[data-testid="overview-${PropKey.MSNF}-meter"]`)!;
      expect(meter).toBeInTheDocument();
      const { min, max } = ICE_CREAM_RANGES.get(PropKey.MSNF)!.acceptable;
      const low = screen.getByTestId(`overview-${PropKey.MSNF}-label-acceptable-min`);
      const high = screen.getByTestId(`overview-${PropKey.MSNF}-label-acceptable-max`);
      expect([low.textContent, high.textContent]).toEqual([
        formatCompositionValue(min).trim(),
        formatCompositionValue(max).trim(),
      ]);
      // Below the meter, not beside it.
      expect(meter.nextElementSibling).toContainElement(low);
    });

    it("should lay the properties out as tiles, each value beside its meter", () => {
      const { container } = renderMain();
      const rows = screen.getByTestId("overview-rows");
      expect(rows).toHaveClass("grid", "grid-cols-[repeat(auto-fill,minmax(145px,1fr))]");
      // The scrollbar's gutter is kept, so the columns don't change with whether the tiles scroll
      expect(rows).toHaveClass("scrollbar-gutter-stable");
      const tile = container.querySelector(`[data-testid="overview-row-${PropKey.MSNF}"]`)!;
      expect(tile.parentElement).toBe(rows);
      const value = tile.querySelector(`[data-testid="overview-value-${PropKey.MSNF}"]`)!;
      const meter = tile.querySelector(`[data-testid="overview-${PropKey.MSNF}-meter"]`)!;
      // The name and status on the first line, then the value in its column with the meter
      expect(tile.firstElementChild).toContainElement(
        screen.getByTestId(`overview-status-${PropKey.MSNF}`),
      );
      expect(value.parentElement).toBe(tile.lastElementChild);
      expect(value.nextElementSibling).toContainElement(meter as HTMLElement);
    });

    it("should tint a tile and its value off the ideal, and leave a green one plain", () => {
      const { container } = renderMain();
      const tiles = Array.from(
        container.querySelectorAll<HTMLElement>('[data-testid^="overview-row-"]'),
      );
      const off = tiles.filter((t) => t.dataset.status !== Color.GraphGreen);
      const green = tiles.filter((t) => t.dataset.status === Color.GraphGreen);
      expect(off.length).toBeGreaterThan(0);
      expect(green.length).toBeGreaterThan(0);
      for (const tile of off) {
        expect(tile.style.backgroundColor).toMatch(/color-mix\(.*var\(--color-page\)\)/);
        const value = tile.querySelector<HTMLElement>('[data-testid^="overview-value-"]')!;
        expect(value.style.color).not.toBe("");
      }
      for (const tile of green) {
        expect(tile.style.backgroundColor).toBe("");
        const value = tile.querySelector<HTMLElement>('[data-testid^="overview-value-"]')!;
        expect(value.style.color).toBe("");
      }
    });

    it("should name the panel in its header, after the drag handle", () => {
      const { container } = renderMain();
      const header = screen.getByTestId("panel-header");
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Overview");
      expect(header.querySelector(".toolbar > .drag-handle")).toBeInTheDocument();
      expect(container.querySelector(".toolbar")).toBe(header.firstElementChild);
    });

    it("should scroll the rows on their own, below the header and its settings", () => {
      renderMain();
      const rows = screen.getByTestId("overview-rows");
      const header = screen.getByTestId("panel-header");
      expect(rows).toHaveClass("overflow-y-auto");
      expect(header).toHaveClass("shrink-0");
      expect(header.contains(screen.getByTestId("profile-editor"))).toBe(true);
      expect(header.contains(rows)).toBe(false);
    });

    it("should fold the profile to its summary, and remember it", () => {
      renderMain();
      const toggle = screen.getByTestId("panel-fold-toggle");
      fireEvent.click(toggle);
      expect(screen.queryByTestId("profile-editor")).not.toBeInTheDocument();
      expect(toggle).toHaveTextContent(/^ProfileIce Cream · Normal$/);
      const stored = localStorage.getItem(
        `${STORAGE_KEYS.propertiesOverviewPanelView}:profile-open`,
      );
      expect(stored).toBe("false");
    });

    it("should offer auto, ranged and custom properties behind the gear, auto by default", () => {
      renderMain();
      expect(screen.queryByRole("combobox", { name: "Properties shown" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByTestId("panel-settings-button"));
      const select = screen.getByRole("combobox", { name: "Properties shown" });
      expect(Array.from(select.querySelectorAll("option"), (o) => o.textContent)).toEqual([
        "Auto",
        "Ranged",
        "Custom",
      ]);
      expect(select).toHaveDisplayValue("Auto");
      expect(screen.queryByTestId("panel-settings-changed")).not.toBeInTheDocument();
    });

    it("should keep the settings open while picking custom properties", async () => {
      const user = userEvent.setup();
      renderMain();
      await user.click(screen.getByTestId("panel-settings-button"));
      await selectOptionByLabel("Properties shown", "Custom");
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
      await user.click(screen.getByTitle("Customize properties"));
      await user.click(document.getElementById("all-properties-checkbox")!);
      expect(screen.getByTestId("panel-settings-panel")).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Properties shown" })).toHaveDisplayValue(
        "Custom",
      );
    });

    it("should show picked properties, one without a range ungraded and uncounted", () => {
      const unranged = getMixScopePropKeys().find((key) => !ICE_CREAM_RANGES.has(key))!;
      const root = STORAGE_KEYS.propertiesOverviewPanelView;
      presetFilter(KeyFilter.Custom);
      localStorage.setItem(`${root}:selected`, JSON.stringify([PropKey.MSNF, unranged]));
      const { container } = renderMain();

      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual(
        getMixScopePropKeys()
          .filter((key) => key === PropKey.MSNF || key === unranged)
          .map((key) => `overview-row-${key}`),
      );
      const row = container.querySelector(`[data-testid="overview-row-${unranged}"]`)!;
      expect(row.getAttribute("data-status")).toBe(Color.GraphGray);
      expect(row.querySelector(`[data-testid="overview-status-${unranged}"]`)).toHaveTextContent(
        "No range",
      );
      expect(row.querySelector('[data-testid$="-meter"]')).not.toBeInTheDocument();
      const counted = (screen.getByTestId("overview-counts").textContent ?? "").match(/\d+/g)!;
      expect(counted.map(Number).reduce((a, b) => a + b)).toBe(1);
      expect(screen.getByTestId("panel-settings-changed")).toBeInTheDocument();
    });

    it("should count the rows at each status in a row of their own, under the header", () => {
      const { container } = renderMain();
      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      const greens = rows.filter((row) => row.getAttribute("data-status") === Color.GraphGreen);
      const counts = screen.getByTestId("overview-counts");
      expect(screen.getByTestId("panel-header").contains(counts)).toBe(false);
      // Under the header and the hardness zones
      const hardness = screen.getByTestId("overview-hardness");
      expect(screen.getByTestId("panel-header").nextElementSibling).toBe(hardness);
      expect(hardness.nextElementSibling).toBe(counts);
      expect(counts).toHaveAttribute("role", "status");
      const green = counts.querySelector<HTMLElement>(`[data-status="${Color.GraphGreen}"]`)!;
      // The count and its short word, on a fill of its color; the full meaning in its tooltip.
      expect(green).toHaveTextContent(new RegExp(`^${String(greens.length)}good$`));
      const meaning = `${String(greens.length)} in the ideal band, or in range where there is none`;
      expect(green).toHaveAttribute("aria-label", meaning);
      expect(green).toHaveAttribute("title", meaning);
      expect(green).toHaveClass("rounded-full", "whitespace-nowrap");
      expect(green.style.backgroundColor).toMatch(/color-mix/);
    });

    it("should explain the meters in a legend at the foot of the panel", () => {
      expect([...ICE_CREAM_RANGES.values()].some((range) => range.ideal)).toBe(true);
      const { container } = renderMain();
      const legend = screen.getByTestId("overview-legend");
      expect(legend.textContent).toBe("AcceptableIdealRecipe, in its status color");
      expect(container.querySelector("#properties-overview-view")!.lastElementChild).toBe(legend);
      expect(screen.getByTestId("overview-rows").contains(legend)).toBe(false);
    });

    it("should leave the ideal band out of the legend when no range shown has one", () => {
      const ranges = new Map(
        [...ICE_CREAM_RANGES].map(([key, range]) => [key, { ...range, ideal: null }]),
      );
      render(<PropertiesOverviewPanel {...EMPTY_PROPS} ranges={ranges} main={main} issues={[]} />);
      expect(screen.getByTestId("overview-legend").textContent).toBe(
        "AcceptableRecipe, in its status color",
      );
      expect(screen.queryByTestId("overview-legend-ideal")).not.toBeInTheDocument();
    });

    it("should give each status a short word, in full in the tile's tooltip", () => {
      presetFilter(KeyFilter.Ranged);
      const { container } = renderMain();
      for (const [key, range] of ICE_CREAM_RANGES) {
        const raw = getMixProperty(main.mixProperties, key);
        const status = rangeStatus(Number(formatCompositionValue(raw).trim()), range);
        const tile = container.querySelector(`[data-testid="overview-row-${key}"]`)!;
        expect(screen.getByTestId(`overview-status-${key}`)).toHaveTextContent(status.short);
        expect(tile).toHaveAttribute("title", `${prop_key_as_med_str(key)}: ${status.word}`);
      }
    });

    it("should show the hardness at the middle of the Serving Temp range, above the counts", () => {
      expect(ICE_CREAM_RANGES.get(PropKey.ServingTemp)?.acceptable).toEqual({ min: -18, max: -10 });
      renderMain();
      const hardness = screen.getByTestId("overview-hardness");
      expect(hardness.nextElementSibling).toBe(screen.getByTestId("overview-counts"));
      expect(screen.getByTestId("overview-hardness-label")).toHaveTextContent("Hardness at -14°C");
      const at14 = main.mixProperties.get_fpd_curve_x_axis_at_temp(CurveKey.Hardness, -14);
      expect(screen.getByTestId("overview-hardness-figure")).toHaveTextContent(
        `${formatCompositionValue(at14).trim()}%`,
      );
      expect(screen.getByTestId("overview-hardness-zone")).toHaveTextContent(
        getHardnessZone(roundToCompositionValueFormat(at14)!).label,
      );
    });

    it("should read the hardness at the middle of a warmer Serving Temp range", () => {
      const serving = { acceptable: { min: -14, max: -8 }, ideal: null };
      const ranges = new Map(ICE_CREAM_RANGES).set(PropKey.ServingTemp, serving);
      render(<PropertiesOverviewPanel {...EMPTY_PROPS} ranges={ranges} main={main} issues={[]} />);
      expect(screen.getByTestId("overview-hardness-label")).toHaveTextContent("Hardness at -11°C");
      const at11 = main.mixProperties.get_fpd_curve_x_axis_at_temp(CurveKey.Hardness, -11);
      const at14 = main.mixProperties.get_fpd_curve_x_axis_at_temp(CurveKey.Hardness, -14);
      expect(at11).toBeLessThan(at14);
      expect(screen.getByTestId("overview-hardness-figure")).toHaveTextContent(
        `${formatCompositionValue(at11).trim()}%`,
      );
    });

    it("should leave the hardness out without a Serving Temp range, or a recipe", () => {
      const ranges = new Map(ICE_CREAM_RANGES);
      ranges.delete(PropKey.ServingTemp);
      render(<PropertiesOverviewPanel {...EMPTY_PROPS} ranges={ranges} main={main} issues={[]} />);
      expect(screen.queryByTestId("overview-hardness")).not.toBeInTheDocument();
      cleanup();
      render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(screen.queryByTestId("overview-hardness")).not.toBeInTheDocument();
    });

    it("should draw the meters flat", () => {
      renderMain();
      expect(screen.getByTestId(`overview-${PropKey.MSNF}-meter`)).toHaveClass("range-meter-flat");
    });
  });
});
