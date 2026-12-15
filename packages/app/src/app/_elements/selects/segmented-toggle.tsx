"use client";

import { type ReactNode } from "react";

/** A single option for {@link SegmentedToggle}: its value, label and optional mark. */
export interface SegmentedToggleOption<T> {
  /** The value passed to `onChange` when this option is picked. */
  value: T;
  /** Content shown on the option's button. */
  label: ReactNode;
  /** Decorative mark before the label, e.g. a recipe slot's dot or ring; hidden from readers. */
  mark?: ReactNode;
  /** `data-testid` of the option's button. */
  testId?: string;
}

/** Text sizes of {@link SegmentedToggle}: `sm` beside toolbar controls, `xs` in a panel header. */
export type SegmentedToggleSize = "sm" | "xs";

/**
 * How a {@link SegmentedToggle}'s tray sits: `sunken` into a panel, as the editor's slot toggle
 * does, or `raised` off the page beside `.action-button`s, as a search page's source toggle does
 */
export type SegmentedToggleSurface = "sunken" | "raised";

/** Props for the generic {@link SegmentedToggle}. */
export interface SegmentedToggleProps<T> {
  /** The currently picked value. */
  value: T;
  /** Called with the new value when the user picks an option. */
  onChange: (value: T) => void;
  /** The options, in display order. */
  options: SegmentedToggleOption<T>[];
  /** Accessible name of the group; the options' labels name each choice. */
  ariaLabel: string;
  /** Text size of the buttons, `sm` by default. */
  size?: SegmentedToggleSize;
  /** How the tray sits, `sunken` by default; `raised` on a page, beside `.action-button`s. */
  surface?: SegmentedToggleSurface;
  /** `id` of the group, for tests and selectors that look it up. */
  id?: string;
  /** `data-testid` of the group. */
  testId?: string;
  /** Additional classes merged onto the group, e.g. its margins. */
  className?: string;
}

/** Classes of every {@link SegmentedToggle} button, checked or not, but its text size */
const BUTTON_CLASSES =
  "focus-visible:ring-foc flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 " +
  "font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none";

/** The tray of each surface: a sunken one in the page color, a raised one as an action button */
const TRAY_CLASSES: Record<SegmentedToggleSurface, string> = {
  sunken: "bg-page rounded-lg",
  raised: "bg-surface rounded-xl",
};

/**
 * The look of the picked button, set off from its tray: raised to the surface on a sunken tray,
 * filled with the page color on a raised one. The rest are quiet text on either.
 */
const CHECKED_CLASSES: Record<SegmentedToggleSurface, string> = {
  sunken: "bg-surface text-txt-prim shadow-sm",
  raised: "bg-page text-txt-prim",
};
const UNCHECKED_CLASSES = "text-txt-sec hover:text-txt-prim";

/**
 * A select-style segmented toggle: a button per option in a sunken tray, the picked one raised.
 *
 * A sibling of {@link Select} for a few short options that read best all in view, as the recipe
 * editor's slot (Recipe, Ref A, Ref B) and a page's Overview / Table switch do. It picks a value
 * and does nothing else; a group of buttons that each act at once is an `ActionGroup` instead.
 *
 * It is a `radiogroup` of `radio` buttons, each a tab stop, picked by click or Enter / Space.
 */
export function SegmentedToggle<T>({
  value,
  onChange,
  options,
  ariaLabel,
  size = "sm",
  surface = "sunken",
  id,
  testId,
  className = "",
}: SegmentedToggleProps<T>) {
  const sizeClass = size === "xs" ? "text-xs" : "text-sm";

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`flex shrink-0 p-0.5 ${TRAY_CLASSES[surface]} ${className}`}
      data-testid={testId}
    >
      {options.map((option, idx) => {
        const checked = option.value === value;
        return (
          <button
            key={idx}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`${BUTTON_CLASSES} ${sizeClass} ${
              checked ? CHECKED_CLASSES[surface] : UNCHECKED_CLASSES
            }`}
            data-testid={option.testId}
          >
            {option.mark !== undefined && (
              <span aria-hidden className="contents">
                {option.mark}
              </span>
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
