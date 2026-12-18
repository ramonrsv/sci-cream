"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";

import { Category } from "@workspace/sci-cream";

import { getCssColor, ingredientColor } from "@/lib/styles/colors";
import { CATEGORY_ARROW_ICON_SIZE, CATEGORY_CHIP_ICON_SIZE } from "@/lib/styles/sizes";

/** Every category, in the order the filter shows its chips */
const CATEGORIES = Object.values(Category) as Category[];

/** Props for {@link CategoryFilter} */
export interface CategoryFilterProps {
  /** How many entries each category holds, among those the other filters let through */
  counts: Partial<Record<Category, number>>;
  /** The categories turned on, in chip order; none means the list is not narrowed */
  selected: Category[];
  /** Called with the new selection, in chip order, when a chip or Clear is pressed */
  onChange: (selected: Category[]) => void;
}

/** Which ends of a row that scrolls sideways have more chips past them */
interface Overflow {
  start: boolean;
  end: boolean;
}

/** Whether `row` has more past its start or its end, allowing a pixel for rounding */
function overflowOf(row: HTMLElement): Overflow {
  return { start: row.scrollLeft > 1, end: row.scrollLeft + row.clientWidth < row.scrollWidth - 1 };
}

/**
 * A chip per category, with its count, that narrows a list to the categories turned on. The chips
 * form one row that scrolls sideways with no scrollbar, with Clear and the chips that are on moved
 * to its front. With a mouse and more chips than fit, an arrow at each end scrolls it, dimmed once
 * it can go no further, and so does a mouse wheel over it; on a touch screen the arrows hide and
 * the row fades where more chips hide. A category with nothing to show is disabled unless on.
 */
export function CategoryFilter({ counts, selected, onChange }: CategoryFilterProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState<Overflow>({ start: false, end: false });

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const next = overflowOf(row);
    setOverflow((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);

  // The chips that are on move to the row's front, so bring the front into view
  useEffect(() => {
    if (rowRef.current) rowRef.current.scrollLeft = 0;
    measure();
  }, [selected, measure]);

  // Track which ends have more, as the row scrolls or its width changes
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    row.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(row);
    return () => {
      row.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure]);

  // A mouse wheel turned over the row scrolls it sideways, while it has further to go that way
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const { start, end } = overflowOf(row);
      if ((e.deltaY > 0 && !end) || (e.deltaY < 0 && !start)) return;
      e.preventDefault();
      row.scrollLeft += e.deltaY;
    };
    row.addEventListener("wheel", onWheel, { passive: false });
    return () => row.removeEventListener("wheel", onWheel);
  }, []);

  const toggle = (category: Category) =>
    onChange(CATEGORIES.filter((c) => (c === category) !== selected.includes(c)));

  const scrollBy = (direction: 1 | -1) => {
    const row = rowRef.current;
    row?.scrollBy({ left: direction * row.clientWidth * 0.75, behavior: "smooth" });
  };

  return (
    <div className="category-filter-wrap">
      <div
        ref={rowRef}
        role="group"
        aria-label="Filter by category"
        className="category-filter"
        data-more-start={overflow.start || undefined}
        data-more-end={overflow.end || undefined}
      >
        {CATEGORIES.map((category) => {
          const on = selected.includes(category);
          const count = counts[category] ?? 0;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={on}
              aria-label={`${category} (${count})`}
              disabled={!on && count === 0}
              onClick={() => toggle(category)}
              className="category-filter-chip"
              style={{ "--cat": getCssColor(ingredientColor(category)) } as React.CSSProperties}
              data-category={category}
            >
              {on ? (
                <Check size={CATEGORY_CHIP_ICON_SIZE} strokeWidth={2.6} aria-hidden />
              ) : (
                <span className="category-filter-dot" aria-hidden />
              )}
              {category}
              <span className="category-filter-count">{count}</span>
            </button>
          );
        })}
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            aria-label="Clear category filter"
            className="category-filter-clear"
          >
            <X size={CATEGORY_CHIP_ICON_SIZE} strokeWidth={2.4} className="md:hidden" aria-hidden />
            <span className="max-md:hidden">Clear</span>
          </button>
        )}
      </div>
      {/* Pointer-only: the chips are reached by Tab, which scrolls each into view */}
      {(overflow.start || overflow.end) && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Scroll categories left"
            disabled={!overflow.start}
            onClick={() => scrollBy(-1)}
            className="category-filter-arrow -order-1"
          >
            <ChevronLeft size={CATEGORY_ARROW_ICON_SIZE} aria-hidden />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Scroll categories right"
            disabled={!overflow.end}
            onClick={() => scrollBy(1)}
            className="category-filter-arrow"
          >
            <ChevronRight size={CATEGORY_ARROW_ICON_SIZE} aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
