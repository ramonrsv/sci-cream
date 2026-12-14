"use client";

import { RotateCcw } from "lucide-react";

import {
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  Style,
  flavorAsStr,
  frozenYogurtTierAsStr,
  gelatoBaseAsStr,
  iceCreamBaseAsStr,
  iceCreamTierAsStr,
  styleAsStr,
  type Profile,
} from "@workspace/sci-cream";

import { makeProfileSetting, toggleFlavor, type ProfileSetting } from "@/lib/sci-cream/profile";
import { COMPONENT_ACTION_ICON_SIZE } from "@/lib/styles/sizes";
import { Select } from "@/app/_elements/selects/select";

/** The profile the main recipe is graded against, and what the recipe reads as */
export interface ProfileProps {
  /** The setting, with its setter */
  settingState: [ProfileSetting, (setting: ProfileSetting) => void];
  /** What the recipe reads as: the setting's style with its base and flavors on auto */
  detected: Profile;
}

/** A profile to show: one the reader sets, or a recipe's own, which the reader can't change */
export type OverviewProfile = ProfileProps | { fixed: Profile };

/** Whether `profile` is a recipe's own, shown read-only */
export function isFixedProfile(profile: OverviewProfile): profile is { fixed: Profile } {
  return "fixed" in profile;
}

/** Whether `base` is ice cream's, not gelato's */
function isIceCreamBase(base: IceCreamBase | GelatoBase): base is IceCreamBase {
  return (Object.values(IceCreamBase) as string[]).includes(base);
}

/** `base`'s label, such as "Egg-Free" */
function baseAsStr(base: IceCreamBase | GelatoBase): string {
  return isIceCreamBase(base) ? iceCreamBaseAsStr(base) : gelatoBaseAsStr(base);
}

/** A select of a style's tiers, led by "Any" */
function TierSelect<T extends string>({
  tiers,
  value,
  onChange,
  asStr,
}: {
  tiers: readonly T[];
  value: T | undefined;
  onChange: (tier: T | undefined) => void;
  asStr: (tier: T) => string;
}) {
  const options = [
    { value: undefined, label: "Any" },
    ...tiers.map((tier) => ({ value: tier, label: asStr(tier) })),
  ];
  return (
    <Select<T | undefined> value={value} onChange={onChange} options={options} ariaLabel="Tier" />
  );
}

/**
 * A select of a style's bases, led by auto, with the detected base beside it, amber where a chosen
 * base disagrees with it
 */
function BaseSelect<T extends IceCreamBase | GelatoBase>({
  bases,
  value,
  detected,
  onChange,
}: {
  bases: readonly T[];
  value: T | "auto";
  detected: IceCreamBase | GelatoBase | undefined;
  onChange: (base: T | "auto") => void;
}) {
  const options = [
    { value: "auto" as const, label: "Auto" },
    ...bases.map((base) => ({ value: base, label: baseAsStr(base) })),
  ];
  const disagrees = value !== "auto" && value !== detected;
  return (
    <div className="flex flex-wrap items-center gap-x-1.5">
      <Select<T | "auto"> value={value} onChange={onChange} options={options} ariaLabel="Base" />
      {detected && (
        <span
          className={`text-xs ${disagrees ? "issue-text-warning" : "text-secondary"}`}
          data-testid="profile-base-detected"
        >
          Detected: {baseAsStr(detected)}
        </span>
      )}
    </div>
  );
}

/**
 * A chip per flavor, pressed for each the profile has: in auto those detected, and a click makes
 * the set explicit, starting from what's shown; an explicit chip detection disagrees with is dashed
 */
function FlavorChips({
  flavors,
  detected,
  onChange,
}: {
  flavors: Flavor[] | "auto";
  detected: Flavor[];
  onChange: (flavors: Flavor[] | "auto") => void;
}) {
  const shown = flavors === "auto" ? detected : flavors;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {Object.values(Flavor).map((flavor) => {
        const pressed = shown.includes(flavor);
        const disagrees = flavors !== "auto" && pressed !== detected.includes(flavor);
        const state = disagrees ? "issue-border-warning border-dashed" : "border-brd";
        return (
          <button
            key={flavor}
            type="button"
            className={`action-button border px-1.5 py-0.5 ${state} ${pressed ? "" : "opacity-60"}`}
            aria-pressed={pressed}
            title={`${flavorAsStr(flavor)}: ${detected.includes(flavor) ? "" : "not "}detected`}
            onClick={() => onChange(toggleFlavor(shown, flavor))}
            data-testid={`profile-flavor-${flavor}`}
          >
            {flavorAsStr(flavor)}
          </button>
        );
      })}
      <button
        type="button"
        className="action-button flex items-center gap-0.5 px-1 py-0.5"
        disabled={flavors === "auto"}
        title="Read the flavors from the recipe"
        onClick={() => onChange("auto")}
        data-testid="profile-flavors-auto"
      >
        <RotateCcw size={COMPONENT_ACTION_ICON_SIZE - 8} />
        Auto
      </button>
    </div>
  );
}

/**
 * The grid the profile's fields sit in: wide, Tier beside Style, and the cells after it spanning
 * the last three columns; narrow, each field on a row, its label in the first column.
 */
const FIELDS_GRID =
  "grid grid-cols-[auto_1fr] items-baseline justify-items-start gap-x-2 " +
  "@sm:grid-cols-[auto_auto_auto_1fr]";

/**
 * The profile's fields: its style, with its tier beside it, and its base where the style takes
 * them, and its flavors. Changing the style resets the tier and base.
 */
export function ProfileEditor({ settingState, detected }: ProfileProps) {
  const [setting, setSetting] = settingState;
  const detectedBase = "base" in detected ? detected.base : undefined;

  const styleOptions = Object.values(Style).map((style) => ({
    value: style,
    label: styleAsStr(style),
  }));

  const tierField = (() => {
    switch (setting.style) {
      case Style.IceCream:
        return (
          <TierSelect
            tiers={Object.values(IceCreamTier)}
            value={setting.tier}
            onChange={(tier) => setSetting({ ...setting, tier })}
            asStr={iceCreamTierAsStr}
          />
        );
      case Style.FrozenYogurt:
        return (
          <TierSelect
            tiers={Object.values(FrozenYogurtTier)}
            value={setting.tier}
            onChange={(tier) => setSetting({ ...setting, tier })}
            asStr={frozenYogurtTierAsStr}
          />
        );
      default:
        return undefined;
    }
  })();

  const baseField = (() => {
    switch (setting.style) {
      case Style.IceCream:
        return (
          <BaseSelect
            bases={Object.values(IceCreamBase)}
            value={setting.base}
            detected={detectedBase}
            onChange={(base) => setSetting({ ...setting, base })}
          />
        );
      case Style.Gelato:
        return (
          <BaseSelect
            bases={Object.values(GelatoBase)}
            value={setting.base}
            detected={detectedBase}
            onChange={(base) => setSetting({ ...setting, base })}
          />
        );
      default:
        return undefined;
    }
  })();

  const span = "@sm:col-span-3";
  const label = "text-secondary";

  return (
    <div className="@container" data-testid="profile-editor">
      <div className={FIELDS_GRID}>
        <span className={label}>Style</span>
        <Select
          value={setting.style}
          onChange={(style) => setSetting(makeProfileSetting(style, setting.flavors))}
          options={styleOptions}
          ariaLabel="Style"
          className={tierField ? "" : span}
        />
        {tierField && <span className={label}>Tier</span>}
        {tierField}
        {baseField && <span className={label}>Base</span>}
        {baseField && <div className={span}>{baseField}</div>}
        <span className={label}>Flavors</span>
        <div className={span}>
          <FlavorChips
            flavors={setting.flavors}
            detected={detected.flavors}
            onChange={(flavors) => setSetting({ ...setting, flavors })}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * A recipe's own profile, read-only, laid out as {@link ProfileEditor} lays out its fields: its
 * style, its tier and base where it has them, and a chip per flavor it has.
 */
export function RecipeProfile({ profile }: { profile: Profile }) {
  const tier = "tier" in profile ? profile.tier : undefined;
  const base = "base" in profile ? profile.base : undefined;
  const tierStr =
    tier === undefined
      ? undefined
      : profile.style === Style.FrozenYogurt
        ? frozenYogurtTierAsStr(tier as FrozenYogurtTier)
        : iceCreamTierAsStr(tier as IceCreamTier);

  const span = "@sm:col-span-3";
  const label = "text-secondary";

  return (
    <div className="@container" data-testid="profile-facts">
      <div className={`${FIELDS_GRID} gap-y-1`}>
        <span className={label}>Style</span>
        <span className={tierStr ? "" : span} data-testid="profile-facts-style">
          {styleAsStr(profile.style)}
        </span>
        {tierStr && <span className={label}>Tier</span>}
        {tierStr && <span>{tierStr}</span>}
        {base && <span className={label}>Base</span>}
        {base && (
          <span className={span} data-testid="profile-facts-base">
            {baseAsStr(base)}
          </span>
        )}
        <span className={label}>Flavors</span>
        <div className={`${span} flex flex-wrap items-center gap-1`}>
          {profile.flavors.length === 0 ? (
            <span className="text-secondary">None</span>
          ) : (
            profile.flavors.map((flavor) => (
              <span
                key={flavor}
                className="border-brd rounded-md border px-1.5 py-0.5 text-xs"
                data-testid={`profile-facts-flavor-${flavor}`}
              >
                {flavorAsStr(flavor)}
              </span>
            ))
          )}
        </div>
      </div>
      <p className="text-secondary mt-1 text-xs">
        The recipe&apos;s own profile, as its source gives it.
      </p>
    </div>
  );
}
