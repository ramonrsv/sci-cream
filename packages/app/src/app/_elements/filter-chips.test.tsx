import "@testing-library/jest-dom/vitest";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { FilterChips } from "./filter-chips";

const OPTIONS = [
  { value: "new", label: "New", count: 3 },
  { value: "old", label: "Old", count: 1 },
  { value: "odd", label: "Odd", count: 0 },
];

/** Render the chips with `selected` on, returning what a press reports to. */
function renderChips(selected: string[], options: { value: string; label: string }[] = OPTIONS) {
  const onChange = vi.fn();
  render(
    <FilterChips options={options} selected={selected} onChange={onChange} ariaLabel="Filter" />,
  );
  return onChange;
}

afterEach(() => cleanup());

describe("FilterChips", () => {
  it("turns a chip on beside those already on, in chip order", () => {
    const onChange = renderChips(["old"]);
    fireEvent.click(screen.getByRole("button", { name: "New (3)" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(["new", "old"]);
  });

  it("turns a chip that is on off again", () => {
    const onChange = renderChips(["new", "old"]);
    const chip = screen.getByRole("button", { name: "New (3)" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chip);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(["old"]);
  });

  it("disables a chip that would leave nothing, unless it is on", () => {
    renderChips([]);
    expect(screen.getByRole("button", { name: "Odd (0)" })).toBeDisabled();
    cleanup();

    renderChips(["odd"]);
    expect(screen.getByRole("button", { name: "Odd (0)" })).toBeEnabled();
  });

  it("can be pressed before anything is counted", () => {
    renderChips([], [{ value: "new", label: "New" }]);
    expect(screen.getByRole("button", { name: "New" })).toBeEnabled();
  });
});
