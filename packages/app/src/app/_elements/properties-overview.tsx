"use client";

import { ReactNode } from "react";

import {
  CurveKey,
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
import {
  ProfileEditor,
  RecipeProfile,
  isFixedProfile,
  type OverviewProfile,
} from "@/app/_elements/profile-editor";
import { HardnessZones } from "@/app/_elements/hardness-zones";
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
  hardnessReadingTemp,
  isGradableRange,
  rangeStatus,
  type RangeStatus,
} from "@/lib/sci-cream/overview";
import { profileSummary, resolveProfile } from "@/lib/sci-cream/profile";
import { leafKey } from "@/lib/storage-keys";
import { Color, getCssColor, statusInkCss, statusTintCss } from "@/lib/styles/colors";
import { STATE_VAL } from "@/lib/util";

/**
 * One property as a tile: its name and short status on top, then its value in a column of its own
 * beside a meter of its range, where it has one. Off its ideal, the tile takes a faint tint of its
 * status color and the value its ink; the status in full shows in the tile's tooltip.
 */
function OverviewTile({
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
  const quiet = ungraded || status.color === Color.GraphGreen;
  const name = prop_key_as_med_str(propKey);
  const weight = quiet ? `font-medium ${ungraded ? "text-secondary" : ""}` : "font-semibold";
  return (
    <li
      className="bg-page min-w-0 rounded-lg px-2.25 pt-1.5 pb-1"
      style={
        quiet
          ? undefined
          : { backgroundColor: statusTintCss(status.color, 10, "var(--color-page)") }
      }
      title={`${name}: ${status.word}`}
      data-testid={`overview-row-${propKey}`}
      data-status={status.color}
    >
      <div className="flex items-baseline gap-1.5">
        <span className="text-secondary min-w-0 flex-1 truncate text-xs">{name}</span>
        <span
          className={`flex shrink-0 items-center gap-1 text-[11px] whitespace-nowrap ${weight}`}
          style={{ color: statusInkCss(status.color) }}
          data-testid={`overview-status-${propKey}`}
        >
          {status.color === Color.GraphGreen && (
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: getCssColor(status.color) }}
              aria-hidden
            />
          )}
          {status.short}
        </span>
      </div>
      <div className="flex items-start gap-2">
        <span
          className="comp-val min-w-15 shrink-0 text-left text-base leading-tight font-semibold whitespace-nowrap"
          style={{ color: quiet ? undefined : statusInkCss(status.color) }}
          data-testid={`overview-value-${propKey}`}
        >
          {formatCompositionValue(value).trim() || "-"}
          {isPropKeyQuantity(propKey) && value !== undefined && (
            <span className="text-secondary ml-px text-xs font-normal">%</span>
          )}
        </span>
        {range && isGradableRange(range) && (
          // `pt-1.5` puts the meter level with the middle of the value beside it, labels below.
          <div className="min-w-0 flex-1 pt-1.5" aria-hidden>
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
      </div>
    </li>
  );
}

/**
 * How many properties sit at each status, in a row of their own under the header: each count and
 * its short word on a soft fill of its color, for each status with any, its meaning in a tooltip
 */
function StatusCounts({ statuses }: { statuses: readonly RangeStatus[] }) {
  const words = new Map(
    STATUS_COUNT_WORDS.map(([color, word, meaning]) => [color, { word, meaning }]),
  );
  return (
    <div
      role="status"
      aria-label="Status counts"
      className="flex shrink-0 flex-wrap items-center gap-1 px-3 pt-2 text-xs"
      data-testid="overview-counts"
    >
      {countStatuses(statuses)
        .filter(({ count }) => count > 0)
        .map(({ color, count }) => {
          const { word = "", meaning = "" } = words.get(color) ?? {};
          return (
            <span
              key={color}
              className="flex h-5.5 items-center gap-1 rounded-full px-1.5 whitespace-nowrap"
              style={{ color: statusInkCss(color), backgroundColor: statusTintCss(color) }}
              data-status={color}
              title={`${String(count)} ${meaning}`}
              aria-label={`${String(count)} ${meaning}`}
            >
              <span className="comp-val font-semibold">{count}</span>
              {word}
            </span>
          );
        })}
    </div>
  );
}

/**
 * What the meters show, at the foot of the panel: the acceptable band, in yellow where the ideal
 * band is green, and the upright bar marking the recipe's value. With no ideal among the ranges
 * shown, the acceptable band is all green, as the meters draw it.
 */
function MeterLegend({ withIdeal }: { withIdeal: boolean }) {
  const swatch = (band: "ideal" | "outer") => (
    <span
      className="h-1.5 w-4 rounded-xs"
      style={{ backgroundColor: `var(--band-${band})` }}
      aria-hidden
    />
  );
  return (
    <div
      className="range-meter-legend border-brd text-secondary flex shrink-0 flex-wrap gap-x-3.5 gap-y-1 border-t px-3 py-1.5 text-xs"
      data-testid="overview-legend"
    >
      <span className="flex items-center gap-1.5" data-testid="overview-legend-acceptable">
        {swatch(withIdeal ? "outer" : "ideal")}
        Acceptable
      </span>
      {withIdeal && (
        <span className="flex items-center gap-1.5" data-testid="overview-legend-ideal">
          {swatch("ideal")}
          Ideal
        </span>
      )}
      <span className="flex items-center gap-1.5" data-testid="overview-legend-value">
        <span className="bg-txt-prim h-3 w-1 rounded-xs" aria-hidden />
        Recipe, in its status color
      </span>
    </div>
  );
}

/**
 * The tiles' grid, as many across as fit at 145 px or more. Its scrollbar's gutter is stable, so a
 * recipe whose tiles scroll gets the same columns as one whose tiles fit: two across need about 330
 * px of panel either way, where a scrollbar coming and going would move that by its width.
 */
const TILE_GRID =
  "grid min-h-0 flex-1 grid-cols-[repeat(auto-fill,minmax(145px,1fr))] content-start gap-1.5 " +
  "overflow-y-auto scrollbar-gutter-stable px-3 pt-2 pb-3 text-sm";

/** The filters the overview offers: auto, the properties the profile ranges, or a custom pick */
const OVERVIEW_KEY_FILTERS: [KeyFilter.Auto, KeyFilter.Custom] = [KeyFilter.Auto, KeyFilter.Custom];

/**
 * The main recipe's overview. Its header holds `toolbarPrefix`, such as a panel's drag handle, its
 * name, a gear opening which properties to show (on auto those the profile gives a range, in the
 * profile's order), then a chip of the issues composing the profile's ranges, if any. Under it, the
 * profile the recipe is graded against folds down to a summary: one the reader sets, or a recipe's
 * own, shown read-only. Then, where the profile ranges the serving temperature, the recipe's
 * hardness at the middle of that range, among zones from soft to hard; a row counting the
 * properties at each status; and a tile per property, with its value, status and range meter, as
 * many across as fit; a property picked without a range shows its value alone, ungraded.
 *
 * `trailing` goes at the header line's right end, such as a recipe page's toggle to the table.
 * `profileDefaultOpen` says whether the profile starts unfolded, as it does by default.
 * `persistKey` roots where it remembers its property filter and whether its profile is folded.
 */
export function PropertiesOverviewView({
  profile,
  issues,
  main,
  ranges,
  toolbarPrefix,
  trailing,
  profileDefaultOpen,
  persistKey,
}: {
  profile: OverviewProfile;
  issues: readonly IssueView[];
  main: RecipeSummary;
  ranges: ReadonlyMap<PropKey, PropRange>;
  toolbarPrefix?: ReactNode;
  trailing?: ReactNode;
  profileDefaultOpen?: boolean;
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

  // Values are already % of the mix; grade them rounded, as the row shows and Balancing does.
  const rows = empty
    ? []
    : keys.map((propKey) => {
        const range = ranges.get(propKey);
        const value = roundToCompositionValueFormat(getMixProperty(main.mixProperties, propKey));
        return { propKey, range, value, status: rangeStatus(value, range) };
      });

  const graded = rows.flatMap(({ range }) => (range && isGradableRange(range) ? [range] : []));

  // Hardness is read at the middle of the profile's Serving Temp range, if it has one
  const servingRange = ranges.get(PropKey.ServingTemp);
  const readingTemp =
    servingRange && isGradableRange(servingRange) ? hardnessReadingTemp(servingRange) : undefined;
  const reading =
    !empty && readingTemp !== undefined
      ? main.mixProperties.get_fpd_curve_x_axis_at_temp(CurveKey.Hardness, readingTemp)
      : NaN;
  const hardness = Number.isNaN(reading) ? undefined : roundToCompositionValueFormat(reading);

  const shownProfile = isFixedProfile(profile)
    ? profile.fixed
    : resolveProfile(profile.settingState[0], profile.detected);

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
        settings={{ content: settings, changed: !auto }}
        trailing={trailing}
        fold={{
          label: "Profile",
          summary: profileSummary(shownProfile),
          persistKey: leafKey(persistKey, "profile-open"),
          defaultOpen: profileDefaultOpen,
          content: isFixedProfile(profile) ? (
            <RecipeProfile profile={profile.fixed} />
          ) : (
            <ProfileEditor {...profile} />
          ),
        }}
      >
        {issues.length > 0 && <IssuesChip label="Profile issues" issues={issues} />}
      </PanelHeader>
      {readingTemp !== undefined && hardness !== undefined && (
        <HardnessZones temp={readingTemp} hardness={hardness} />
      )}
      {rows.length > 0 && <StatusCounts statuses={rows.map((row) => row.status)} />}
      {empty || rows.length === 0 ? (
        <p className="text-secondary px-3 py-2 text-sm" data-testid="overview-empty">
          {empty
            ? "Add ingredients to the recipe to see where it sits in the profile's ranges."
            : "Pick properties to show in the settings."}
        </p>
      ) : (
        <ul className={TILE_GRID} data-testid="overview-rows">
          {rows.map((row) => (
            <OverviewTile key={row.propKey} {...row} />
          ))}
        </ul>
      )}
      {graded.length > 0 && <MeterLegend withIdeal={graded.some((range) => !!range.ideal)} />}
    </div>
  );
}
