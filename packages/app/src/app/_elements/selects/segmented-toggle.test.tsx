import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { SegmentedToggle, type SegmentedToggleOption } from "./segmented-toggle";

afterEach(() => {
  cleanup();
});

const OPTIONS: SegmentedToggleOption<number>[] = [
  { value: 0, label: "One", testId: "opt-0" },
  { value: 1, label: "Two", mark: <span data-testid="mark-1" />, testId: "opt-1" },
  { value: 2, label: "Three", testId: "opt-2" },
];

/** Renders the toggle with its value held in state, starting at `initial` */
function Harness({ initial = 0, onChange }: { initial?: number; onChange?: (v: number) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <SegmentedToggle
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
      options={OPTIONS}
      ariaLabel="Numbers"
      id="numbers"
      testId="numbers-toggle"
      className="my-1"
    />
  );
}

describe("SegmentedToggle", () => {
  it("renders a named radiogroup with a radio per option, in order", () => {
    render(<Harness />);
    const group = screen.getByRole("radiogroup", { name: "Numbers" });
    expect(group).toHaveAttribute("id", "numbers");
    expect(group).toHaveAttribute("data-testid", "numbers-toggle");
    expect(group).toHaveClass("my-1");
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["One", "Two", "Three"]);
  });

  it("checks only the option matching the value", () => {
    render(<Harness initial={1} />);
    expect(screen.getByTestId("opt-0")).toHaveAttribute("aria-checked", "false");
    expect(screen.getByTestId("opt-1")).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("opt-2")).toHaveAttribute("aria-checked", "false");
  });

  it("raises the checked option and quiets the rest", () => {
    render(<Harness initial={2} />);
    expect(screen.getByTestId("opt-2")).toHaveClass("bg-surface", "text-txt-prim", "shadow-sm");
    expect(screen.getByTestId("opt-0")).toHaveClass("text-txt-sec");
    expect(screen.getByTestId("opt-0")).not.toHaveClass("bg-surface");
  });

  it("sinks its tray by default", () => {
    render(<Harness />);
    expect(screen.getByTestId("numbers-toggle")).toHaveClass("bg-page", "rounded-lg");
  });

  it("raises its tray off a page, filling the checked option with the page color", () => {
    render(
      <SegmentedToggle
        value={1}
        onChange={() => {}}
        options={OPTIONS}
        ariaLabel="Numbers"
        surface="raised"
        testId="numbers-toggle"
      />,
    );
    expect(screen.getByTestId("numbers-toggle")).toHaveClass("bg-surface", "rounded-xl");
    expect(screen.getByTestId("numbers-toggle")).not.toHaveClass("bg-page");
    expect(screen.getByTestId("opt-1")).toHaveClass("bg-page", "text-txt-prim");
    expect(screen.getByTestId("opt-1")).not.toHaveClass("bg-surface", "shadow-sm");
    expect(screen.getByTestId("opt-0")).toHaveClass("text-txt-sec");
  });

  it("calls onChange with the clicked option's value and moves the check", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByTestId("opt-2"));
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.getByTestId("opt-2")).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("opt-0")).toHaveAttribute("aria-checked", "false");
  });

  it("picks with the keyboard, since each option is a button", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    screen.getByTestId("opt-1").focus();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it("draws a mark before the label, hidden from readers", () => {
    render(<Harness />);
    const mark = screen.getByTestId("mark-1");
    expect(mark.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("opt-1").firstElementChild).toBe(mark.parentElement);
    expect(screen.getByRole("radio", { name: "Two" })).toBe(screen.getByTestId("opt-1"));
  });

  it("uses small text by default and extra-small text when asked", () => {
    const { rerender } = render(
      <SegmentedToggle value={0} onChange={() => {}} options={OPTIONS} ariaLabel="Numbers" />,
    );
    expect(screen.getByTestId("opt-0")).toHaveClass("text-sm");
    rerender(
      <SegmentedToggle
        value={0}
        onChange={() => {}}
        options={OPTIONS}
        ariaLabel="Numbers"
        size="xs"
      />,
    );
    expect(screen.getByTestId("opt-0")).toHaveClass("text-xs");
    expect(screen.getByTestId("opt-0")).not.toHaveClass("text-sm");
  });

  it("works with non-string values, matched by identity", async () => {
    const a = { name: "a" };
    const b = { name: "b" };
    const onChange = vi.fn();
    render(
      <SegmentedToggle
        value={a}
        onChange={onChange}
        options={[
          { value: a, label: "A", testId: "a" },
          { value: b, label: "B", testId: "b" },
        ]}
        ariaLabel="Objects"
      />,
    );
    expect(screen.getByTestId("a")).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByTestId("b"));
    expect(onChange).toHaveBeenCalledWith(b);
  });
});
