"use client";

import { type ReactNode } from "react";

/** Props for {@link ActionGroup}. */
export interface ActionGroupProps {
  /** Accessible name of the group, saying what its buttons do, e.g. "Fill targets from". */
  ariaLabel: string;
  /** Decorative mark before the buttons, with `label`; hidden from readers, as `ariaLabel` says */
  icon?: ReactNode;
  /** Short visible name before the buttons, e.g. "Fill"; hidden from readers like `icon`. */
  label?: ReactNode;
  /** The group's {@link ActionGroupButton}s, and any {@link ActionGroupDivider}. */
  children: ReactNode;
  /** `data-testid` of the group. */
  testId?: string;
  /** Additional classes merged onto the group. */
  className?: string;
}

/**
 * An action-style button group: a sunken tray of small buttons that each act at once, led by an
 * optional icon and short name saying what they do, as the Balancing header's Fill group is.
 *
 * The sibling of `SegmentedToggle`, which looks alike but picks a value: here nothing stays
 * pressed, so no button is raised. A trailing action that isn't one of the choices, such as
 * Balancing's clear, sits after an {@link ActionGroupDivider}.
 */
export function ActionGroup({
  ariaLabel,
  icon,
  label,
  children,
  testId,
  className = "",
}: ActionGroupProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`bg-page flex shrink-0 items-center rounded-lg p-0.5 ${className}`}
      data-testid={testId}
    >
      {(icon !== undefined || label !== undefined) && (
        <span className="text-txt-sec flex items-center gap-1 pr-1 pl-1 text-xs" aria-hidden>
          {icon}
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

/** Props for {@link ActionGroupButton}. */
export interface ActionGroupButtonProps {
  /** What the button does, as its tooltip and accessible name. */
  title: string;
  onClick: () => void;
  disabled?: boolean;
  /** Decorative mark before the content, e.g. a recipe slot's dot or ring; hidden from readers. */
  mark?: ReactNode;
  /** The button's content: a short name, such as a slot's letter, or an icon. */
  children: ReactNode;
  /** `primary` text for the group's choices, `secondary` for a quieter trailing action. */
  tone?: "primary" | "secondary";
  /** `data-testid` of the button. */
  testId?: string;
}

/** Classes of every {@link ActionGroupButton}, but its text color */
const BUTTON_CLASSES =
  "focus-visible:ring-foc flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 " +
  "text-xs font-semibold whitespace-nowrap hover:bg-surface focus-visible:ring-2 " +
  "focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40";

/** A button in an {@link ActionGroup}, acting at once when pressed */
export function ActionGroupButton({
  title,
  onClick,
  disabled = false,
  mark,
  children,
  tone = "primary",
  testId,
}: ActionGroupButtonProps) {
  return (
    <button
      type="button"
      className={`${BUTTON_CLASSES} ${tone === "primary" ? "text-txt-prim" : "text-txt-sec"}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      data-testid={testId}
    >
      {mark !== undefined && (
        <span aria-hidden className="contents">
          {mark}
        </span>
      )}
      {children}
    </button>
  );
}

/** A thin rule in an {@link ActionGroup}, setting a trailing action apart from the choices */
export function ActionGroupDivider() {
  return <span aria-hidden className="bg-brd mx-0.5 h-3.5 w-px" />;
}
