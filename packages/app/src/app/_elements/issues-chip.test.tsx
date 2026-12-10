import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

import { IssuesChip } from "@/app/_elements/issues-chip";

import { IssueView, Severity, PropKey } from "@workspace/sci-cream";

const MILK_FAT = PropKey.MilkFat;

const errorIssue: IssueView = {
  severity: Severity.Error,
  keys: [MILK_FAT],
  message: "Milk Fat target -2 is negative",
};

const warningIssue: IssueView = {
  severity: Severity.Warning,
  keys: [MILK_FAT],
  message: "Milk Fat target 99 is outside the reachable range [0, 40]",
};

describe("IssuesChip", () => {
  afterEach(() => cleanup());

  it("renders a compact summary chip with per-severity counts, closed by default", () => {
    render(<IssuesChip label="Balancing issues" issues={[errorIssue, warningIssue]} />);
    const toggle = screen.getByTestId("issues-chip-toggle");
    expect(toggle).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAccessibleName(/1 error, 1 warning/);
    // The detail popover is not mounted until the chip is clicked.
    expect(screen.queryByTestId("issues-chip-popup")).not.toBeInTheDocument();
  });

  it("names the chip, its popover, and its close button by the label", () => {
    render(<IssuesChip label="Profile issues" issues={[warningIssue]} />);
    const toggle = screen.getByTestId("issues-chip-toggle");
    expect(toggle).toHaveAccessibleName("Profile issues: 1 warning");

    fireEvent.click(toggle);
    expect(screen.getByTestId("issues-chip-popup")).toHaveAccessibleName("Profile issues");
    expect(screen.getByRole("button", { name: "Close profile issues" })).toBeInTheDocument();
  });

  it("opens a popover listing messages, errors first, on click", () => {
    render(<IssuesChip label="Balancing issues" issues={[errorIssue, warningIssue]} />);
    fireEvent.click(screen.getByTestId("issues-chip-toggle"));

    expect(screen.getByTestId("issues-chip-popup")).toBeInTheDocument();
    const lines = screen.getAllByTestId("issue");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveAttribute("data-severity", Severity.Error);
    expect(lines[0]).toHaveTextContent(errorIssue.message);
    expect(lines[1]).toHaveAttribute("data-severity", Severity.Warning);
    expect(lines[1]).toHaveTextContent(warningIssue.message);
  });

  it("toggles the popover closed on a second click", () => {
    render(<IssuesChip label="Balancing issues" issues={[warningIssue]} />);
    const toggle = screen.getByTestId("issues-chip-toggle");

    fireEvent.click(toggle);
    expect(screen.getByTestId("issues-chip-popup")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.queryByTestId("issues-chip-popup")).not.toBeInTheDocument();
  });

  it("counts extraError toward the error total and lists it as an error line", () => {
    render(<IssuesChip label="Balancing issues" issues={[]} extraError="infeasible" />);
    const toggle = screen.getByTestId("issues-chip-toggle");
    expect(toggle).toHaveAccessibleName(/1 error/);

    fireEvent.click(toggle);
    const lines = screen.getAllByTestId("issue");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toHaveTextContent("infeasible");
    expect(lines[0]).toHaveAttribute("data-severity", Severity.Error);
  });

  it("surfaces information notes after errors and warnings, counted as notes", () => {
    const infoIssue: IssueView = {
      severity: Severity.Info,
      keys: [MILK_FAT],
      message: "3 targets with only 2 ingredients: at most 1 can be met exactly",
    };
    render(<IssuesChip label="Balancing issues" issues={[errorIssue, warningIssue, infoIssue]} />);
    const toggle = screen.getByTestId("issues-chip-toggle");
    expect(toggle).toHaveAccessibleName(/1 error, 1 warning, 1 note/);

    fireEvent.click(toggle);
    const lines = screen.getAllByTestId("issue");
    expect(lines).toHaveLength(3);
    expect(lines[2]).toHaveAttribute("data-severity", Severity.Info);
    expect(lines[2]).toHaveTextContent(infoIssue.message);
  });
});
