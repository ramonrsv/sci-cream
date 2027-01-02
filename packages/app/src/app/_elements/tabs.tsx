"use client";

import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { Tab, TabGroup, TabList } from "@headlessui/react";

import { SaveStatusDot } from "@/app/_elements/save-status-dot";

/** A tab of a {@link TabBar}: its value, its label, and its state. */
export interface TabItem<T extends string> {
  /** The value passed to `onChange` when the tab is picked. */
  value: T;
  /** What the tab reads, `value` by default. */
  label?: ReactNode;
  /** Grays the tab out, as for a part that this entry doesn't have. */
  disabled?: boolean;
  /** Marks the tab with a dot, for edits in its panel that aren't saved. */
  unsaved?: boolean;
}

/** Props for {@link TabBar} */
export interface TabBarProps<T extends string> {
  /** Root of the ids that tie each tab to its panel; pass {@link tabPanelProps} the same one. */
  id: string;
  /** The tab whose panel shows, never a disabled one. */
  value: T;
  /** Called with the new value when the user picks a tab. */
  onChange: (value: T) => void;
  /** The tabs, in display order. */
  tabs: TabItem<T>[];
  /** Accessible name of the bar. */
  ariaLabel: string;
  /** Additional classes merged onto the bar, e.g. `md:hidden`. */
  className?: string;
}

const tabId = (id: string, value: string) => `${id}-tab-${value}`;
const panelId = (id: string, value: string) => `${id}-panel-${value}`;

/**
 * What makes the caller's element the panel of the tab `value`: spread these on it, and give it the
 * `tab-panel` class. The caller hides the panels of the other tabs with CSS and keeps them mounted,
 * so what is typed in them, and how they're set, stays.
 */
export function tabPanelProps(id: string, value: string) {
  return { id: panelId(id, value), role: "tabpanel", "aria-labelledby": tabId(id, value) } as const;
}

/**
 * A row of underlined tabs, each showing a different part of the page, tall enough to tap. They
 * share out the width of a phone, and from `md` up sit at the start of the row. Two views of the
 * same thing, such as a table and its chart, take a `SegmentedToggle` instead.
 *
 * It stays at the top as the parts under it scroll, and a newly picked part starts at its top. The
 * arrow keys, Home and End move between the tabs, skipping those disabled. Picking one adds
 * nothing to the browser's history.
 */
export function TabBar<T extends string>({
  id,
  value,
  onChange,
  tabs,
  ariaLabel,
  className = "",
}: TabBarProps<T>) {
  const barRef = useRef<HTMLDivElement>(null);
  const shownValueRef = useRef(value);

  // The parts share one scroll position, so another would open wherever the last was left
  useLayoutEffect(() => {
    if (shownValueRef.current === value) return;
    shownValueRef.current = value;
    const panel = document.getElementById(panelId(id, value));
    if (!barRef.current || !panel) return;
    const isUnderBar =
      panel.getBoundingClientRect().top < barRef.current.getBoundingClientRect().bottom;
    if (isUnderBar) panel.scrollIntoView({ block: "start" });
  }, [id, value]);

  return (
    <TabGroup
      ref={barRef}
      selectedIndex={tabs.findIndex((tab) => tab.value === value)}
      onChange={(index) => onChange(tabs[index].value)}
      className={`bg-page sticky top-0 z-10 shrink-0 ${className}`}
      data-testid="tab-bar"
    >
      <TabList className="tab-bar flex" aria-label={ariaLabel}>
        {tabs.map((tab) => (
          // A `Fragment`, as `Tab` drops an `aria-controls` that names a panel it doesn't render.
          // It takes an `id` all the same, but its type then has none, hence the spread.
          <Tab
            key={tab.value}
            as={Fragment}
            disabled={tab.disabled}
            {...{ id: tabId(id, tab.value) }}
          >
            <button
              type="button"
              aria-controls={panelId(id, tab.value)}
              className="tab-button flex h-11 min-w-11 flex-auto items-center justify-center gap-1.5 px-2 md:flex-none md:px-4"
              data-testid={`tab-${tab.value}`}
            >
              {tab.label ?? tab.value}
              {tab.unsaved && <SaveStatusDot bound dirty className="text-lg" />}
            </button>
          </Tab>
        ))}
      </TabList>
    </TabGroup>
  );
}
