"use client";

import { type ReactNode } from "react";
import { Settings } from "lucide-react";

import { Foldable } from "@/app/_elements/foldable";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";
import { Color, getCssColor } from "@/lib/styles/colors";
import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";

/** Props for {@link PanelHeader} */
export interface PanelHeaderProps {
  /** The panel's name, such as "Overview" */
  title: string;
  /** Leads the header line, such as the panel's drag handle */
  toolbarPrefix?: ReactNode;
  /** The panel's status at a glance, such as counts or an issues chip, after its name and gear */
  children?: ReactNode;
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
  trailing,
  settings,
  fold,
}: PanelHeaderProps) {
  return (
    <div className="shrink-0" data-testid="panel-header">
      <div className="toolbar">
        {toolbarPrefix}
        <h2 className="pr-1 text-sm font-semibold" data-testid="panel-title">
          {title}
        </h2>
        {settings && <SettingsMenu {...settings} />}
        {children}
        {trailing && <div className="ml-auto flex items-center gap-1">{trailing}</div>}
      </div>
      {fold && (
        <div className="bg-page mx-2 mt-1 rounded-md px-2 py-1.5 text-sm">
          <Foldable
            label={fold.label}
            summary={fold.summary}
            persistKey={fold.persistKey}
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
