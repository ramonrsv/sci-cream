"use client";

import { useMemo } from "react";

import { detectProfile, type ComposedRanges, type Profile } from "@workspace/sci-cream";

import { PropertiesOverviewView } from "@/app/_elements/properties-overview";
import { type OverviewProfile } from "@/app/_elements/profile-editor";
import { PropertiesView } from "@/app/_elements/tables/properties";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import type { RecipeSummary } from "@/lib/recipe/recipe";
import {
  DEFAULT_PROFILE_SETTING,
  getComposedRanges,
  isValidProfileSetting,
  resolveProfile,
  type ProfileSetting,
} from "@/lib/sci-cream/profile";
import { leafKey } from "@/lib/storage-keys";
import { STATE_VAL } from "@/lib/util";

/** The ways {@link RecipePropertiesView} shows a recipe's properties */
export enum PropertiesShownAs {
  Overview = "overview",
  Table = "table",
}

/** The toggle's buttons, in order */
const SHOWN_AS_LABELS: Record<PropertiesShownAs, string> = {
  [PropertiesShownAs.Overview]: "Overview",
  [PropertiesShownAs.Table]: "Table",
};

/** Whether `value`, read back from storage, is one of {@link PropertiesShownAs} */
function isShownAs(value: unknown): value is PropertiesShownAs {
  return (Object.values(PropertiesShownAs) as unknown[]).includes(value);
}

/** Segmented toggle between the Overview and the properties table, the current one raised */
function ShownAsToggle({
  value,
  onChange,
}: {
  value: PropertiesShownAs;
  onChange: (value: PropertiesShownAs) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Show properties as"
      className="bg-page flex shrink-0 rounded-lg p-0.5"
      data-testid="properties-shown-as"
    >
      {Object.values(PropertiesShownAs).map((shownAs) => {
        const checked = shownAs === value;
        return (
          <button
            key={shownAs}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(shownAs)}
            className={
              "focus-visible:ring-foc cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-medium " +
              "whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none " +
              (checked ? "bg-surface text-txt-prim shadow-sm" : "text-txt-sec hover:text-txt-prim")
            }
            data-testid={`properties-shown-as-${shownAs}`}
          >
            {SHOWN_AS_LABELS[shownAs]}
          </button>
        );
      })}
    </div>
  );
}

/** A recipe's ranges and issues, and what they come from: its own profile, or what it reads as */
type Graded = ComposedRanges & { graded: { fixed: Profile } | { detected: Profile } };

/**
 * A recipe page's properties: the {@link PropertiesOverviewView}, graded against a profile, or the
 * {@link PropertiesView} table, picked by a toggle at the right end of the header.
 *
 * A recipe with a `profile` of its own, as a built-in has, is graded against it, and the Overview's
 * profile fold shows it read-only. Otherwise the profile starts as ice cream with its base and
 * flavors read from the recipe, as the calculator's does, and the reader can change it in the fold
 * to grade the recipe as another style; that choice is the reader's, remembered under
 * `persistKey`, and is not saved with the recipe. The fold starts folded to its summary either way.
 * The table keeps its settings under `persistKey` itself, as it did before the toggle, and the
 * Overview keeps its own under `persistKey:overview`.
 */
export function RecipePropertiesView({
  recipe,
  profile,
  persistKey,
}: {
  recipe: RecipeSummary;
  profile?: Profile;
  persistKey?: string;
}) {
  const [shownAs, setShownAs] = usePersistedState<PropertiesShownAs>(
    leafKey(persistKey, "shown-as"),
    PropertiesShownAs.Overview,
    { isValid: isShownAs },
  );

  const profileSettingState = usePersistedState<ProfileSetting>(
    leafKey(persistKey, "profile"),
    DEFAULT_PROFILE_SETTING,
    { isValid: isValidProfileSetting },
  );
  const profileSetting = profileSettingState[STATE_VAL];

  // Graded against the recipe's own profile where it has one, else against the reader's setting
  const { ranges, issues, graded } = useMemo((): Graded => {
    if (profile !== undefined) return { ...getComposedRanges(profile), graded: { fixed: profile } };
    const detected = detectProfile(profileSetting.style, recipe.mixProperties);
    return { ...getComposedRanges(resolveProfile(profileSetting, detected)), graded: { detected } };
  }, [profile, profileSetting, recipe.mixProperties]);
  const overviewProfile: OverviewProfile =
    "fixed" in graded ? graded : { settingState: profileSettingState, detected: graded.detected };

  const toggle = <ShownAsToggle value={shownAs} onChange={setShownAs} />;

  return shownAs === PropertiesShownAs.Overview ? (
    <PropertiesOverviewView
      profile={overviewProfile}
      issues={issues}
      main={recipe}
      ranges={ranges}
      trailing={toggle}
      profileDefaultOpen={false}
      persistKey={leafKey(persistKey, "overview")}
    />
  ) : (
    <PropertiesView recipes={[recipe]} trailing={toggle} persistKey={persistKey} />
  );
}
