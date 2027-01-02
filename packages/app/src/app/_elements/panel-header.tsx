"use client";

import { type ReactNode } from "react";
import { Settings } from "lucide-react";

import { Foldable } from "@/app/_elements/foldable";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { ToolbarSpacer } from "@/app/_elements/selects/toolbar-spacer";
import { Color, getCssColor } from "@/lib/styles/colors";
import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/** Props for {@link PanelHeader} */
export interface PanelHeaderProps {
  /** The panel's name, such as "Overview" */
  title: ReactNode;
  /**
   * Leads the header line, such as the panel's drag handle; with none, the line's start is inset
   * instead, so the name doesn't sit flush to the panel's edge, as on a recipe page.
   */
  toolbarPrefix?: ReactNode;
  /** Status at a glance or a selector, such as status counts, after name and gear */
  children?: ReactNode;
  /**
   * A quiet line naming what the figures are, such as "% of mix", right before the actions, showing
   * the gear's settings without opening it; it truncates rather than wrap to a line of its own.
   */
  caption?: string;
  /** The panel's action buttons, at the right end of the header line */
  trailing?: ReactNode;
  /** The panel's set-once settings, in a dropdown behind a gear right after its name */
  settings?: {
    content: ReactNode;
    /** Whether any setting differs from its default, marked by a dot on the gear */
    changed?: boolean;
  };
  /** A block under the header line that folds down to a one-line summary, always one row folded */
  fold?: {
    label: string;
    summary: ReactNode;
    /** Where to remember whether it's folded */
    persistKey?: string;
    /** Whether it starts unfolded, until the reader folds or unfolds it; unfolded by default */
    defaultOpen?: boolean;
    content: ReactNode;
  };
}

/**
 * A panel's header: a line with its drag handle, name, a gear for its set-once settings, status,
 * and action buttons at the right end, so the gear keeps its place on every panel. Under it, an
 * optional block folds to a one-line summary, such as the profile the Overview grades against.
 */
export function PanelHeader({
  title,
  toolbarPrefix,
  children,
  caption,
  trailing,
  settings,
  fold,
}: PanelHeaderProps) {
  return (
    <div className="shrink-0" data-testid="panel-header">
      <div className={`toolbar pr-1.5 ${toolbarPrefix ? "" : "pl-3"}`}>
        {/* The tables' toolbars were a select's height before their selects moved behind the gear;
            this keeps the line that height, so a line of only a name and a gear doesn't lift the
            table under it. The negative margin takes back the gap the toolbar puts after it. */}
        <ToolbarSpacer className="-mr-1.5 w-0 overflow-hidden" />
        {toolbarPrefix}
        <h2 className="pr-1 text-sm font-semibold" data-testid="panel-title">
          {title}
        </h2>
        {settings && <SettingsMenu {...settings} />}
        {children}
        {caption !== undefined && (
          <span
            className="text-txt-sec min-w-0 flex-1 basis-0 truncate text-right text-xs"
            title={caption}
            data-testid="panel-caption"
          >
            {caption}
          </span>
        )}
        {trailing && <div className="ml-auto flex items-center gap-1">{trailing}</div>}
      </div>
      {fold && (
        <div className="bg-page mx-2 mt-1 rounded-md px-2 py-1.5 text-sm">
          <Foldable
            label={fold.label}
            summary={fold.summary}
            persistKey={fold.persistKey}
            defaultOpen={fold.defaultOpen}
            testIdPrefix="panel-fold"
          >
            {fold.content}
          </Foldable>
        </div>
      )}
    </div>
  );
}

/** The gear after a panel's name, and the dropdown of settings it opens */
function SettingsMenu({ content, changed = false }: { content: ReactNode; changed?: boolean }) {
  return (
    <Popover className="flex items-center">
      <PopoverButton
        type="button"
        className="action-button relative p-0.5"
        aria-label={changed ? "Settings (changed)" : "Settings"}
        title="Settings"
        data-testid="panel-settings-button"
      >
        <Settings size={COMPONENT_ACTION_ICON_SIZE - 5} aria-hidden />
        {changed && (
          <span
            className="ring-surface absolute top-0 right-0 size-1.5 rounded-full ring-1"
            style={{ backgroundColor: getCssColor(Color.GraphBlue) }}
            data-testid="panel-settings-changed"
            aria-hidden
          />
        )}
      </PopoverButton>
      <PopupPanel className="p-2 text-sm" data-testid="panel-settings-panel">
        {content}
      </PopupPanel>
    </Popover>
  );
}
