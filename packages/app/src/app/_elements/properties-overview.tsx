"use client";

import { ReactNode } from "react";

import {
  PropKey,
  getMixProperty,
  getMixScopePropKeys,
  groupEnabledKeys,
  isPropKeyQuantity,
  prop_key_as_med_str,
  type IssueView,
  type PropRange,
} from "@workspace/sci-cream";

import { IssuesChip } from "@/app/_elements/issues-chip";
import { PanelHeader } from "@/app/_elements/panel-header";
import { ProfileEditor, type ProfileProps } from "@/app/_elements/profile-editor";
import { LabelledRangeMeter } from "@/app/_elements/labelled-range-meter";
import {
  KeyFilter,
  KeyFilterSelect,
  getEnabledKeys,
  useKeyFilterState,
} from "@/app/_elements/selects/key-filter-select";
import { useOrderKeys } from "@/lib/group-by";
import { formatCompositionValue, roundToCompositionValueFormat } from "@/lib/comp-value-format";
import { isRecipeEmpty, type RecipeSummary } from "@/lib/recipe/recipe";
import {
  STATUS_COUNT_WORDS,
  countStatuses,
  isGradableRange,
  rangeStatus,
  type RangeStatus,
} from "@/lib/sci-cream/overview";
import { profileSummary, resolveProfile } from "@/lib/sci-cream/profile";
import { leafKey } from "@/lib/storage-keys";
import { Color, getCssColor, statusInk } from "@/lib/styles/colors";
import { STATE_VAL } from "@/lib/util";

/** The ink a status word wears: its status color's, or none, for the secondary text, ungraded */
function statusTextColor(color: Color): string | undefined {
  return color === Color.GraphGray ? undefined : getCssColor(statusInk(color));
}

/** The soft fill behind a status word: its status color, faint, or none, ungraded */
function statusTint(color: Color): string | undefined {
  return color === Color.GraphGray
    ? undefined
    : `color-mix(in oklab, ${getCssColor(color)} 16%, transparent)`;
}

/** One property: its name & status, then its value beside a meter of its range, where it has one */
function OverviewRow({
  propKey,
  range,
  value,
  status,
}: {
  propKey: PropKey;
  range: PropRange | undefined;
  value: number | undefined;
  status: RangeStatus;
}) {
  const ungraded = status.color === Color.GraphGray;
  return (
    <li
      className="border-brd grid grid-cols-[5.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 border-b py-1.5 last:border-b-0"
      data-testid={`overview-row-${propKey}`}
      data-status={status.color}
    >
      <div className="col-span-2 flex items-baseline gap-2">
        <span className="text-secondary min-w-0 flex-1 truncate">
          {prop_key_as_med_str(propKey)}
        </span>
        <span
          className={`shrink-0 rounded-full px-2 text-right text-xs font-medium ${ungraded ? "text-secondary" : ""}`}
          style={{
            color: statusTextColor(status.color),
            backgroundColor: statusTint(status.color),
          }}
          data-testid={`overview-status-${propKey}`}
        >
          {status.word}
        </span>
      </div>
      <span
        className="comp-val text-lg leading-tight font-semibold"
        data-testid={`overview-value-${propKey}`}
      >
        {formatCompositionValue(value).trim() || "-"}
        {isPropKeyQuantity(propKey) && value !== undefined && (
          <span className="text-secondary ml-px text-xs font-normal">%</span>
        )}
      </span>
      {range && isGradableRange(range) && (
        // `pt-[7px]` puts the meter level with the middle of the value beside it, labels below.
        <div className="min-w-0 pt-1.75" aria-hidden>
          <LabelledRangeMeter
            range={range.acceptable}
            ideal={range.ideal ?? undefined}
            value={value}
            valueColor={getCssColor(status.color)}
            format={(v) => formatCompositionValue(v).trim()}
            testIdPrefix={`overview-${propKey}`}
          />
        </div>
      )}
    </li>
  );
}

/** How many properties sit at each status: count on a soft fill of its color, for each with any */
function StatusCounts({ statuses }: { statuses: readonly RangeStatus[] }) {
  const words = new Map(STATUS_COUNT_WORDS);
  return (
    <span className="flex flex-wrap items-center gap-1 text-xs" data-testid="overview-counts">
      {countStatuses(statuses)
        .filter(({ count }) => count > 0)
        .map(({ color, count }) => {
          const label = `${String(count)} ${words.get(color) ?? ""}`;
          return (
            <span
              key={color}
              className="comp-val min-w-5 rounded-full px-1.5 text-center font-medium"
              style={{ color: statusTextColor(color), backgroundColor: statusTint(color) }}
              data-status={color}
              title={label}
              aria-label={label}
            >
              {count}
            </span>
          );
        })}
    </span>
  );
}

/** What each status color means, at the foot of the panel */
function StatusLegend() {
  return (
    <div
      className="border-brd text-secondary flex shrink-0 flex-wrap gap-x-4 gap-y-1 border-t px-3 py-1.5 text-xs"
      data-testid="overview-legend"
    >
      {STATUS_COUNT_WORDS.map(([color, word]) => (
        <span key={color} className="flex items-center gap-1.5" data-status={color}>
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: getCssColor(color) }}
            aria-hidden
          />
          {word.charAt(0).toUpperCase() + word.slice(1)}
        </span>
      ))}
    </div>
  );
}

/** The filters the overview offers: auto, the properties the profile ranges, or a custom pick */
const OVERVIEW_KEY_FILTERS: [KeyFilter.Auto, KeyFilter.Custom] = [KeyFilter.Auto, KeyFilter.Custom];

/**
 * The main recipe's overview. Its header holds `toolbarPrefix`, such as a panel's drag handle, its
 * name, a count of the properties at each status, a chip of the issues composing the profile's
 * ranges, where there are any, and a gear opening which properties to show: on auto those the
 * profile gives a range, in the profile's order. Under it, the profile the recipe is graded against
 * folds down to a summary. Then a row for each property, with its value, its status and a meter of
 * its range; a property picked without a range shows its value alone, ungraded.
 *
 * `persistKey` roots where it remembers its property filter and whether its profile is folded.
 */
export function PropertiesOverviewView({
  profile,
  issues,
  main,
  ranges,
  toolbarPrefix,
  persistKey,
}: {
  profile: ProfileProps;
  issues: readonly IssueView[];
  main: RecipeSummary;
  ranges: ReadonlyMap<PropKey, PropRange>;
  toolbarPrefix?: ReactNode;
  persistKey?: string;
}) {
  const ranged = (key: PropKey) => ranges.has(key);
  const orderKeys = useOrderKeys<PropKey>(groupEnabledKeys);
  const { keyFilterState, selectedKeysState, supportedKeyFilters } = useKeyFilterState(persistKey, {
    defaultSelected: new Set(ranges.keys()),
    getKeys: getMixScopePropKeys,
    supportedKeyFilters: OVERVIEW_KEY_FILTERS,
  });
  const auto = keyFilterState[STATE_VAL] === KeyFilter.Auto;
  const keys = auto
    ? [...ranges.keys()]
    : getEnabledKeys(
        KeyFilter.Custom,
        selectedKeysState[STATE_VAL],
        getMixScopePropKeys,
        () => false,
      );

  const empty = isRecipeEmpty(main);

  // Values are already % of the mix; grade them rounded, as the row shows and watchers do.
  const rows = empty
    ? []
    : keys.map((propKey) => {
        const range = ranges.get(propKey);
        const value = roundToCompositionValueFormat(getMixProperty(main.mixProperties, propKey));
        return { propKey, range, value, status: rangeStatus(value, range) };
      });

  const [setting] = profile.settingState;

  const settings = (
    <div className="flex items-center gap-2">
      <span className="text-secondary">Properties</span>
      <KeyFilterSelect
        supportedKeyFilters={supportedKeyFilters}
        keyFilterState={keyFilterState}
        selectedKeysState={selectedKeysState}
        getKeys={getMixScopePropKeys}
        defaultSelected={new Set(ranges.keys())}
        autoHeuristic={ranged}
        key_as_med_str={prop_key_as_med_str}
        orderKeys={orderKeys}
      />
    </div>
  );

  return (
    <div id="properties-overview-view" className="flex h-full flex-col">
      <PanelHeader
        title="Overview"
        toolbarPrefix={toolbarPrefix}
        trailing={issues.length > 0 && <IssuesChip label="Profile issues" issues={issues} />}
        settings={{ content: settings, changed: !auto }}
        fold={{
          label: "Profile",
          summary: profileSummary(resolveProfile(setting, profile.detected)),
          persistKey: leafKey(persistKey, "profile-open"),
          content: <ProfileEditor {...profile} />,
        }}
      >
        {rows.length > 0 && <StatusCounts statuses={rows.map((row) => row.status)} />}
      </PanelHeader>
      {empty || rows.length === 0 ? (
        <p className="text-secondary px-3 py-2 text-sm" data-testid="overview-empty">
          {empty
            ? "Add ingredients to the recipe to see where it sits in the profile's ranges."
            : "Pick properties to show in the settings."}
        </p>
      ) : (
        <ul
          className="min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-1.5 text-sm"
          data-testid="overview-rows"
        >
          {rows.map((row) => (
            <OverviewRow key={row.propKey} {...row} />
          ))}
        </ul>
      )}
      {!empty && rows.length > 0 && <StatusLegend />}
    </div>
  );
}
