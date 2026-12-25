"use client";

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";

import { PHONE_BAR_ICON_SIZE } from "@/lib/styles/sizes";

/** Shared by the bar's buttons, tall enough to tap; a call site adds its own padding. */
const BUTTON_CLASS = "action-button flex h-10 items-center gap-1.5";

/** The button at the start of a phone's bar, going back to the screen it names. */
export function PhoneBackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${BUTTON_CLASS} min-w-0 px-2.5`}
      aria-label={`Back to ${label}`}
      data-testid="phone-back"
    >
      <ArrowLeft size={PHONE_BAR_ICON_SIZE} className="shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

/** An entry beside the open one: its name, and how to open it. */
export interface AdjacentEntry {
  name: string;
  onOpen: () => void;
}

/** Props for {@link PhoneEntryBar} */
export interface PhoneEntryBarProps {
  /** Name of the list the entry was opened from, e.g. "Recipes" */
  listLabel: string;
  onBack: () => void;
  /** The entry before the open one in the list, absent on the first */
  previous?: AdjacentEntry;
  /** The entry after the open one in the list, absent on the last */
  next?: AdjacentEntry;
}

/**
 * The bar over an entry that fills a phone's screen: back to the list, and on to its neighbours
 * without a trip there. The next one is named, to say what a tap brings; both arrows stay in place
 * at the ends of the list, disabled.
 */
export function PhoneEntryBar({ listLabel, onBack, previous, next }: PhoneEntryBarProps) {
  return (
    <div className="flex items-center gap-2" data-testid="phone-entry-bar">
      <div className="mr-auto shrink-0">
        <PhoneBackButton label={listLabel} onClick={onBack} />
      </div>
      <button
        type="button"
        onClick={previous?.onOpen}
        disabled={!previous}
        className={`${BUTTON_CLASS} w-10 shrink-0 justify-center`}
        aria-label={previous ? `Previous: ${previous.name}` : "Previous"}
        data-testid="phone-previous"
      >
        <ChevronLeft size={PHONE_BAR_ICON_SIZE} />
      </button>
      <button
        type="button"
        onClick={next?.onOpen}
        disabled={!next}
        className={`${BUTTON_CLASS} min-w-10 justify-center ${next ? "pr-1.5 pl-3" : ""}`}
        aria-label={next ? `Next: ${next.name}` : "Next"}
        data-testid="phone-next"
      >
        {next && <span className="truncate">{next.name}</span>}
        <ChevronRight size={PHONE_BAR_ICON_SIZE} className="shrink-0" />
      </button>
    </div>
  );
}
