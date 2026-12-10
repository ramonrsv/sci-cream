import {
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  Style,
  composeRanges,
  detectBase,
  detectFlavors,
  type ComposedRanges,
  type Composition,
  type Profile,
} from "@workspace/sci-cream";

/** The profile the user chose, its base and flavors either chosen or `"auto"`, read from the mix */
export type ProfileSetting = (
  | { style: typeof Style.IceCream; tier?: IceCreamTier; base: IceCreamBase | "auto" }
  | { style: typeof Style.Gelato; base: GelatoBase | "auto" }
  | { style: typeof Style.FrozenYogurt; tier?: FrozenYogurtTier }
  | { style: typeof Style.Sherbet }
  | { style: typeof Style.Sorbet }
) & { flavors: Flavor[] | "auto" };

/** Ice cream, any tier, with its base and flavors read from the recipe */
export const DEFAULT_PROFILE_SETTING: ProfileSetting = {
  style: Style.IceCream,
  base: "auto",
  flavors: "auto",
};

/** The profile `setting` names, each `"auto"` read from `composition` */
export function resolveProfile(setting: ProfileSetting, composition: Composition): Profile {
  const flavors = setting.flavors === "auto" ? detectFlavors(composition) : setting.flavors;
  switch (setting.style) {
    case Style.IceCream: {
      const base =
        setting.base === "auto"
          ? (detectBase(setting.style, composition) as IceCreamBase)
          : setting.base;
      return { style: setting.style, tier: setting.tier, base, flavors };
    }
    case Style.Gelato: {
      const base =
        setting.base === "auto"
          ? (detectBase(setting.style, composition) as GelatoBase)
          : setting.base;
      return { style: setting.style, base, flavors };
    }
    case Style.FrozenYogurt:
      return { style: setting.style, tier: setting.tier, flavors };
    case Style.Sherbet:
    case Style.Sorbet:
      return { style: setting.style, flavors };
  }
}

/** What `composition` reads as for `style`: its base, where the style takes one, and its flavors */
export function detectProfile(style: Style, composition: Composition): Profile {
  return resolveProfile(makeProfileSetting(style, "auto"), composition);
}

/** `style` with `flavors`, any tier, and its base read from the mix where it takes one */
export function makeProfileSetting(style: Style, flavors: Flavor[] | "auto"): ProfileSetting {
  switch (style) {
    case Style.IceCream:
      return { style, base: "auto", flavors };
    case Style.Gelato:
      return { style, base: "auto", flavors };
    case Style.FrozenYogurt:
    case Style.Sherbet:
    case Style.Sorbet:
      return { style, flavors };
  }
}

/** `flavors` with `flavor` added, or removed if there, in `Flavor`'s order */
export function toggleFlavor(flavors: readonly Flavor[], flavor: Flavor): Flavor[] {
  const toggled = new Set(flavors);
  if (!toggled.delete(flavor)) toggled.add(flavor);
  return Object.values(Flavor).filter((member) => toggled.has(member));
}

/** Whether `values` holds `value`, as the name of one of an enum's members */
function isMember(values: Record<string, string>, value: unknown): boolean {
  return typeof value === "string" && Object.values(values).includes(value);
}

/**
 * Whether `setting` is one {@link resolveProfile} can resolve: a stored setting naming a member the
 * enums no longer have, or naming a flavor twice, isn't
 */
export function isValidProfileSetting(setting: ProfileSetting): boolean {
  const { flavors } = setting;
  const flavorsValid =
    flavors === "auto" ||
    (Array.isArray(flavors) &&
      flavors.every((flavor) => isMember(Flavor, flavor)) &&
      new Set(flavors).size === flavors.length);
  if (!flavorsValid) return false;

  switch (setting.style) {
    case Style.IceCream:
      return (
        (setting.tier === undefined || isMember(IceCreamTier, setting.tier)) &&
        (setting.base === "auto" || isMember(IceCreamBase, setting.base))
      );
    case Style.Gelato:
      return setting.base === "auto" || isMember(GelatoBase, setting.base);
    case Style.FrozenYogurt:
      return setting.tier === undefined || isMember(FrozenYogurtTier, setting.tier);
    case Style.Sherbet:
    case Style.Sorbet:
      return true;
    default:
      return false;
  }
}

/** Each profile's composed ranges, by {@link profileKey}; at most one per profile, 272 */
const COMPOSED_RANGES = new Map<string, ComposedRanges>();

/** `profile`'s identity: its facets, its flavors in either order */
function profileKey(profile: Profile): string {
  const tier = "tier" in profile ? profile.tier : undefined;
  const base = "base" in profile ? profile.base : undefined;
  return JSON.stringify([profile.style, tier, base, [...profile.flavors].sort()]);
}

/** `profile`'s composed ranges, composed once per profile */
export function getComposedRanges(profile: Profile): ComposedRanges {
  const key = profileKey(profile);
  let composed = COMPOSED_RANGES.get(key);
  if (composed === undefined) {
    composed = composeRanges(profile);
    COMPOSED_RANGES.set(key, composed);
  }
  return composed;
}
