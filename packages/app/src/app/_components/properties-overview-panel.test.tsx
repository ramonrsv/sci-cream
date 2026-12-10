import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";

import { IceCreamBase, PropKey, Severity, Style, type IssueView } from "@workspace/sci-cream";

import { PropertiesOverviewPanel } from "@/app/_components/properties-overview-panel";
import type { ProfileProps } from "@/app/_elements/profile-editor";
import { DEFAULT_PROFILE_SETTING } from "@/lib/sci-cream/profile";

const PROFILE: ProfileProps = {
  settingState: [DEFAULT_PROFILE_SETTING, () => {}],
  detected: { style: Style.IceCream, base: IceCreamBase.Normal, flavors: [] },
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
  });

  // ---- Panel Chrome -----------------------------------------------------------------------

  describe("Panel Chrome", () => {
    it("should render with the correct id", () => {
      const { container } = render(<PropertiesOverviewPanel profile={PROFILE} issues={[]} />);
      expect(container.querySelector("#properties-overview-panel")).toBeInTheDocument();
    });

    it("should render with the grid-component class", () => {
      const { container } = render(<PropertiesOverviewPanel profile={PROFILE} issues={[]} />);
      expect(container.querySelector(".grid-component")).toBeInTheDocument();
    });

    it("should render a drag handle", () => {
      const { container } = render(<PropertiesOverviewPanel profile={PROFILE} issues={[]} />);
      expect(container.querySelector(".drag-handle")).toBeInTheDocument();
    });
  });

  // ---- Profile ---------------------------------------------------------------------------

  describe("Profile", () => {
    it("should show the profile's editor", () => {
      const { container } = render(<PropertiesOverviewPanel profile={PROFILE} issues={[]} />);
      expect(container.querySelector('[data-testid="profile-editor"]')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="profile-base-detected"]')).toHaveTextContent(
        "Detected: Normal",
      );
    });

    it("should show no issues chip without issues", () => {
      const { container } = render(<PropertiesOverviewPanel profile={PROFILE} issues={[]} />);
      expect(container.querySelector('[data-testid="issues-chip"]')).not.toBeInTheDocument();
    });

    it("should list the profile's issues, errors first, from a chip in the toolbar", () => {
      const { container } = render(
        <PropertiesOverviewPanel profile={PROFILE} issues={[WARNING, ERROR]} />,
      );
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
});
