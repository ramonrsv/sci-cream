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
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Columns2,
  Eraser,
  RefreshCw,
  Ruler,
  Target,
  X,
} from "lucide-react";

import {
  Recipe,
  RecipeSummary,
  isRecipeEmpty,
  makeBalanceLocks,
  makeLightRecipe,
  recipeHasIngredients,
} from "@/lib/recipe/recipe";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";
import { QtyToggle } from "@/app/_elements/selects/qty-toggle-select";
import { useOrderKeys } from "@/lib/group-by";
import {
  applyQtyToggle,
  formatCompositionValue,
  roundToCompositionValueFormat,
  compositionFormatStep,
  TARGET_FEASIBILITY_REL_TOL,
} from "@/lib/comp-value-format";
import { DEFAULT_SELECTED_PROPERTIES, makeAutoHeuristicFunction } from "@/lib/sci-cream/sci-cream";
import { RangeMeter } from "@/app/_elements/range-meter";
import { Color, getCssColor, getTargetColor, NO_RANGE_GRAY_ALPHA } from "@/lib/styles/colors";
import {
  ColorMode,
  ColorModeSelect,
  resolveStatusColor,
  useColorModeState,
} from "@/app/_elements/selects/color-toggle-select";
import { leafKey, STORAGE_KEYS } from "@/lib/storage-keys";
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
  prop_key_as_short_str,
  Priority,
  BalancingReport,
  Severity,
  type LightRecipe,
  type BalanceTargets,
  type BalanceLocks,
  type Bounds,
  type PropRange,
} from "@workspace/sci-cream";

import { IssuesChip } from "@/app/_elements/issues-chip";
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
/** Opacity for the reference value rows, de-emphasized relative to the main value above them. */
const REF_ROW_OPACITY = 0.8;

/** Alpha percent for the delta chip's tinted background — the graded color, subtle behind text. */
const DELTA_TINT_PERCENT = 25;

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

/** How a target delta should display: a direction arrow (▲ up / ▼ down) and a formatted magnitude */
type DeltaDisplay = { arrow: string; magnitude: string };

/** Compute the delta to a target value and format it for display */
function computeTargetDeltaAndFormat(
  main: number | undefined,
  target: number | undefined,
  isRelative: boolean,
): DeltaDisplay | undefined {
  if (!isUsableNumber(main) || !isUsableNumber(target)) return undefined;

  const delta = isRelative
    ? target === 0
      ? NaN
      : ((target - main) / target) * 100
    : target - main;

  return {
    arrow: Number.isNaN(delta) ? "" : delta < 0 ? "▲" : "▼",
    magnitude: formatCompositionValue(Math.abs(delta), false, isRelative ? 1 : 2).trim(),
  };
}

/**
 * Format an acceptable `{ min, max }` range as `[min, max]`.
 *
 * Bracket + comma notation chosen over a dash separator so it remains unambiguous when one or
 * both bounds are negative (e.g. `[-18, -10]` vs the ambiguous `-18 – -10`).
 */
function formatRange(range: { min: number; max: number }): string {
  return `[${formatCompositionValue(range.min).trim()}, ${formatCompositionValue(range.max).trim()}]`;
}

/** A range meter's title: its acceptable range, and its ideal band where it has one */
function meterTitle(acceptable: Bounds, ideal: Bounds | undefined): string {
  const title = `Acceptable range ${formatRange(acceptable)}`;
  return ideal ? `${title}, ideal ${formatRange(ideal)}` : title;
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
 * Per-key issue summary attached to a `WatcherCard`: its severity and the message(s) to show.
 * When multiple issues are present for a key, error severity takes precedence over warning.
 */
export interface KeyIssue {
  severity: Severity;
  titles: string[];
}

/**
 * Bare presentational card for a single watched `PropKey`.
 *
 * Shows the main recipe value (large), the acceptable range, a user-fillable target row with a
 * click-to-cycle balancing-priority marker ({@link PriorityMarker}, defaulting to
 * {@link Priority.Normal}), and per-reference value + delta rows below it (each with an import
 * button). The header background is color-coded by where the main value sits within the acceptable
 * range; absent range or invalid value renders a neutral header. The target delta is an uncolored
 * direction triangle (▲/▼) + magnitude, or a green check when the target is met (delta ≈ 0).
 *
 * The remove (✕) button is shown only when `removable` (default `true`); callers hide it where
 * removal has no effect — e.g. under the `Auto` key filter, which derives its key set from a
 * heuristic and ignores the user selection, so removing a key would not hide the card.
 *
 * When `issue` is set, the card is outlined (red for an error, amber for a warning) and a matching
 * icon appears in the header, its tooltip carrying the issue message(s).
 *
 * Toolbar/grid chrome and state ownership belong to the caller; this is pure props in, JSX out.
 */
export function WatcherCard({
  propKey,
  range,
  main,
  refs = [],
  deltaToggle,
  colorMode = ColorMode.Auto,
  target,
  priority = Priority.Normal,
  issue,
  removable = true,
  showRange = true,
  showTarget = true,
  showRefs = true,
  onTargetChange,
  onPriorityChange,
  onRemove,
}: {
  propKey: PropKey;
  range: PropRange | undefined;
  main: RecipeSummary;
  refs?: RecipeSummary[];
  deltaToggle: DeltaToggle;
  colorMode?: ColorMode;
  target: number | undefined;
  priority?: Priority;
  issue?: KeyIssue;
  removable?: boolean;
  showRange?: boolean;
  showTarget?: boolean;
  showRefs?: boolean;
  onTargetChange: (val: number | undefined) => void;
  onPriorityChange: (priority: Priority) => void;
  onRemove: () => void;
}) {
  const acceptable = range?.acceptable;
  const ideal = range?.ideal ?? undefined;
  const mainVal = getDisplayValue(propKey, main);

  // Compare against the rounded value, so the card grades what the user reads off it.
  const mainRound = roundToCompositionValueFormat(mainVal);

  const colorInputVals = { range, value: mainRound, target };
  // The rail follows the chosen `colorMode`; the meter marker always tracks range position.
  const railColor: Color = resolveStatusColor(colorMode, colorInputVals);
  const markerColor: Color = resolveStatusColor(ColorMode.Range, colorInputVals);

  // The delta always grades by target proximity (the check's continuous extension).
  const deltaColor: Color | undefined =
    isUsableNumber(mainRound) && isUsableNumber(target) && target !== 0
      ? getTargetColor(mainRound, target)
      : undefined;

  const targetStep = getTargetStep(target, mainRound);

  const targetDelta = computeTargetDeltaAndFormat(
    mainRound,
    target,
    deltaToggle === DeltaToggle.Relative,
  );
  const targetMet = targetDelta?.magnitude === "0";

  const meterRange = acceptable && acceptable.max > acceptable.min ? acceptable : undefined;
  const nonEmptyRefs = refs.filter((ref) => !isRecipeEmpty(ref));

  const issueBorderClass = issue ? ISSUE_CLASSES[issue.severity].card : "";
  const issueTextClass = issue ? ISSUE_CLASSES[issue.severity].text : "";

  return (
    <div
      className={`data-card-flat flex flex-col text-sm ${issueBorderClass}`}
      data-testid={`watcher-card-${String(propKey)}`}
      data-prop-key={String(propKey)}
    >
      {/* Slim status rail: at-a-glance status, color-coded by the chosen `colorMode`. */}
      <div
        className="h-1.5 w-full"
        style={{
          backgroundColor: getCssColor(railColor),
          opacity: railColor === Color.GraphGray ? NO_RANGE_GRAY_ALPHA : undefined,
        }}
        aria-hidden
      />

      {/* Header: priority toggle + property name (left), issue icon + remove button (right). */}
      <div className="flex items-center justify-between px-1.5 pt-1 pb-0.5">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            className="action-button -mr-0.75 -ml-1 flex h-5 w-5 shrink-0 items-center justify-center p-0"
            onClick={() => onPriorityChange(nextPriority(priority))}
            title={`Balancing priority: ${priority} (click to change)`}
            aria-label={`Balancing priority: ${priority}`}
            data-priority={priority}
            data-testid={`watcher-card-${String(propKey)}-priority`}
          >
            <PriorityMarker priority={priority} />
          </button>
          <span
            title={prop_key_as_short_str(propKey)}
            className="text-secondary truncate text-xs font-medium tracking-wide uppercase"
          >
            {prop_key_as_short_str(propKey)}
          </span>
        </div>
        <div className="mx-1 flex shrink-0 items-center gap-0.5">
          {issue && (
            <span
              className={`flex items-center ${issueTextClass}`}
              title={issue.titles.join("\n")}
              data-testid={`watcher-card-${String(propKey)}-issue`}
              data-severity={issue.severity}
            >
              {issue.severity === Severity.Error ? (
                <AlertCircle size={COMPONENT_ACTION_ICON_SIZE - 5} />
              ) : (
                <AlertTriangle size={COMPONENT_ACTION_ICON_SIZE - 5} />
              )}
            </span>
          )}
          {showTarget && target !== undefined && (
            <button
              className="action-button px-0.5 py-0"
              onClick={() => onTargetChange(undefined)}
              title="Clear target"
              data-testid={`watcher-card-${String(propKey)}-clear-target`}
            >
              <Eraser size={COMPONENT_ACTION_ICON_SIZE - 5} />
            </button>
          )}
          {removable && (
            <button
              className="action-button -mr-1.5 px-0.5 py-0"
              onClick={onRemove}
              title="Remove from watchers"
              data-testid={`watcher-card-${String(propKey)}-remove`}
            >
              <X size={COMPONENT_ACTION_ICON_SIZE - 5} />
            </button>
          )}
        </div>
      </div>

      {/* Body fills the card height (cards in a grid row are stretched equal) so the refs can
          be pinned to the bottom and line up across cards with and without a range meter. */}
      <div className="flex flex-1 flex-col gap-1 px-1.5 pb-1.5">
        {/* Fixed-width pieces keep the row layout identical on every card, full or empty. */}
        <div className="flex items-center justify-evenly">
          <span className="comp-val -ml-2 w-14 text-lg leading-none" title="Current value">
            {/* Placeholder whitespace keeps empty cards the same height. */}
            {formatCompositionValue(mainVal).trim() || "\u00A0"}
          </span>
          {showTarget && (
            <div className="flex items-center gap-0.5" title="Target value">
              <input
                type="number"
                step={targetStep}
                className={`boxed-input comp-val my-1 w-14 px-0.5 py-0`}
                value={target ?? ""}
                placeholder={"—"}
                onChange={(e) => onTargetChange(parseInputTarget(e))}
                data-testid={`watcher-card-${String(propKey)}-target`}
              />
              {/* Reserve the delta slot so the input doesn't shift as the target changes. */}
              {deltaToggle !== DeltaToggle.Off && (
                <span
                  className={`comp-val text-secondary -mr-3 w-9 text-[11px]`}
                  title={targetMet ? "Target met" : "Delta from current to target"}
                  data-testid={`watcher-card-${String(propKey)}-target-delta`}
                >
                  {targetDelta &&
                    (targetMet ? (
                      <Check
                        size={COMPONENT_ACTION_ICON_SIZE - 5}
                        className="inline align-text-bottom"
                        style={{ color: getCssColor(Color.GraphGreen) }}
                        aria-label="Target met"
                        data-testid={`watcher-card-${String(propKey)}-target-met`}
                      />
                    ) : (
                      // Graded target proximity as a subtle tint; no tint when there's no target.
                      <span
                        className="inline-block rounded px-1"
                        data-testid={`watcher-card-${String(propKey)}-delta-chip`}
                        style={
                          deltaColor
                            ? {
                                backgroundColor: `color-mix(in srgb, ${getCssColor(
                                  deltaColor,
                                )} ${DELTA_TINT_PERCENT}%, transparent)`,
                              }
                            : undefined
                        }
                      >
                        {/* Arrow sized in `em` so it scales with the digits but stays smaller. */}
                        <span className="mr-px text-[0.7em]">{targetDelta.arrow}</span>
                        {`${targetDelta.magnitude}${deltaToggle === DeltaToggle.Relative ? "%" : ""}`}
                      </span>
                    ))}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Range meter (signature): acceptable and ideal bands, marker, target/reference ticks */}
        {showRange && meterRange && (
          <div
            className="flex items-center gap-1"
            aria-hidden
            title={meterTitle(meterRange, ideal)}
          >
            <span className="text-secondary text-[10px] leading-none">
              {formatCompositionValue(meterRange.min).trim()}
            </span>
            {/* Marker and ref ticks share one scale, so both take the rounded display value. */}
            <RangeMeter
              range={meterRange}
              ideal={ideal}
              value={mainRound}
              valueColor={getCssColor(markerColor)}
              refs={
                showRefs
                  ? nonEmptyRefs.flatMap((ref) => {
                      const refValue = roundToCompositionValueFormat(getDisplayValue(propKey, ref));
                      return isUsableNumber(refValue) ? [{ key: ref.id, value: refValue }] : [];
                    })
                  : []
              }
              target={showTarget ? target : undefined}
              testIdPrefix={`watcher-card-${String(propKey)}`}
            />
            <span className="text-secondary text-[10px] leading-none">
              {formatCompositionValue(meterRange.max).trim()}
            </span>
          </div>
        )}

        {/* Reference values side by side: each letter doubles as a fill-target button. `mt-auto`
            pins it to the bottom of the card so refs line up across cards (meter or not). */}
        {showRefs && nonEmptyRefs.length > 0 && (
          <div className="mt-auto grid grid-cols-2 gap-x-0 gap-y-0.5">
            {refs.map((ref) => {
              // A cell per ref keeps the layout stable; hidden when it lacks the key.
              const refValue = getDisplayValue(propKey, ref);
              const refHasValue = isUsableNumber(refValue);
              const refLetter = ref.id.replace(/^Ref\s*/, "").trim() || ref.id;

              return (
                <div
                  key={ref.id}
                  className="flex items-center justify-center gap-1"
                  style={{
                    opacity: REF_ROW_OPACITY,
                    visibility: refHasValue ? "visible" : "hidden",
                  }}
                  title={`${ref.id} value`}
                  data-testid={`watcher-card-${String(propKey)}-ref-${ref.id}`}
                  aria-hidden={!refHasValue}
                >
                  <button
                    className="action-button flex items-center px-0.5"
                    onClick={() => onTargetChange(roundToCompositionValueFormat(refValue!))}
                    title={`Fill target from ${ref.id}`}
                    data-testid={`watcher-card-${String(propKey)}-fill-${ref.id}`}
                    style={{ visibility: refHasValue ? "visible" : "hidden" }}
                  >
                    <ArrowUp size={COMPONENT_ACTION_ICON_SIZE - 10} />
                    <span className="pt-0.5 text-[11px] font-semibold">{refLetter}</span>
                  </button>
                  <span className="comp-val">{formatCompositionValue(refValue).trim()}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Bare grid of {@link WatcherCard}s, laid out via CSS auto-fill so the cards reflow to fill the
 * available width. Caller controls which property keys are shown, their `ranges`, the target and
 * priority maps, the per-key validation issues (`issuesByKey`), and the per-card change/remove
 * handlers. `removable` (default `true`) is forwarded to every card to toggle its remove button.
 */
export function WatchersGrid({
  propKeys,
  ranges,
  main,
  refs = [],
  deltaToggle,
  colorMode = ColorMode.Auto,
  targets,
  priorities,
  issuesByKey = {},
  removable = true,
  showRange = true,
  showTarget = true,
  showRefs = true,
  onTargetChange,
  onPriorityChange,
  onRemove,
}: {
  propKeys: PropKey[];
  ranges: ReadonlyMap<PropKey, PropRange>;
  main: RecipeSummary;
  refs?: RecipeSummary[];
  deltaToggle: DeltaToggle;
  colorMode?: ColorMode;
  targets: TargetsMap;
  priorities: PrioritiesMap;
  issuesByKey?: Partial<Record<PropKey, KeyIssue>>;
  removable?: boolean;
  showRange?: boolean;
  showTarget?: boolean;
  showRefs?: boolean;
  onTargetChange: (propKey: PropKey, val: number | undefined) => void;
  onPriorityChange: (propKey: PropKey, priority: Priority) => void;
  onRemove: (propKey: PropKey) => void;
}) {
  return (
    <div
      className="border-brd grid overflow-hidden border-t border-l *:-mt-px *:-ml-px"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" }}
    >
      {propKeys.map((propKey) => (
        <WatcherCard
          key={String(propKey)}
          propKey={propKey}
          range={ranges.get(propKey)}
          main={main}
          refs={refs}
          deltaToggle={deltaToggle}
          colorMode={colorMode}
          target={targets[propKey]}
          priority={priorities[propKey] ?? Priority.Normal}
          issue={issuesByKey[propKey]}
          removable={removable}
          showRange={showRange}
          showTarget={showTarget}
          showRefs={showRefs}
          onTargetChange={(val) => onTargetChange(propKey, val)}
          onPriorityChange={(priority) => onPriorityChange(propKey, priority)}
          onRemove={() => onRemove(propKey)}
        />
      ))}
    </div>
  );
}

/**
 * Watchers grid with an attached toolbar (`KeyFilterSelect`) that owns toolbar, target, and
 * per-target priority state. Targets can instead be caller-owned via `targetsState` (the
 * calculator page threads them here and to the properties chart); call also persists them.
 *
 * Selection, targets (when not caller-owned), and priorities are persisted to `localStorage` on
 * every change; on mount, initial values are hydrated from storage when present (else default).
 *
 * `toolbarPrefix` is rendered inside the toolbar's flex row before the controls; used by the panel
 * wrapper to inject a drag handle without breaking the toolbar layout.
 *
 * The toolbar's right-side action group has a total-amount input (optional target total the
 * balancer sizes to), an Auto toggle (continuous balancing via `autoBalanceState`), a Balance
 * button (runs the WASM balancer, then calls `onApplyBalancedMain`), and a Fill-from-Ref button per
 * non-empty reference. These need a `wasmBridge`, so bare renders stay read-only.
 *
 * When a `wasmBridge` is present, targets are validated live via `validate_recipe_targets`: a
 * {@link IssuesChip} in the toolbar summarizes any errors and warnings (its popover lists
 * the messages), the affected cards are marked, and the Balance button is disabled while any error
 * stands (warnings are advisory).
 */
export function WatchersView({
  main,
  refs = [],
  ranges,
  toolbarPrefix,
  defaultSelected = DEFAULT_SELECTED_PROPERTIES,
  wasmBridge,
  onApplyBalancedMain,
  autoBalanceState,
  targetsState,
  persistKey,
}: {
  main: Recipe;
  refs?: RecipeSummary[];
  /** The range of each key the main recipe's profile grades */
  ranges: ReadonlyMap<PropKey, PropRange>;
  toolbarPrefix?: ReactNode;
  defaultSelected?: Set<PropKey>;
  wasmBridge?: WasmBridge;
  onApplyBalancedMain?: (balanced: LightRecipe) => void;
  /** Continuous-balance toggle `[on, setOn]`, caller-owned; absent renders never auto-balance. */
  autoBalanceState?: [boolean, Dispatch<SetStateAction<boolean>>];
  /** Targets map `[targets, setTargets]`, caller-owned; absent uses local persisted state. */
  targetsState?: [TargetsMap, Dispatch<SetStateAction<TargetsMap>>];
  persistKey?: string;
}) {
  const [deltaToggle, setDeltaToggle, supportedDeltaToggles] = useDeltaToggleState(persistKey, {
    defaultValue: DeltaToggle.Absolute,
  });
  const [colorMode, setColorMode, supportedColorModes] = useColorModeState(persistKey);

  const {
    keyFilterState: propsFilterState,
    selectedKeysState: selectedPropsState,
    supportedKeyFilters,
  } = useKeyFilterState(persistKey, {
    defaultSelected,
    getKeys: getMixScopePropKeys,
    supportedKeyFilters: [KeyFilter.Auto, KeyFilter.Custom],
  });

  const [showRange, setShowRange] = usePersistedState(
    leafKey(persistKey, STORAGE_KEYS.watcherShowRange),
    true,
  );
  const [showTarget, setShowTarget] = usePersistedState(
    leafKey(persistKey, STORAGE_KEYS.watcherShowTarget),
    true,
  );
  const [showRefs, setShowRefs] = usePersistedState(
    leafKey(persistKey, STORAGE_KEYS.watcherShowRefs),
    true,
  );

  const [pinnedTotal, setPinnedTotal] = usePersistedState<number | undefined>(
    STORAGE_KEYS.watcherTotal,
    undefined,
  );
  const [autoBalance, setAutoBalance] = autoBalanceState ?? [false, undefined];

  // Targets can be caller-owned via `targetState`, else they are persisted locally as a fallback.
  const localTargetsState = usePersistedState<TargetsMap>(
    targetsState === undefined ? STORAGE_KEYS.watcherTargets : undefined,
    {},
  );
  const [targets, setTargets] = targetsState ?? localTargetsState;

  const [priorities, setPriorities] = usePersistedState<PrioritiesMap>(
    STORAGE_KEYS.watcherPriorities,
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

  // Rows pinned in the editor: held fixed while the rest balance around them. Derived from `main`.
  const balanceLocks: BalanceLocks = wasmBridge
    ? makeBalanceLocks(main, (n) => wasmBridge.has_ingredient(n))
    : [];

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
    if (!wasmBridge || !recipeHasIngredients(main) || balanceTargets.length === 0) {
      return undefined;
    }

    try {
      const lightRecipe = makeLightRecipe(main, (n) => wasmBridge.has_ingredient(n));
      return wasmBridge.validate_recipe_targets(
        lightRecipe,
        balanceTargets,
        TARGET_FEASIBILITY_REL_TOL,
        balanceLocks,
        main.evaporation,
      ) as BalancingReport;
    } catch (err) {
      console.error("validate failed:", err);
      return undefined;
    }
    // The keys stand in for `balanceTargets` and `balanceLocks`, which are rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wasmBridge, main, balanceTargetsKey, balanceLocksKey]);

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
   */
  const onBalance = () => {
    // The 'Balance' button should not be enabled if any of these conditions aren't met
    verify(wasmBridge !== undefined, "wasmBridge undefined");
    verify(onApplyBalancedMain !== undefined, "onApplyBalancedMain undefined");
    verify(recipeHasIngredients(main), "main recipe has no ingredients");
    verify(balanceTargets.length > 0, "no CompKey targets");

    try {
      const lightRecipe = makeLightRecipe(main, (n) => wasmBridge.has_ingredient(n));

      const balanced = wasmBridge.balance_recipe(
        lightRecipe,
        balanceTargets,
        pinnedTotal,
        balanceLocks,
        main.evaporation,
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

  /** Clear every target value; priorities and the pinned total are left untouched. */
  const onClearAllTargets = () => setTargets({});

  const balancingSupported = wasmBridge !== undefined && onApplyBalancedMain !== undefined;
  const balanceDisabled =
    !balancingSupported || !recipeHasIngredients(main) || balanceTargets.length === 0 || hasErrors;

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
    pinnedTotal,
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

  /** Toggle continuous-balance mode on/off (no-op when the caller supplied no state) */
  const toggleAutoBalance = () => setAutoBalance?.((v) => !v);

  // Auto is on but a validation error is stopping the effect — flag it so it isn't silent.
  const autoBalancePaused = autoBalance && hasErrors;

  const autoBalanceTitle = autoBalancePaused
    ? `Auto-balancing paused — fix any errors to resume`
    : autoBalance
      ? "Auto-balancing on — click to stop; a manual quantity edit or paste also stops it"
      : "Auto-balance: continuously re-balance as targets change";

  const nonEmptyRefs = refs.filter((r) => !isRecipeEmpty(r));

  return (
    <div className="flex h-full flex-col">
      <div className="toolbar">
        {toolbarPrefix}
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
        <DeltaToggleSelect
          supportedDeltaToggles={supportedDeltaToggles}
          deltaToggleState={[deltaToggle, setDeltaToggle]}
        />
        <ColorModeSelect
          supportedModes={supportedColorModes}
          colorModeState={[colorMode, setColorMode]}
        />
        {/* Display-region toggles: range meter, target column, reference values. */}
        <div className="flex items-center gap-0.5">
          <button
            className={`action-button flex items-center px-1 py-0.5 ${showRange ? "" : "opacity-60"}`}
            onClick={() => setShowRange((v) => !v)}
            aria-pressed={showRange}
            title={`${showRange ? "Hide" : "Show"} the range meter`}
            data-testid="watchers-toggle-range"
          >
            <Ruler size={COMPONENT_ACTION_ICON_SIZE - 6} />
          </button>
          <button
            className={`action-button flex items-center px-1 py-0.5 ${showTarget ? "" : "opacity-60"}`}
            onClick={() => setShowTarget((v) => !v)}
            aria-pressed={showTarget}
            title={`${showTarget ? "Hide" : "Show"} the target column`}
            data-testid="watchers-toggle-target"
          >
            <Target size={COMPONENT_ACTION_ICON_SIZE - 6} />
          </button>
          <button
            className={`action-button flex items-center px-1 py-0.5 ${showRefs ? "" : "opacity-60"}`}
            onClick={() => setShowRefs((v) => !v)}
            aria-pressed={showRefs}
            title={`${showRefs ? "Hide" : "Show"} reference values`}
            data-testid="watchers-toggle-refs"
          >
            <Columns2 size={COMPONENT_ACTION_ICON_SIZE - 6} />
          </button>
        </div>
        {(balancingSupported || nonEmptyRefs.length > 0) && (
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1 pr-1.5">
            {/* Issues cluster */}
            {(issues.length > 0 || balanceError !== undefined) && (
              <IssuesChip label="Balancing issues" issues={issues} extraError={balanceError} />
            )}
            {/* Fill-targets cluster: fill targets from ref (A/B), from current (M), or clear */}
            <div className="flex items-center">
              <button
                className="action-button flex items-center px-1"
                onClick={() => onFillTargetsFrom(main)}
                disabled={
                  enabledProps.length === 0 ||
                  !enabledProps.some((k) => isUsableNumber(getDisplayValue(k, main)))
                }
                title="Fill targets for all watched properties from the current recipe"
                data-testid="watchers-fill-all-main"
              >
                <ArrowDown size={COMPONENT_ACTION_ICON_SIZE - 8} />
                <span className="pr-0.5 text-sm font-semibold">M</span>
              </button>
              {nonEmptyRefs.map((ref) => {
                const letter = ref.id.replace(/^Ref\s*/, "").trim() || ref.id;
                const hasAnyFillable = enabledProps.some((k) =>
                  isUsableNumber(getDisplayValue(k, ref)),
                );
                return (
                  <button
                    key={ref.id}
                    className="action-button flex items-center px-1"
                    onClick={() => onFillTargetsFrom(ref)}
                    disabled={enabledProps.length === 0 || !hasAnyFillable}
                    title={`Fill targets for all watched properties from ${ref.id}`}
                    data-testid={`watchers-fill-all-${ref.id}`}
                  >
                    <ArrowDown size={COMPONENT_ACTION_ICON_SIZE - 8} />
                    <span className="pr-0.5 text-sm font-semibold">{letter}</span>
                  </button>
                );
              })}
              <button
                className="action-button flex items-center px-1"
                onClick={onClearAllTargets}
                disabled={Object.keys(targets).length === 0}
                title="Clear all target values"
                data-testid="watchers-clear-targets"
              >
                <Eraser size={COMPONENT_ACTION_ICON_SIZE - 5} />
              </button>
            </div>
            {balancingSupported && (
              <>
                {/* Total cluster */}
                <div className="flex items-center gap-0.5" title="Target batch amount in grams">
                  <span className="text-secondary ml-1 text-xs font-medium tracking-wide whitespace-nowrap uppercase">
                    Total (g)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    className="boxed-input comp-val my-1 ml-0.5 w-14 px-0.5 py-0 text-sm"
                    value={pinnedTotal ?? ""}
                    placeholder={"—"}
                    onChange={(e) => setPinnedTotal(parseInputTarget(e))}
                    aria-label="Total batch amount in grams"
                    data-testid="watchers-total-input"
                  />
                </div>
                {/* Auto-balance toggle + Balance cluster */}
                <div className="flex items-center gap-1">
                  {/* Auto-balance (continuous) toggle */}
                  {setAutoBalance !== undefined && (
                    <button
                      className={`flex items-center gap-0.5 px-1 py-0.5 ${
                        autoBalance ? "btn-primary" : "action-button"
                      } ${autoBalancePaused ? "opacity-50" : ""}`}
                      onClick={toggleAutoBalance}
                      aria-pressed={autoBalance}
                      title={autoBalanceTitle}
                      data-testid="watchers-auto-balance-toggle"
                      data-paused={autoBalancePaused}
                    >
                      <RefreshCw size={COMPONENT_ACTION_ICON_SIZE - 6} />
                    </button>
                  )}
                  {/* Balance button */}
                  <button
                    className={`btn-primary px-2 py-0.5 ${
                      balanceError ? "issue-border-error border" : ""
                    } ${autoBalance ? "opacity-50" : ""}`}
                    onClick={onBalance}
                    disabled={balanceDisabled}
                    title={balanceTitle}
                    data-testid="watchers-balance-button"
                  >
                    Balance
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <WatchersGrid
          propKeys={enabledProps}
          ranges={ranges}
          main={main}
          refs={refs}
          deltaToggle={deltaToggle}
          targets={targets}
          priorities={priorities}
          issuesByKey={issuesByKey}
          colorMode={colorMode}
          removable={removable}
          showRange={showRange}
          showTarget={showTarget}
          showRefs={showRefs}
          onTargetChange={onTargetChange}
          onPriorityChange={onPriorityChange}
          onRemove={onRemove}
        />
      </div>
    </div>
  );
}
