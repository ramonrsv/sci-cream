"use client";

import type { ReactNode } from "react";

/**
 * How an {@link ActionGroup}'s tray sits: `sunken` into a panel, as Balancing's Fill group does,
 * or `raised` off the page beside `.action-button`s, as a recipe page's Load group does
 */
export type ActionGroupSurface = "sunken" | "raised";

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
  /** How the tray sits, `sunken` by default; `raised` on a page, beside `.action-button`s. */
  surface?: ActionGroupSurface;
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
  surface = "sunken",
  testId,
  className = "",
}: ActionGroupProps) {
  const trayClass = surface === "raised" ? "bg-surface rounded-xl" : "bg-page rounded-lg";
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`flex shrink-0 items-center p-0.5 ${trayClass} ${className}`}
      data-surface={surface}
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

/**
 * Classes of every {@link ActionGroupButton}, but its text color. Its hover color is set off from
 * the tray it sits in, read from the tray's `data-surface`: the surface on a sunken tray, the page
 * on a raised one.
 */
const BUTTON_CLASSES =
  "focus-visible:ring-foc flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 " +
  "text-xs font-semibold whitespace-nowrap focus-visible:ring-2 " +
  "focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 " +
  "hover:bg-surface in-data-[surface=raised]:hover:bg-page";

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
  const toneClass = tone === "primary" ? "text-txt-prim" : "text-txt-sec";
  return (
    <button
      type="button"
      className={`${BUTTON_CLASSES} ${toneClass}`}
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
