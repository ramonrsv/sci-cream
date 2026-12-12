import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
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
import { DEFAULT_PROFILE_SETTING } from "@/lib/sci-cream/profile";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { formatCompositionValue } from "@/lib/comp-value-format";
import { rangeStatus } from "@/lib/sci-cream/overview";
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

    it("should show a hint and no rows or counts for an empty recipe", () => {
      const { container } = render(<PropertiesOverviewPanel {...EMPTY_PROPS} issues={[]} />);
      expect(container.querySelector('[data-testid="overview-empty"]')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="overview-rows"]')).not.toBeInTheDocument();
      expect(container.querySelector('[data-testid="overview-counts"]')).not.toBeInTheDocument();
    });

    it("should show a row for each graded property, in the profile's order", () => {
      const { container } = renderMain();
      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual(
        [...ICE_CREAM_RANGES.keys()].map((key) => `overview-row-${key}`),
      );
      expect(rows[0]).toHaveTextContent(prop_key_as_med_str([...ICE_CREAM_RANGES.keys()][0]));
    });

    it("should show each property's value and grade it against its range", () => {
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

    it("should set each value beside its meter, under the property's name", () => {
      const { container } = renderMain();
      const row = container.querySelector(`[data-testid="overview-row-${PropKey.MSNF}"]`)!;
      const value = row.querySelector(`[data-testid="overview-value-${PropKey.MSNF}"]`)!;
      const meter = row.querySelector(`[data-testid="overview-${PropKey.MSNF}-meter"]`)!;
      // A two-column grid: the name and status span the first line, then the value sits in the
      // first column with the meter in the second.
      expect(row).toHaveClass("grid", "grid-cols-[5.5rem_minmax(0,1fr)]");
      expect(row.firstElementChild).toHaveClass("col-span-2");
      expect(value.parentElement).toBe(row);
      expect(value.nextElementSibling).toContainElement(meter as HTMLElement);
    });

    it("should name the panel in its header, after the drag handle", () => {
      const { container } = renderMain();
      const header = screen.getByTestId("panel-header");
      expect(screen.getByTestId("panel-title")).toHaveTextContent("Overview");
      expect(header.querySelector(".toolbar > .drag-handle")).toBeInTheDocument();
      expect(header.querySelector('[data-testid="overview-counts"]')).toBeInTheDocument();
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

    it("should offer auto and custom properties behind the gear, on auto by default", () => {
      renderMain();
      expect(screen.queryByRole("combobox", { name: "Properties shown" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByTestId("panel-settings-button"));
      const select = screen.getByRole("combobox", { name: "Properties shown" });
      expect(Array.from(select.querySelectorAll("option"), (o) => o.textContent)).toEqual([
        "Auto",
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
      localStorage.setItem(`${root}:filter`, JSON.stringify("Custom"));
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

    it("should count the rows at each status in the toolbar", () => {
      const { container } = renderMain();
      const rows = Array.from(container.querySelectorAll('[data-testid^="overview-row-"]'));
      const greens = rows.filter((row) => row.getAttribute("data-status") === Color.GraphGreen);
      const counts = container.querySelector('.toolbar [data-testid="overview-counts"]')!;
      const green = counts.querySelector<HTMLElement>(`[data-status="${Color.GraphGreen}"]`)!;
      // Only the count shows, on a fill of its color; the legend at the foot names the status.
      expect(green).toHaveTextContent(new RegExp(`^${String(greens.length)}$`));
      expect(green).toHaveAttribute("aria-label", `${String(greens.length)} good`);
      expect(green).toHaveClass("rounded-full");
      expect(green.style.backgroundColor).toMatch(/color-mix/);
    });

    it("should name the four statuses in a legend at the foot of the panel", () => {
      const { container } = renderMain();
      const legend = screen.getByTestId("overview-legend");
      expect(legend.textContent).toBe("GoodAcceptableJust out of rangeOut of range");
      expect(container.querySelector("#properties-overview-view")!.lastElementChild).toBe(legend);
      expect(screen.getByTestId("overview-rows").contains(legend)).toBe(false);
    });

    it("should set each status word on a soft fill of its status color", () => {
      renderMain();
      const word = screen.getByTestId(`overview-status-${PropKey.MSNF}`);
      expect(word).toHaveClass("rounded-full");
      expect(word.style.backgroundColor).toMatch(/color-mix/);
    });

    it("should draw the meters thick", () => {
      renderMain();
      expect(screen.getByTestId(`overview-${PropKey.MSNF}-meter`)).toHaveClass("range-meter-thick");
    });
  });
});
