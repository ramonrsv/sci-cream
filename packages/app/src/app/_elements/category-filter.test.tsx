import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

import { Category } from "@workspace/sci-cream";

import { CategoryFilter, type CategoryFilterProps } from "@/app/_elements/category-filter";
import { getCssColor, ingredientColor } from "@/lib/styles/colors";

afterEach(cleanup);

const COUNTS = { [Category.Dairy]: 4, [Category.Sweetener]: 1, [Category.Chocolate]: 2 };

/** Render {@link CategoryFilter} with three categories counted and none on; returns `onChange` */
function renderFilter(overrides: Partial<CategoryFilterProps> = {}) {
  const onChange = vi.fn();
  render(<CategoryFilter counts={COUNTS} selected={[]} onChange={onChange} {...overrides} />);
  return { onChange };
}

const chip = (name: RegExp) => screen.getByRole("button", { name });

describe("CategoryFilter", () => {
  it("shows a chip per category, in category order, with its count", () => {
    renderFilter();
    const chips = screen.getAllByRole("button");
    expect(chips.map((c) => c.dataset.category)).toEqual(Object.values(Category));
    expect(chip(/^Dairy/)).toHaveAccessibleName("Dairy (4)");
    expect(chip(/^Fruit/)).toHaveAccessibleName("Fruit (0)");
  });

  it("gives each chip its category's hue", () => {
    renderFilter();
    expect(chip(/^Dairy/).style.getPropertyValue("--cat")).toBe(
      getCssColor(ingredientColor(Category.Dairy)),
    );
  });

  it("turns a category on, keeping the selection in chip order", () => {
    const { onChange } = renderFilter({ selected: [Category.Chocolate] });
    fireEvent.click(chip(/^Dairy/));
    expect(onChange).toHaveBeenCalledWith([Category.Dairy, Category.Chocolate]);
  });

  it("turns a category that is on off", () => {
    const { onChange } = renderFilter({ selected: [Category.Dairy, Category.Chocolate] });
    expect(chip(/^Dairy/)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chip(/^Dairy/));
    expect(onChange).toHaveBeenCalledWith([Category.Chocolate]);
  });

  it("disables a category with nothing to show, unless it is on", () => {
    renderFilter({ selected: [Category.Nut] });
    expect(chip(/^Fruit/)).toBeDisabled();
    expect(chip(/^Nut/)).toBeEnabled();
    expect(chip(/^Dairy/)).toBeEnabled();
  });

  it("scrolls the row back to its front when the selection changes", () => {
    const { rerender } = render(
      <CategoryFilter counts={COUNTS} selected={[]} onChange={vi.fn()} />,
    );
    const row = screen.getByRole("group", { name: "Filter by category" });
    row.scrollLeft = 120;
    rerender(<CategoryFilter counts={COUNTS} selected={[Category.Egg]} onChange={vi.fn()} />);
    expect(row.scrollLeft).toBe(0);
  });

  it("offers Clear only while a category is on", () => {
    renderFilter();
    expect(screen.queryByRole("button", { name: "Clear category filter" })).not.toBeInTheDocument();
    cleanup();

    const { onChange } = renderFilter({ selected: [Category.Dairy] });
    fireEvent.click(screen.getByRole("button", { name: "Clear category filter" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});

describe("CategoryFilter scrolling", () => {
  const row = () => screen.getByRole("group", { name: "Filter by category" });
  const arrow = (side: "left" | "right") =>
    screen.queryByRole("button", { name: `Scroll categories ${side}` });

  /** Give the row a width of 300 and chips that run to 900, scrolled to `scrollLeft` */
  function overflowRow(scrollLeft: number) {
    Object.defineProperty(row(), "clientWidth", { value: 300, configurable: true });
    Object.defineProperty(row(), "scrollWidth", { value: 900, configurable: true });
    row().scrollLeft = scrollLeft;
    fireEvent.scroll(row());
  }

  it("shows no arrows or fades while every chip fits", () => {
    renderFilter();
    expect(arrow("left")).not.toBeInTheDocument();
    expect(arrow("right")).not.toBeInTheDocument();
    expect(row()).not.toHaveAttribute("data-more-end");
  });

  it("marks each end with more chips past it, and offers both arrows once the row overflows", () => {
    renderFilter();
    overflowRow(0);
    expect(row()).toHaveAttribute("data-more-end");
    expect(row()).not.toHaveAttribute("data-more-start");
    expect(arrow("left")).toBeDisabled();
    expect(arrow("right")).toBeEnabled();

    overflowRow(300);
    expect(row()).toHaveAttribute("data-more-start");
    expect(arrow("left")).toBeEnabled();
    expect(arrow("right")).toBeEnabled();

    overflowRow(600);
    expect(row()).not.toHaveAttribute("data-more-end");
    expect(arrow("left")).toBeEnabled();
    expect(arrow("right")).toBeDisabled();
  });

  it("scrolls the row most of its width when an arrow is pressed", () => {
    renderFilter();
    overflowRow(300);
    const scrollBy = vi.fn();
    row().scrollBy = scrollBy;
    fireEvent.click(arrow("right")!);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 225, behavior: "smooth" });
    fireEvent.click(arrow("left")!);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -225, behavior: "smooth" });
  });

  it("scrolls sideways under a mouse wheel while there is further to go", () => {
    renderFilter();
    overflowRow(0);
    expect(fireEvent.wheel(row(), { deltaY: 100 })).toBe(false);
    expect(row().scrollLeft).toBe(100);

    // At the front there is nothing further back, so the wheel scrolls the page as usual
    overflowRow(0);
    expect(fireEvent.wheel(row(), { deltaY: -100 })).toBe(true);
    expect(row().scrollLeft).toBe(0);
  });

  it("leaves the wheel to the page while every chip fits", () => {
    renderFilter();
    expect(fireEvent.wheel(row(), { deltaY: 100 })).toBe(true);
  });
});
