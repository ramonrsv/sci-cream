"use client";

import {
  ChangeEvent,
  Dispatch,
  ReactNode,
  SetStateAction,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Eraser,
  RefreshCw,
  X,
} from "lucide-react";

import {
  Recipe,
  RecipeSummary,
  isRecipeEmpty,
  makeBalanceInputs,
  makeLightRecipe,
} from "@/lib/recipe/recipe";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";
import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import { SLOT_MARK_CLASSES } from "@/app/_elements/selects/recipe-select";
import { useOrderKeys } from "@/lib/group-by";
import {
  applyQtyToggle,
  formatCompositionValue,
  roundToCompositionValueFormat,
  compositionFormatStep,
  TARGET_FEASIBILITY_REL_TOL,
} from "@/lib/comp-value-format";
import { DEFAULT_SELECTED_PROPERTIES, makeAutoHeuristicFunction } from "@/lib/sci-cream/sci-cream";
import {
  TARGET_GOOD_PERCENT,
  TARGET_STATUS_LEGEND,
  summarizeTargets,
  targetStatus,
  type TargetStatus,
} from "@/lib/sci-cream/balancing";
import { Color, getCssColor, statusInkCss, statusTintCss } from "@/lib/styles/colors";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";
import { STATE_VAL, STATE_SET, verify } from "@/lib/util";

import {
  PropKey,
  getMixProperty,
  getMixScopePropKeys,
  isPropKeyQuantity,
  groupEnabledKeys,
  prop_key_as_med_str,
  Bridge as WasmBridge,
  Priority,
  BalancingReport,
  Severity,
  type LightRecipe,
  type BalanceTargets,
  type BalanceLocks,
} from "@workspace/sci-cream";

import { IssuesChip } from "@/app/_elements/issues-chip";
import { PanelHeader } from "@/app/_elements/panel-header";
import {
  DeltaToggle,
  DeltaToggleSelect,
  useDeltaToggleState,
} from "@/app/_elements/selects/delta-toggle-select";

/** Map of `PropKey` to user-entered target value; sparse, only set entries are tracked */
export type TargetsMap = Partial<Record<PropKey, number>>;

/**
 * Map of `PropKey` to user-chosen balancing {@link Priority}; sparse, only
 * non-{@link Priority.Normal} entries are tracked — both above-Normal ({@link Priority.High},
 * {@link Priority.Critical}) and below-Normal ({@link Priority.Low}).
 */
export type PrioritiesMap = Partial<Record<PropKey, Priority>>;

/** Opacity for the faint Normal-priority dot, so it recedes into the background. */
const PRIORITY_NORMAL_OPACITY = 0.6;
/** Ordered priority cycle for the click-to-cycle control: Low → Normal → High → Critical → Low. */
const PRIORITY_CYCLE = [Priority.Low, Priority.Normal, Priority.High, Priority.Critical] as const;

/** A card's accent classes by its issue's severity: the card's ring, and its issue icon's color */
const ISSUE_CLASSES: Record<Severity, { card: string; text: string }> = {
  [Severity.Error]: { card: "issue-card-error", text: "issue-text-error" },
  [Severity.Warning]: { card: "issue-card-warning", text: "issue-text-warning" },
  [Severity.Info]: { card: "", text: "" },
};

/** The next priority in {@link PRIORITY_CYCLE}, wrapping back to Low after Critical. */
function nextPriority(priority: Priority): Priority {
  const i = PRIORITY_CYCLE.indexOf(priority);
  return PRIORITY_CYCLE[(i + 1) % PRIORITY_CYCLE.length];
}

/** Parse a user-entered target value from an input event. */
function parseInputTarget(e: ChangeEvent<HTMLInputElement, HTMLInputElement>): number | undefined {
  const v = e.target.value;
  return v === "" ? undefined : parseFloat(v);
}

/**
 * Glyph for the per-target balancing {@link Priority}, conveying level by both shape and color:
 * a faint dot at `Normal` (recedes into the background), an amber single up-chevron at `High`, and
 * a red double up-chevron at `Critical`. Inline `color` is set via SSR-safe {@link getCssColor}.
 */
function PriorityMarker({ priority }: { priority: Priority }) {
  const size = COMPONENT_ACTION_ICON_SIZE;

  switch (priority) {
    case Priority.Low:
      return (
        <ChevronDown size={size} strokeWidth={4} style={{ color: getCssColor(Color.GraphBlue) }} />
      );
    case Priority.High:
      return (
        <ChevronUp size={size} strokeWidth={4} style={{ color: getCssColor(Color.GraphOrange) }} />
      );
    case Priority.Critical:
      return (
        <ChevronsUp
          size={size}
          strokeWidth={3}
          style={{ color: getCssColor(Color.GraphRedDull) }}
        />
      );
    default:
      return (
        <span
          className="inline-block h-1.25 w-1.25 rounded-full bg-current"
          style={{ opacity: PRIORITY_NORMAL_OPACITY }}
          aria-hidden
        />
      );
  }
}

/** Type predicate: `val` is a defined, non-NaN number (i.e. a real computed numeric result). */
function isUsableNumber(val: number | undefined): val is number {
  return val !== undefined && !Number.isNaN(val);
}

/**
 * Filter a `TargetsMap` to balanceable entries that are currently watched (in `enabledSet`), as
 * the `[keyName, value, priority?][]` expected by `Bridge.balance_recipe` for the flat name <-> JS.
 *
 * Each target carries its `PrioritiesMap` priority as an optional third element, emitted only when
 * non-`Normal` (`Normal` is the solver default, weight 1, so listing it is a no-op).
 *
 * Restricting to `enabledSet` keeps the balancer aligned with what the user sees — targets
 * persisted in localStorage but filtered out of view aren't silently applied.
 */
function targetsToBalanceArgs(
  targets: TargetsMap,
  priorities: PrioritiesMap,
  enabledSet: Set<PropKey>,
): BalanceTargets {
  return Object.entries(targets)
    .filter(([propKey, val]) => isUsableNumber(val) && enabledSet.has(propKey as PropKey))
    .map(([propKey, val]): BalanceTargets[number] => {
      const priority = priorities[propKey as PropKey];
      return priority !== undefined && priority !== Priority.Normal
        ? [propKey as PropKey, val as number, priority]
        : [propKey as PropKey, val as number];
    });
}

/**
 * Mutate `targets` in place: set `propKey` to `val` when defined and finite, otherwise remove the
 * entry to keep the map sparse.
 */
function setOrClearTarget(targets: TargetsMap, propKey: PropKey, val: number | undefined): void {
  if (!isUsableNumber(val)) {
    delete targets[propKey];
  } else {
    targets[propKey] = val;
  }
}

/** Step for a target input, scaled to `target` if set, else `mainValue` (NaN-safe). */
function getTargetStep(target: number | undefined, mainValue: number | undefined): string {
  return compositionFormatStep(
    target ?? (isUsableNumber(mainValue) ? mainValue : undefined),
  ).toString();
}

/** Compute the display value for a `PropKey` on a recipe, using the `Percentage` qty toggle */
function getDisplayValue(propKey: PropKey, recipe: RecipeSummary): number | undefined {
  const raw = getMixProperty(recipe.mixProperties, propKey);
  return applyQtyToggle(
    raw,
    recipe.mixTotal,
    recipe.mixTotal,
    QtyToggle.Percentage,
    isPropKeyQuantity(propKey),
  );
}

/**
 * Per-key issue summary shown on a {@link BalancingRow}: its severity and the message(s) to show.
 * When multiple issues are present for a key, error severity takes precedence over warning.
 */
export interface KeyIssue {
  severity: Severity;
  titles: string[];
}

/** The off-by modes the Balancing panel offers: by how much, or by what fraction of the target */
const OFF_BY_TOGGLES: [DeltaToggle.Absolute, DeltaToggle.Relative] = [
  DeltaToggle.Absolute,
  DeltaToggle.Relative,
];

/**
 * How short of the track's end a target bar stops, as a fraction of the track, so a far-off bar
 * still leaves a sliver of track past its rounded cap rather than covering the track's own end
 */
const BAR_END_GAP = 0.03;

/**
 * How far a target bar can run from the middle, as a fraction of the track: half of it, less
 * {@link BAR_END_GAP}. The bar runs one to one with the fraction off, so 10% off fills a tenth of
 * the track, and a value 47% or more off runs the bar to its end.
 */
const BAR_REACH = 0.5 - BAR_END_GAP;

/** How strongly a met row's background is tinted green, in percent */
const MET_ROW_TINT_PERCENT = 9;

/** The minus sign that leads a value under its target, wider than a hyphen to match the plus */
const MINUS = "−";

/**
 * "Met" for an absolute off by: the width of the padded figures, its middle letter on their
 * decimal point, so it centers on them. A figure is a sign slot, three whole digits, the point and
 * two decimals, so the point sits fifth of seven.
 */
const MET_ON_POINT = "Met".padStart(6).padEnd(7);

/**
 * Puts `sign` right before the first digit of `padded`, a fixed-width number with room left for
 * it, so the sign hugs the number and the decimal point stays put
 */
function withSign(sign: string, padded: string): string {
  return padded.replace(/ (?=\S)/, sign);
}

/**
 * How far `value` is off `target`, signed, positive when over: as a percent of the target when
 * `relative`, else in the value's own units. A target of zero has no percent, so it's shown in
 * units. Empty without both a value and a target.
 *
 * Units come out at one fixed width, with the decimal point (or where it would be) at one place,
 * as {@link formatCompositionValue} does, so they line up down the monospace column. Percents
 * stay plain, as padding them looks odd beside their sign and percent mark. A met target reads
 * "Met", placed as the figures are in units, see {@link MET_ON_POINT}.
 */
function formatOffBy(
  value: number | undefined,
  target: number | undefined,
  status: TargetStatus | undefined,
  relative: boolean,
): string {
  if (!isUsableNumber(value) || !isUsableNumber(target) || status === undefined) return "";
  if (status.met) return relative ? "Met" : MET_ON_POINT;

  if (relative && status.offFrac !== undefined) {
    const percent = Math.abs(status.offFrac) * 100;
    const sign = status.offFrac > 0 ? "+" : MINUS;
    return `${sign}${String(Number(percent.toFixed(percent < 10 ? 1 : 0)))}%`;
  }

  const delta = value - target;
  return withSign(delta > 0 ? "+" : MINUS, ` ${formatCompositionValue(Math.abs(delta))}`);
}

/**
 * How far a value is from its target, on a track with the target at its middle: a bar in the
 * status color runs left when under it and right when over, and a met target shows a check there:
 * one the value matches as shown, not merely one within the green step.
 * `lean` is the signed fraction off, clamped to the track; the track alone shows without a target.
 */
function TargetBar({
  status,
  lean,
  testIdPrefix,
}: {
  status: TargetStatus | undefined;
  lean: number;
  testIdPrefix: string;
}) {
  const met = status?.met === true;
  const pos = 50 + Math.max(-BAR_REACH, Math.min(BAR_REACH, lean)) * 100;

  return (
    <span className="relative block h-5" aria-hidden data-testid={`${testIdPrefix}-bar`}>
      <span className="bg-brd absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" />
      {status && !met && (
        <>
          <span
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full"
            style={{
              left: `${String(Math.min(50, pos))}%`,
              width: `${String(Math.max(1.2, Math.abs(pos - 50)))}%`,
              backgroundColor: getCssColor(status.color),
            }}
            data-testid={`${testIdPrefix}-bar-fill`}
          />
          <span className="bg-txt-prim absolute top-1/2 left-1/2 h-4 w-0.5 -translate-1/2 rounded-full" />
        </>
      )}
      {met && (
        <span
          className="absolute top-1/2 left-1/2 flex size-5 -translate-1/2 items-center justify-center rounded-full text-white"
          style={{
            backgroundColor: getCssColor(Color.GraphGreen),
            boxShadow: `0 0 0 3px ${statusTintCss(Color.GraphGreen, 25) ?? "transparent"}`,
          }}
          data-testid={`${testIdPrefix}-target-met`}
        >
          <Check size={13} strokeWidth={3} aria-label="Target met" />
        </span>
      )}
    </span>
  );
}

/**
 * One watched `PropKey` as a row of the Balancing panel: a click-to-cycle balancing-priority
 * marker ({@link PriorityMarker}) and the property's name, its value now, a target input, a
 * {@link TargetBar} of how far the value is from the target, by how much it's off, and a button per
 * reference that fills the target from that reference's value. A row whose value matches its
 * target as shown is met: tinted green, with a check and "Met"; one merely within the green step
 * shows how far off it is, in green, like any other step. The
 * value now is bold and the target muted, so the two read apart; a set target can be cleared by
 * a small ✕ inside its box, shown on hover or focus.
 *
 * When `issue` is set, the row is outlined (red for an error, amber for a warning) and a matching
 * icon follows the name, its tooltip carrying the issue message(s). The remove (✕) button shows
 * only when `removable`, as under the `Auto` key filter removing a key would not hide its row.
 *
 * Cells are laid out on the grid of {@link BalancingRows}, which sets the columns.
 */
export function BalancingRow({
  propKey,
  main,
  refs = [],
  deltaToggle,
  target,
  priority = Priority.Normal,
  issue,
  removable = true,
  onTargetChange,
  onPriorityChange,
  onRemove,
}: {
  propKey: PropKey;
  main: RecipeSummary;
  refs?: RecipeSummary[];
  deltaToggle: DeltaToggle;
  target: number | undefined;
  priority?: Priority;
  issue?: KeyIssue;
  removable?: boolean;
  onTargetChange: (val: number | undefined) => void;
  onPriorityChange: (priority: Priority) => void;
  onRemove: () => void;
}) {
  // Grade the rounded value, so the row grades what the user reads off it.
  const value = roundToCompositionValueFormat(getDisplayValue(propKey, main));
  const status = targetStatus(value, target);
  const met = status?.met === true;
  const lean = status?.offFrac ?? (status && isUsableNumber(value) ? Math.sign(value) : 0);
  const name = prop_key_as_med_str(propKey);
  const testIdPrefix = `balancing-row-${String(propKey)}`;

  const issueBorderClass = issue ? ISSUE_CLASSES[issue.severity].card : "";
  const issueTextClass = issue ? ISSUE_CLASSES[issue.severity].text : "";

  return (
    <div
      className={`border-brd col-span-full grid grid-cols-subgrid items-center border-b px-3 py-1 text-sm ${issueBorderClass}`}
      style={{
        backgroundColor: met ? statusTintCss(Color.GraphGreen, MET_ROW_TINT_PERCENT) : undefined,
      }}
      data-testid={testIdPrefix}
      data-prop-key={String(propKey)}
      data-status={status?.color ?? ""}
    >
      <div className="flex min-w-0 items-center gap-1">
        <button
          type="button"
          className="action-button -ml-1 flex h-5 w-5 shrink-0 items-center justify-center p-0"
          onClick={() => onPriorityChange(nextPriority(priority))}
          title={`Balancing priority: ${priority} (click to change)`}
          aria-label={`Balancing priority: ${priority}`}
          data-priority={priority}
          data-testid={`${testIdPrefix}-priority`}
        >
          <PriorityMarker priority={priority} />
        </button>
        <span className="truncate" title={name}>
          {name}
        </span>
        {issue && (
          <span
            className={`flex shrink-0 items-center ${issueTextClass}`}
            title={issue.titles.join("\n")}
            data-testid={`${testIdPrefix}-issue`}
            data-severity={issue.severity}
          >
            {issue.severity === Severity.Error ? (
              <AlertCircle size={COMPONENT_ACTION_ICON_SIZE - 5} />
            ) : (
              <AlertTriangle size={COMPONENT_ACTION_ICON_SIZE - 5} />
            )}
          </span>
        )}
      </div>

      <span
        className="comp-val text-txt-prim text-right text-base font-bold"
        title="Current value"
        data-testid={`${testIdPrefix}-value`}
      >
        {formatCompositionValue(value).trim()}
      </span>

      {/* The clear button sits inside the box at its left, clear of the number spinners at its
          right, and shows only while the box is hovered or focused and holds a target. */}
      <div className="group relative">
        <input
          type="number"
          step={getTargetStep(target, value)}
          className={`boxed-input comp-val text-secondary w-full py-0.5 text-sm font-normal ${
            isUsableNumber(target) ? "pr-1 pl-4" : "px-1"
          }`}
          value={target ?? ""}
          placeholder="None"
          onChange={(e) => onTargetChange(parseInputTarget(e))}
          aria-label={`${name} target`}
          data-testid={`${testIdPrefix}-target`}
        />
        {isUsableNumber(target) && (
          <button
            type="button"
            className="text-secondary hover:text-txt-prim absolute top-1/2 left-1 flex -translate-y-1/2 cursor-pointer rounded-full opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
            onClick={() => onTargetChange(undefined)}
            title="Clear the target"
            aria-label={`Clear ${name} target`}
            data-testid={`${testIdPrefix}-clear-target`}
          >
            <X size={12} aria-hidden />
          </button>
        )}
      </div>

      <TargetBar status={status} lean={lean} testIdPrefix={testIdPrefix} />

      {/* "No target" is words, not a figure, so it takes the UI font, narrower than the
          monospaced figures, and stays inside the column. */}
      <span
        className={
          isUsableNumber(target)
            ? `comp-val ${met ? "font-semibold" : ""} ${status ? "" : "text-secondary"}`
            : "text-secondary text-center text-xs whitespace-nowrap"
        }
        style={{ color: status ? statusInkCss(status.color) : undefined }}
        title={met ? "Target met" : "How far the value is off its target"}
        data-testid={`${testIdPrefix}-target-delta`}
      >
        {isUsableNumber(target)
          ? formatOffBy(value, target, status, deltaToggle === DeltaToggle.Relative)
          : "No target"}
      </span>

      {refs.length > 0 && (
        <div className="flex gap-1">
          {refs.map((ref) => {
            const refValue = getDisplayValue(propKey, ref);
            const refHasValue = isUsableNumber(refValue);
            const refLetter = ref.id.replace(/^Ref\s*/, "").trim() || ref.id;
            return (
              <span
                key={ref.id}
                className="flex"
                style={{ visibility: refHasValue ? "visible" : "hidden" }}
                aria-hidden={!refHasValue}
                data-testid={`${testIdPrefix}-ref-${ref.id}`}
              >
                <button
                  type="button"
                  className="action-button comp-val flex w-16 items-center justify-center gap-1 px-1 text-xs"
                  onClick={() => onTargetChange(roundToCompositionValueFormat(refValue!))}
                  title={`Fill target from ${ref.id}`}
                  aria-label={`Use ${ref.id} value as ${name} target`}
                  data-testid={`${testIdPrefix}-fill-${ref.id}`}
                >
                  <span className="text-secondary text-[10px] font-semibold">{refLetter}</span>
                  {formatCompositionValue(refValue).trim()}
                </button>
              </span>
            );
          })}
        </div>
      )}

      {removable && (
        <button
          type="button"
          className="action-button p-0.5"
          onClick={onRemove}
          title="Remove from balancing"
          aria-label={`Remove ${name} from balancing`}
          data-testid={`${testIdPrefix}-remove`}
        >
          <X size={COMPONENT_ACTION_ICON_SIZE - 5} />
        </button>
      )}
    </div>
  );
}

/**
 * The Balancing panel's rows, one {@link BalancingRow} per key in `propKeys`, under a header that
 * names their columns. The rows share one grid, so every column lines up; the reference column
 * shows only with `refs`, and the remove column only when `removable`.
 */
export function BalancingRows({
  propKeys,
  main,
  refs = [],
  deltaToggle,
  targets,
  priorities,
  issuesByKey = {},
  removable = true,
  onTargetChange,
  onPriorityChange,
  onRemove,
}: {
  propKeys: PropKey[];
  main: RecipeSummary;
  refs?: RecipeSummary[];
  deltaToggle: DeltaToggle;
  targets: TargetsMap;
  priorities: PrioritiesMap;
  issuesByKey?: Partial<Record<PropKey, KeyIssue>>;
  removable?: boolean;
  onTargetChange: (propKey: PropKey, val: number | undefined) => void;
  onPriorityChange: (propKey: PropKey, priority: Priority) => void;
  onRemove: (propKey: PropKey) => void;
}) {
  const columns = [
    "minmax(7rem, 1fr)",
    "3.5rem",
    "5rem",
    "minmax(4rem, 1.4fr)",
    "minmax(4rem, max-content)",
    ...(refs.length > 0 ? ["auto"] : []),
    ...(removable ? ["1.25rem"] : []),
  ];

  return (
    <div
      className="grid gap-x-2.5"
      style={{ gridTemplateColumns: columns.join(" ") }}
      data-testid="balancing-rows"
    >
      <div className="border-brd text-secondary bg-surface sticky top-0 z-10 col-span-full grid grid-cols-subgrid border-y px-3 py-1 text-center text-xs">
        <span>Property</span>
        <span>Now</span>
        <span>Target</span>
        <span>Distance to target</span>
        <span>Off by</span>
        {refs.length > 0 && <span>Use reference</span>}
        {removable && <span />}
      </div>
      {propKeys.map((propKey) => (
        <BalancingRow
          key={String(propKey)}
          propKey={propKey}
          main={main}
          refs={refs}
          deltaToggle={deltaToggle}
          target={targets[propKey]}
          priority={priorities[propKey] ?? Priority.Normal}
          issue={issuesByKey[propKey]}
          removable={removable}
          onTargetChange={(val) => onTargetChange(propKey, val)}
          onPriorityChange={(priority) => onPriorityChange(propKey, priority)}
          onRemove={() => onRemove(propKey)}
        />
      ))}
    </div>
  );
}

/** The box the Balanced banner and the targets strip share, so they take the same room */
const TARGETS_SUMMARY_BOX =
  "mx-3 mt-1 mb-2 flex h-9 shrink-0 items-center gap-3 overflow-hidden rounded-lg border px-3 text-sm";

/**
 * Where the targets stand, under the panel's header: a green "Balanced" banner when every target
 * is good (within {@link TARGET_GOOD_PERCENT}), else a strip of a segment per target in its status
 * color, how many are good, and how the rest stand. Without a target, a quiet strip says none is
 * set. All three are one line in a box of the same height, so the rows below never move as targets
 * are set, cleared, or come and go from green.
 */
function TargetsSummary({ statuses }: { statuses: readonly TargetStatus[] }) {
  const { total, good, rest } = summarizeTargets(statuses);
  if (total === 0) {
    return (
      <div
        className={`${TARGETS_SUMMARY_BOX} border-transparent`}
        data-testid="balancing-summary-empty"
      >
        <span className="bg-page h-2 min-w-8 flex-1 rounded-xs" aria-hidden />
        <span className="text-secondary shrink-0">No targets set</span>
      </div>
    );
  }

  if (good === total) {
    return (
      <div
        role="status"
        className={TARGETS_SUMMARY_BOX}
        style={{
          backgroundColor: statusTintCss(Color.GraphGreen, 14),
          borderColor: statusTintCss(Color.GraphGreen, 45),
        }}
        data-testid="balancing-banner"
      >
        <span
          className="flex size-5 shrink-0 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: getCssColor(Color.GraphGreen) }}
          aria-hidden
        >
          <Check size={13} strokeWidth={3} />
        </span>
        <span className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
          <span className="font-semibold" style={{ color: statusInkCss(Color.GraphGreen) }}>
            Balanced
          </span>
          <span className="text-secondary truncate text-xs">
            {total === 1
              ? `The target is within ${TARGET_GOOD_PERCENT}.`
              : `All ${String(total)} targets are within ${TARGET_GOOD_PERCENT}.`}
          </span>
        </span>
      </div>
    );
  }

  // Segments in order of severity, good first, so the strip reads as a share of each.
  const order = TARGET_STATUS_LEGEND.map(([color]) => color);
  const segments = statuses
    .map((status) => status.color)
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));

  return (
    <div className={`${TARGETS_SUMMARY_BOX} border-transparent`} data-testid="balancing-summary">
      <span className="flex h-2 min-w-8 flex-1 gap-0.75" aria-hidden>
        {segments.map((color, i) => (
          <span
            key={i}
            className="flex-1 rounded-xs"
            style={{ backgroundColor: getCssColor(color) }}
            data-status={color}
          />
        ))}
      </span>
      <span className="comp-val shrink-0 font-semibold">
        {`${String(good)} of ${String(total)} within ${TARGET_GOOD_PERCENT}`}
      </span>
      {rest && <span className="comp-val text-secondary min-w-0 truncate text-xs">{rest}</span>}
    </div>
  );
}

/** What the target colors and bars mean, at the foot of the panel */
function TargetLegend() {
  return (
    <div
      className="border-brd text-secondary flex shrink-0 flex-wrap gap-x-4 gap-y-1 border-t px-3 py-1.5 text-xs"
      data-testid="balancing-legend"
    >
      <span className="flex items-center gap-1.5">
        <span
          className="flex size-3 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: getCssColor(Color.GraphGreen) }}
          aria-hidden
        >
          <Check size={9} strokeWidth={3} />
        </span>
        Met, as shown
      </span>
      {TARGET_STATUS_LEGEND.map(([color, words]) => (
        <span key={color} className="flex items-center gap-1.5" data-status={color}>
          <span
            className="h-1.5 w-3.5 rounded-full"
            style={{ backgroundColor: getCssColor(color) }}
            aria-hidden
          />
          {words}
        </span>
      ))}
      <span>Bar runs left when under target, right when over</span>
    </div>
  );
}

/**
 * The Balancing panel: a row per watched property with its value, a target and how far it is
 * off, on the shared {@link PanelHeader}. Its toolbar holds `toolbarPrefix`, such as a panel's
 * drag handle, its name, and a gear opening which properties to show and how "off by" reads.
 * Under it, a green "Balanced" banner shows when every target is good, else a summary of how they
 * stand. It owns the key filter, priority, and (unless caller-owned via `targetsState`) target
 * state; the calculator page threads targets here and to the properties chart.
 *
 * Selection, targets (when not caller-owned), and priorities are persisted to `localStorage` on
 * every change; on mount, initial values are hydrated from storage when present (else default).
 *
 * An issues chip follows the panel's name. The header's actions are a quiet fill group, filling
 * every target from the current recipe or a non-empty reference or clearing them, and the one
 * filled control, Balance (runs the WASM balancer, then calls `onApplyBalancedMain`), with an
 * attached Auto switch for continuous balancing via `autoBalanceState`. Balancing needs a
 * `wasmBridge`, so bare renders stay read-only. Balance
 * sizes the recipe to `batchSize`, set in the recipe editor, else keeps its current total.
 *
 * When a `wasmBridge` is present, targets are validated live via `validate_recipe_targets`: a
 * {@link IssuesChip} summarizes any errors and warnings (its popover lists the messages), the
 * affected rows are marked, and the Balance button is disabled while any error stands (warnings
 * are advisory).
 */
export function BalancingView({
  main,
  refs = [],
  toolbarPrefix,
  defaultSelected = DEFAULT_SELECTED_PROPERTIES,
  wasmBridge,
  onApplyBalancedMain,
  autoBalanceState,
  targetsState,
  batchSize,
  persistKey,
}: {
  main: Recipe;
  refs?: RecipeSummary[];
  toolbarPrefix?: ReactNode;
  defaultSelected?: Set<PropKey>;
  wasmBridge?: WasmBridge;
  onApplyBalancedMain?: (balanced: LightRecipe) => void;
  /** Continuous-balance toggle `[on, setOn]`, owned by the page. */
  autoBalanceState: [boolean, Dispatch<SetStateAction<boolean>>];
  /** Targets map `[targets, setTargets]`, owned by the page so other panels can read it. */
  targetsState: [TargetsMap, Dispatch<SetStateAction<TargetsMap>>];
  /** Grams the balanced recipe should total, from the recipe editor; absent keeps its total. */
  batchSize?: number;
  persistKey?: string;
}) {
  const [deltaToggle, setDeltaToggle, supportedDeltaToggles] = useDeltaToggleState(persistKey, {
    supportedDeltaToggles: OFF_BY_TOGGLES,
    defaultValue: DeltaToggle.Relative,
  });

  const {
    keyFilterState: propsFilterState,
    selectedKeysState: selectedPropsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getMixScopePropKeys,
    supportedKeyFilters: [KeyFilter.Auto, KeyFilter.Custom],
  });

  const [autoBalance, setAutoBalance] = autoBalanceState;
  const [targets, setTargets] = targetsState;

  const [priorities, setPriorities] = usePersistedState<PrioritiesMap>(
    STORAGE_KEYS.balancingPriorities,
    {},
  );

  /** The last balance failure, with the inputs it was computed for. */
  const [balanceFailure, setBalanceFailure] = useState<
    { message: string; main: Recipe; targetsKey: string } | undefined
  >(undefined);
  const orderKeys = useOrderKeys<PropKey>(groupEnabledKeys);

  /** Returns `true` when every recipe has a zero/NaN value for the given property key */
  const isPropEmpty = (propKey: PropKey) => {
    const recipes = [main, ...refs];
    if (recipes.every((r) => isRecipeEmpty(r))) return true;

    for (const recipe of recipes) {
      const propVal = getMixProperty(recipe.mixProperties, propKey);
      if (!(propVal === 0 || Number.isNaN(propVal))) {
        return false;
      }
    }
    return true;
  };

  /**
   * Auto-filter heuristic: returns all active keys from `DEFAULT_SELECTED_PROPERTIES`.
   *
   * A key is active if it has a non-zero value in any reference recipe, or any ingredient in the
   * main recipe; see {@link makeAutoHeuristicFunction}. In sync with {@link PropertiesChartView}.
   */
  const autoHeuristic = makeAutoHeuristicFunction(main, refs);

  /** Returns the list of property keys to display, based on the current filter and selection */
  const getEnabledProps = () => {
    return getEnabledKeys(
      propsFilterState[STATE_VAL],
      selectedPropsState[STATE_VAL],
      getMixScopePropKeys,
      isPropEmpty,
      autoHeuristic,
    );
  };

  /** Update one target value; clearing (`undefined`) removes the entry to keep the map sparse */
  const onTargetChange = (propKey: PropKey, val: number | undefined) => {
    setTargets((prev) => {
      const next = { ...prev };
      setOrClearTarget(next, propKey, val);
      return next;
    });
  };

  /** Set one target's balancing priority; `Normal` (the default) drops the entry to stay sparse */
  const onPriorityChange = (propKey: PropKey, priority: Priority) => {
    setPriorities((prev) => {
      const next = { ...prev };
      if (priority === Priority.Normal) {
        delete next[propKey];
      } else {
        next[propKey] = priority;
      }
      return next;
    });
  };

  /** Remove a property key from the watch list and drop its target and priority entries, if any */
  const onRemove = (propKey: PropKey) => {
    selectedPropsState[STATE_SET]((prev) => {
      const next = new Set(prev);
      next.delete(propKey);
      return next;
    });

    setTargets((prev) => {
      if (!(propKey in prev)) return prev;
      const next = { ...prev };
      delete next[propKey];
      return next;
    });

    setPriorities((prev) => {
      if (!(propKey in prev)) return prev;
      const next = { ...prev };
      delete next[propKey];
      return next;
    });
  };

  const enabledProps = getEnabledProps();
  const balanceTargets = targetsToBalanceArgs(targets, priorities, new Set(enabledProps));

  // The recipe's rows, the batch size Balance makes, and its locked rows as fractions of that size.
  const balanceInputs = wasmBridge
    ? makeBalanceInputs(main, (n) => wasmBridge.has_ingredient(n), batchSize)
    : undefined;
  const balanceLocks: BalanceLocks = balanceInputs?.locks ?? [];

  // Stable string signatures of the small target/lock arrays, for use as memo/effect deps. The
  // target key captures priority changes too, since each target carries its priority inline.
  const balanceTargetsKey = JSON.stringify(balanceTargets);
  const balanceLocksKey = JSON.stringify(balanceLocks);

  // Names of the balanceable rows (not quantities): re-triggers the auto-balance effect when an
  // ingredient is added/removed/renamed, but the balancer's quantity writes can't self-trigger.
  const balanceIngredientsKey = wasmBridge
    ? JSON.stringify(
        makeLightRecipe(main, (n) => wasmBridge.has_ingredient(n)).map(([name]) => name),
      )
    : "";

  // Validate targets live so issues surface before the user clicks Balance.
  const report = useMemo<BalancingReport | undefined>(() => {
    if (!wasmBridge || !balanceInputs || balanceTargets.length === 0) {
      return undefined;
    }

    try {
      return wasmBridge.validate_recipe_targets(
        balanceInputs.lightRecipe,
        balanceTargets,
        TARGET_FEASIBILITY_REL_TOL,
        balanceInputs.batchSize,
        balanceInputs.locks,
        balanceInputs.evaporation,
      ) as BalancingReport;
    } catch (err) {
      console.error("validate failed:", err);
      return undefined;
    }
    // The keys stand in for `balanceTargets` and `balanceInputs`, which are rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wasmBridge, main, balanceTargetsKey, balanceLocksKey, batchSize]);

  const issues = report?.issues ?? [];
  const errorCount = issues.filter((issue) => issue.severity === Severity.Error).length;
  const hasErrors = errorCount > 0;

  // Per-key issue marks for the cards: an issue may touch several keys, and a key may collect
  // several issues; error severity wins over warning on any key they share.
  const issuesByKey = useMemo(() => {
    const map: Partial<Record<PropKey, KeyIssue>> = {};
    for (const { severity, keys, message } of report?.issues ?? []) {
      for (const key of keys) {
        const existing = map[key as PropKey];
        if (existing) {
          existing.titles.push(message);
          if (severity === Severity.Error) existing.severity = Severity.Error;
        } else {
          map[key as PropKey] = { severity, titles: [message] };
        }
      }
    }
    return map;
  }, [report]);

  // A balance failure shows only while the inputs it was computed for stand,
  // so a prior failure doesn't linger once the targets or the recipe change.
  const balanceError =
    balanceFailure?.main === main && balanceFailure.targetsKey === balanceTargetsKey
      ? balanceFailure.message
      : undefined;

  // Removal only takes effect under the Custom filter (which derives its keys from the selection);
  // under Auto, the heuristic ignores the selection, so the remove button is hidden there.
  const removable = propsFilterState[STATE_VAL] === KeyFilter.Custom;

  /**
   * Balance the main recipe to the current targets, passing the result to `onApplyBalancedMain`.
   * NNLS failures (infeasible targets) surface as an inline error on the Balance button.
   *
   * The balancer makes the batch size, else the recipe's current total, directly, so its result is
   * applied as it is, and rounded once on applying.
   */
  const onBalance = () => {
    // The 'Balance' button should not be enabled if any of these conditions aren't met
    verify(wasmBridge !== undefined, "wasmBridge undefined");
    verify(onApplyBalancedMain !== undefined, "onApplyBalancedMain undefined");
    verify(balanceInputs !== undefined, "main recipe has no ingredients");
    verify(balanceTargets.length > 0, "no CompKey targets");

    try {
      const balanced = wasmBridge.balance_recipe(
        balanceInputs.lightRecipe,
        balanceTargets,
        balanceInputs.batchSize,
        balanceInputs.locks,
        balanceInputs.evaporation,
      ) as LightRecipe;

      setBalanceFailure(undefined);
      onApplyBalancedMain(balanced);
    } catch (err) {
      console.error("balance failed:", err);
      setBalanceFailure({ message: String(err), main, targetsKey: balanceTargetsKey });
    }
  };

  /** Mirror watched targets from `src` (rounded to comp value format); clear keys `src` lacks. */
  const onFillTargetsFrom = (src: RecipeSummary) => {
    setTargets((prev) => {
      const next = { ...prev };
      for (const propKey of enabledProps) {
        const srcVal = getDisplayValue(propKey, src);
        const val = isUsableNumber(srcVal) ? roundToCompositionValueFormat(srcVal) : undefined;
        setOrClearTarget(next, propKey, val);
      }
      return next;
    });
  };

  /** Clear every target value; priorities and the batch size are left untouched. */
  const onClearAllTargets = () => setTargets({});

  const balancingSupported = wasmBridge !== undefined && onApplyBalancedMain !== undefined;
  const balanceDisabled =
    !balancingSupported || !balanceInputs || balanceTargets.length === 0 || hasErrors;

  // An Effect Event, so the effect below runs this render's `onBalance` without depending on it.
  const autoBalanceNow = useEffectEvent(() => onBalance());

  // Continuous (auto) balancing: while on, re-balance on target/priority/lock/total/evap or
  // ingredient-set change. Keyed on those, not `main`, so the balancer's own quantity write can't
  // re-trigger it. `useLayoutEffect` runs before paint, avoiding a one-frame stale-delta flicker.
  useLayoutEffect(() => {
    if (!autoBalance || balanceDisabled) return;
    // Auto-balance follows inputs owned by several components, so no single handler can run it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    autoBalanceNow();
  }, [
    autoBalance,
    balanceDisabled,
    balanceTargetsKey,
    balanceLocksKey,
    balanceIngredientsKey,
    batchSize,
    main.evaporation,
  ]);

  const balanceTitle = balanceError
    ? `Balance failed: ${balanceError}`
    : hasErrors
      ? `Fix ${errorCount === 1 ? "the error" : `${errorCount} errors`} to balance`
      : balanceTargets.length === 0
        ? "Set at least one composition target to balance"
        : autoBalance
          ? "Auto-balancing is on — the recipe is continuously re-balanced"
          : "Balance the recipe to meet current targets";

  /** Toggle continuous-balance mode on/off */
  const toggleAutoBalance = () => setAutoBalance((v) => !v);

  // Auto is on but a validation error is stopping the effect — flag it so it isn't silent.
  const autoBalancePaused = autoBalance && hasErrors;

  const autoBalanceTitle = autoBalancePaused
    ? `Auto-balancing paused — fix any errors to resume`
    : autoBalance
      ? "Auto-balancing on — click to stop; a manual quantity edit or paste also stops it"
      : "Auto-balance: continuously re-balance as targets change";

  const nonEmptyRefs = refs.filter((r) => !isRecipeEmpty(r));
  const auto = propsFilterState[STATE_VAL] === KeyFilter.Auto;

  // The statuses of the watched targets, graded on the values the rows show.
  const statuses = enabledProps.flatMap((propKey) => {
    const value = roundToCompositionValueFormat(getDisplayValue(propKey, main));
    const status = targetStatus(value, targets[propKey]);
    return status ? [status] : [];
  });

  const settings = (
    <div className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1.5">
      <span className="text-secondary">Properties</span>
      <KeyFilterSelect
        supportedKeyFilters={supportedKeyFilters}
        keyFilterState={propsFilterState}
        selectedKeysState={selectedPropsState}
        getKeys={getMixScopePropKeys}
        defaultSelected={defaultSelected}
        autoHeuristic={autoHeuristic}
        key_as_med_str={prop_key_as_med_str}
        orderKeys={orderKeys}
      />
      <span className="text-secondary">Off by</span>
      <DeltaToggleSelect
        supportedDeltaToggles={supportedDeltaToggles}
        deltaToggleState={[deltaToggle, setDeltaToggle]}
      />
    </div>
  );

  const mainFillable = enabledProps.some((k) => isUsableNumber(getDisplayValue(k, main)));

  const actions = (balancingSupported || nonEmptyRefs.length > 0) && (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 pr-1.5">
      <div
        role="group"
        aria-label="Fill targets from"
        className="bg-page flex shrink-0 items-center rounded-lg p-0.5"
      >
        <span className="text-txt-sec flex items-center gap-1 pr-1 pl-1 text-xs" aria-hidden>
          <ArrowDownToLine size={COMPONENT_ACTION_ICON_SIZE - 9} />
          Fill
        </span>
        <FillButton
          mark={0}
          letter="M"
          onClick={() => onFillTargetsFrom(main)}
          disabled={enabledProps.length === 0 || !mainFillable}
          title="Fill targets for all watched properties from the current recipe"
          testId="balancing-fill-all-main"
        />
        {nonEmptyRefs.map((ref) => {
          const hasAnyFillable = enabledProps.some((k) => isUsableNumber(getDisplayValue(k, ref)));
          return (
            <FillButton
              key={ref.id}
              mark={refs.indexOf(ref) + 1}
              letter={ref.id.replace(/^Ref\s*/, "").trim() || ref.id}
              onClick={() => onFillTargetsFrom(ref)}
              disabled={enabledProps.length === 0 || !hasAnyFillable}
              title={`Fill targets for all watched properties from ${ref.id}`}
              testId={`balancing-fill-all-${ref.id}`}
            />
          );
        })}
        <span aria-hidden className="bg-brd mx-0.5 h-3.5 w-px" />
        <button
          type="button"
          className={`${FILL_BUTTON_CLASSES} text-txt-sec px-1`}
          onClick={onClearAllTargets}
          disabled={Object.keys(targets).length === 0}
          title="Clear all target values"
          aria-label="Clear all target values"
          data-testid="balancing-clear-targets"
        >
          <Eraser size={COMPONENT_ACTION_ICON_SIZE - 8} aria-hidden />
        </button>
      </div>
      {balancingSupported && (
        <BalanceButton
          onBalance={onBalance}
          disabled={balanceDisabled}
          title={balanceTitle}
          failed={balanceError !== undefined}
          autoBalance={autoBalance}
          autoBalancePaused={autoBalancePaused}
          autoBalanceTitle={autoBalanceTitle}
          onToggleAutoBalance={toggleAutoBalance}
        />
      )}
    </div>
  );

  return (
    <div id="balancing-view" className="flex h-full flex-col">
      <PanelHeader
        title="Balancing"
        toolbarPrefix={toolbarPrefix}
        settings={{ content: settings, changed: !auto || deltaToggle !== DeltaToggle.Relative }}
        trailing={actions}
      >
        {(issues.length > 0 || balanceError !== undefined) && (
          <IssuesChip label="Balancing issues" issues={issues} extraError={balanceError} />
        )}
      </PanelHeader>
      <TargetsSummary statuses={statuses} />
      <div className="min-h-0 flex-1 overflow-auto">
        <BalancingRows
          propKeys={enabledProps}
          main={main}
          refs={nonEmptyRefs}
          deltaToggle={deltaToggle}
          targets={targets}
          priorities={priorities}
          issuesByKey={issuesByKey}
          removable={removable}
          onTargetChange={onTargetChange}
          onPriorityChange={onPriorityChange}
          onRemove={onRemove}
        />
      </div>
      {enabledProps.length > 0 && <TargetLegend />}
    </div>
  );
}

/** Classes shared by the buttons in the Balancing header's fill group */
const FILL_BUTTON_CLASSES =
  "focus-visible:ring-foc flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 " +
  "text-xs font-semibold whitespace-nowrap hover:bg-surface focus-visible:ring-2 " +
  "focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40";

/**
 * A button in the Balancing header's fill group, filling every watched target from one recipe. It
 * carries the recipe's slot mark from the editor's slot toggle, solid for the recipe and a ring or
 * a dashed ring for the references, so the letter reads as the same recipe across the page.
 */
function FillButton({
  mark,
  letter,
  onClick,
  disabled,
  title,
  testId,
}: {
  /** The recipe's index among the slots, choosing its mark from {@link SLOT_MARK_CLASSES} */
  mark: number;
  letter: string;
  onClick: () => void;
  disabled: boolean;
  title: string;
  testId: string;
}) {
  return (
    <button
      type="button"
      className={`${FILL_BUTTON_CLASSES} text-txt-prim`}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      data-testid={testId}
    >
      <span
        aria-hidden
        className={`box-border size-2 shrink-0 rounded-full ${SLOT_MARK_CLASSES[mark] ?? ""}`}
      />
      {letter}
    </button>
  );
}

/** Balance's Auto half: the shape and type of `.btn-primary`, with its color set by Auto's state */
const AUTO_HALF_CLASSES =
  "flex cursor-pointer items-center gap-1 rounded-xl rounded-l-none border border-transparent " +
  "px-1.5 py-0.5 text-sm leading-tight font-semibold shadow-sm focus-visible:ring-2 " +
  "focus-visible:ring-foc focus-visible:outline-none";

/**
 * The Balancing header's one filled control: Balance, with an attached Auto half for continuous
 * balancing, a switch and repeat icon named "Auto-balance" for screen readers and its tooltip. The
 * label stays "Balance", so toggling Auto never shifts the header; the Auto half shows the state:
 * grey while off, green while on, and yellow while an error pauses it, its switch to match.
 */
function BalanceButton({
  onBalance,
  disabled,
  title,
  failed,
  autoBalance,
  autoBalancePaused,
  autoBalanceTitle,
  onToggleAutoBalance,
}: {
  onBalance: () => void;
  disabled: boolean;
  title: string;
  /** Whether the last Balance failed, outlining the button as an error */
  failed: boolean;
  autoBalance: boolean;
  autoBalancePaused: boolean;
  autoBalanceTitle: string;
  onToggleAutoBalance: () => void;
}) {
  // Auto's state colors its half: quiet grey, like the fill group, while off, so that Balance stays
  // the one filled button; green while on, yellow while paused. The switch inside confirms it.
  const state = autoBalancePaused ? "paused" : autoBalance ? "on" : "off";
  const color = { off: undefined, on: Color.GraphGreen, paused: Color.GraphYellow }[state];

  return (
    <div className="flex shrink-0">
      <button
        type="button"
        className={`btn-primary rounded-r-none px-2.5 py-0.5 ${failed ? "issue-border-error border" : ""} ${
          autoBalance ? "opacity-50" : ""
        }`}
        onClick={onBalance}
        disabled={disabled}
        title={title}
        data-testid="balancing-balance-button"
      >
        Balance
      </button>
      <button
        type="button"
        className={`${AUTO_HALF_CLASSES} ${color ? "" : "bg-page text-txt-sec hover:text-txt-prim"}`}
        style={
          color
            ? { backgroundColor: statusTintCss(color, 18), color: statusInkCss(color) }
            : undefined
        }
        onClick={onToggleAutoBalance}
        aria-pressed={autoBalance}
        aria-label={autoBalancePaused ? "Auto-balance (paused)" : "Auto-balance"}
        title={autoBalanceTitle}
        data-testid="balancing-auto-balance-toggle"
        data-paused={autoBalancePaused}
        data-state={state}
      >
        <span
          aria-hidden
          data-testid="balancing-auto-balance-track"
          data-state={state}
          className={`relative h-2.5 w-4.5 shrink-0 rounded-full ${color ? "" : "bg-txt-sec/40"}`}
          style={color ? { backgroundColor: getCssColor(color) } : undefined}
        >
          <span
            className={`absolute top-0.5 size-1.5 rounded-full bg-white transition-[left] ${
              autoBalance ? "left-2.5" : "left-0.5"
            }`}
          />
        </span>
        <RefreshCw
          size={COMPONENT_ACTION_ICON_SIZE - 6}
          aria-hidden
          data-testid="balancing-auto-balance-icon"
        />
      </button>
    </div>
  );
}
