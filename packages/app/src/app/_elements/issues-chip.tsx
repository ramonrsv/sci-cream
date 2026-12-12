"use client";

import { AlertCircle, AlertTriangle, Info, X } from "lucide-react";

import { IssueView, Severity } from "@workspace/sci-cream";

import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";
import { Popover, PopoverButton, PopupPanel } from "@/app/_elements/popup";

/** Pluralize `noun` by `count` (naive +"s"); e.g. `1 error`, `2 errors`. */
function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Compact `"1 error, 2 warnings, 1 note"`-style summary of the counts, omitting any zero. */
function summarize(errorCount: number, warningCount: number, infoCount: number): string {
  const parts: string[] = [];
  if (errorCount > 0) parts.push(plural(errorCount, "error"));
  if (warningCount > 0) parts.push(plural(warningCount, "warning"));
  if (infoCount > 0) parts.push(plural(infoCount, "note"));
  return parts.join(", ");
}

/**
 * Toolbar chip summarizing a panel's issues, with a click-to-open detail popover.
 *
 * In a toolbar, always-present chrome, surfacing issues never shifts the panel's content. It shows
 * per-severity counts (red errors, amber warnings, blue notes) on a pill tinted by the worst of
 * them, followed by "issue" or "issues" when only one severity is present. Clicking it opens a
 * capped, scrollable list of messages rendered through a portal (`.popup`), so the detail overlays
 * the panel rather than displacing it. Errors are listed first (red), then warnings (amber), then
 * information notes (blue). The wording and severity come from the crate, so this is purely
 * presentational. `extraError`, a raw error string, is shown as an extra error line so all
 * problems share one place. `label` names the issues, such as "Balancing issues".
 *
 * The caller is responsible for only mounting this when there is something to show.
 */
export function IssuesChip({
  label,
  issues,
  extraError,
  className = "",
}: {
  label: string;
  issues: readonly IssueView[];
  extraError?: string;
  className?: string;
}) {
  const errors = issues.filter((issue) => issue.severity === Severity.Error);
  const warnings = issues.filter((issue) => issue.severity === Severity.Warning);
  const infos = issues.filter((issue) => issue.severity === Severity.Info);
  const errorCount = errors.length + (extraError ? 1 : 0);
  const warningCount = warnings.length;
  const infoCount = infos.length;

  const iconSize = COMPONENT_ACTION_ICON_SIZE - 8;
  const tint =
    errorCount > 0
      ? "issue-chip-error"
      : warningCount > 0
        ? "issue-chip-warning"
        : "issue-chip-information";

  // With one severity the chip reads as a phrase, "1 issue"; mixed, the counts stand alone.
  const severities = [errorCount, warningCount, infoCount].filter((count) => count > 0).length;
  const noun =
    severities === 1 ? ((errorCount || warningCount || infoCount) === 1 ? "issue" : "issues") : "";

  return (
    <div className={`flex items-center ${className}`} data-testid="issues-chip">
      <Popover className="flex items-center">
        <PopoverButton
          type="button"
          className={`focus-visible:ring-foc flex h-6 cursor-pointer items-center gap-1.5 rounded-full px-2 text-xs font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${tint}`}
          aria-label={`${label}: ${summarize(errorCount, warningCount, infoCount)}`}
          title={summarize(errorCount, warningCount, infoCount)}
          data-testid="issues-chip-toggle"
        >
          {errorCount > 0 && (
            <span className="issue-text-error flex items-center gap-1">
              <AlertCircle size={iconSize} />
              {errorCount}
            </span>
          )}
          {warningCount > 0 && (
            <span className="issue-text-warning flex items-center gap-1">
              <AlertTriangle size={iconSize} />
              {warningCount}
            </span>
          )}
          {infoCount > 0 && (
            <span className="issue-text-information flex items-center gap-1">
              <Info size={iconSize} />
              {infoCount}
            </span>
          )}
          {noun && <span className="-ml-0.5">{noun}</span>}
        </PopoverButton>

        <PopupPanel
          anchor={{ to: "bottom end", gap: 4, padding: 8 }}
          role="dialog"
          aria-label={label}
          className="flex max-h-64 w-72 flex-col gap-0.5 overflow-y-auto p-1"
          data-testid="issues-chip-popup"
        >
          {({ close }) => (
            <>
              <div className="flex items-center justify-between px-0.5 pb-0.5 font-semibold">
                <span>{summarize(errorCount, warningCount, infoCount)}</span>
                <button
                  type="button"
                  className="action-button -mr-0.5 px-0.5 py-0"
                  onClick={() => close()}
                  title="Close"
                  aria-label={`Close ${label.toLowerCase()}`}
                >
                  <X size={13} />
                </button>
              </div>
              <ul className="flex flex-col gap-0.5" data-testid="issues-chip-list">
                {extraError && (
                  <li
                    className="msg-error px-1.5 py-0.5"
                    data-testid="issue"
                    data-severity={Severity.Error}
                  >
                    {extraError}
                  </li>
                )}
                {errors.map((issue) => (
                  <li
                    key={issue.message}
                    className="msg-error px-1.5 py-0.5"
                    data-testid="issue"
                    data-severity={Severity.Error}
                  >
                    {issue.message}
                  </li>
                ))}
                {warnings.map((issue) => (
                  <li
                    key={issue.message}
                    className="msg-warning px-1.5 py-0.5"
                    data-testid="issue"
                    data-severity={Severity.Warning}
                  >
                    {issue.message}
                  </li>
                ))}
                {infos.map((issue) => (
                  <li
                    key={issue.message}
                    className="msg-information px-1.5 py-0.5"
                    data-testid="issue"
                    data-severity={Severity.Info}
                  >
                    {issue.message}
                  </li>
                ))}
              </ul>
            </>
          )}
        </PopupPanel>
      </Popover>
    </div>
  );
}
