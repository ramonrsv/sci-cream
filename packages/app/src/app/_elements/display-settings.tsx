"use client";

import { useTheme } from "next-themes";
import { SlidersHorizontal, Sun, MoonStar, Monitor } from "lucide-react";

import { HEADER_ICON_SIZE, THEME_OPTION_ICON_SIZE } from "@/lib/styles/sizes";
import { GroupBy, GROUP_BY_LABELS, useGroupBy } from "@/lib/group-by";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import {
  SegmentedToggle,
  type SegmentedToggleOption,
} from "@/app/_elements/selects/segmented-toggle";

/** The `next-themes` theme names, with the label and icon of each option */
const THEME_OPTIONS: SegmentedToggleOption<string>[] = [
  { value: "light", label: "Light", mark: <Sun size={THEME_OPTION_ICON_SIZE} /> },
  { value: "dark", label: "Dark", mark: <MoonStar size={THEME_OPTION_ICON_SIZE} /> },
  { value: "system", label: "System", mark: <Monitor size={THEME_OPTION_ICON_SIZE} /> },
];

/** The global grouping options, in the order they read from flat to most grouped */
const GROUP_BY_OPTIONS: SegmentedToggleOption<GroupBy>[] = Object.values(GroupBy).map((mode) => ({
  value: mode,
  label: GROUP_BY_LABELS[mode],
}));

/**
 * Header button and panel for the display preferences: the theme and the global {@link GroupBy}.
 *
 * Both are saved in the browser, not in the user's account, so the panel says so and is shown to
 * everyone, signed in or not. That keeps them out of the account menu, which holds only settings
 * that follow the user from device to device.
 */
export function DisplaySettings() {
  const { theme, setTheme } = useTheme();
  const { groupBy, setGroupBy } = useGroupBy();

  return (
    <Popover id="display-settings" className="flex items-center">
      <PopoverButton
        title="Display settings"
        aria-label="Display settings"
        id="display-settings-button"
        className="header-button flex items-center"
      >
        <SlidersHorizontal size={HEADER_ICON_SIZE} />
      </PopoverButton>
      <PopupPanel
        aria-label="Display settings"
        className="flex w-88 flex-col gap-3 px-3.5 pt-3 pb-3.5"
        data-testid="display-settings-panel"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">Display</h2>
          <p className="text-txt-sec text-xs">Saved in this browser, signed in or not</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-txt-sec text-xs font-medium">Theme</span>
          <SegmentedToggle
            id="theme-toggle"
            ariaLabel="Theme"
            value={theme ?? "system"}
            onChange={setTheme}
            options={THEME_OPTIONS}
            className="[&>button]:grow [&>button]:justify-center"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-txt-sec text-xs font-medium">Group properties</span>
          <SegmentedToggle
            id="group-by-toggle"
            ariaLabel="Group properties"
            value={groupBy}
            onChange={setGroupBy}
            options={GROUP_BY_OPTIONS}
            className="[&>button]:grow [&>button]:justify-center"
          />
          <p className="text-txt-sec text-xs">Applies to Calculator, Recipes and Ingredients.</p>
        </div>
      </PopupPanel>
    </Popover>
  );
}
