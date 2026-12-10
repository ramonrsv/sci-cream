import {
  Composition,
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  Style,
  compose_ranges,
  detect_base,
  detect_flavors,
} from "../../wasm/index";

import { PropKey } from "./prop-key";

/** A `Style` member's name, as a profile names its style */
export type StyleName = keyof typeof Style;
/** An `IceCreamTier` member's name, as a profile names its tier */
export type IceCreamTierName = keyof typeof IceCreamTier;
/** A `FrozenYogurtTier` member's name, as a profile names its tier */
export type FrozenYogurtTierName = keyof typeof FrozenYogurtTier;
/** An `IceCreamBase` member's name, as a profile names its base */
export type IceCreamBaseName = keyof typeof IceCreamBase;
/** A `GelatoBase` member's name, as a profile names its base */
export type GelatoBaseName = keyof typeof GelatoBase;
/** A `Flavor` member's name, as a profile names its flavors */
export type FlavorName = keyof typeof Flavor;

/**
 * A style with the tier and base it takes, mirroring the Rust `StyleProfile` in its serde form
 *
 * Without a tier, a style keeps its own ranges, wide enough for every tier; without a base, it
 * takes its default base, `Normal` for ice cream and `White` for gelato.
 */
export type StyleProfile =
  | { style: "IceCream"; tier?: IceCreamTierName; base?: IceCreamBaseName }
  | { style: "Gelato"; base?: GelatoBaseName }
  | { style: "FrozenYogurt"; tier?: FrozenYogurtTierName }
  | { style: "Sherbet" }
  | { style: "Sorbet" };

/** What a mix is, mirroring the Rust `Profile`: its style, with tier and base, and its flavors */
export type Profile = StyleProfile & { flavors: FlavorName[] };

/** A range's bounds */
export interface Bounds {
  min: number;
  max: number;
}

/** A key's acceptable range, with the ideal band within it where the profile gives one */
export interface PropRange {
  acceptable: Bounds;
  ideal: Bounds | null;
}

/** What doesn't reconcile among a profile's entries, mirroring the Rust `ProfileIssueView` */
export interface ProfileIssue {
  /** "error" where the key's range is empty, so it has none; "warning" where its ideal band is */
  severity: "error" | "warning";
  key: PropKey;
  message: string;
}

/** A profile's composed ranges, and the issues found composing them */
export interface ComposedRanges {
  /** Each graded key's range, in the order the profile's entries first set them */
  ranges: ReadonlyMap<PropKey, PropRange>;
  issues: readonly ProfileIssue[];
}

/** The Rust `ComposedRangesView`, as `compose_ranges` returns it */
interface ComposedRangesView {
  ranges: ({ key: PropKey } & PropRange)[];
  issues: ProfileIssue[];
}

/**
 * Composes the acceptable ranges of `profile`, wrapping the Rust `compose_ranges`
 *
 * A property set to `undefined` counts as omitted: serde reads a profile as a map, where it would
 * otherwise be a value of the wrong type.
 *
 * @throws {Error} If `profile` names a variant the Rust enums lack.
 * @throws {string} If `profile` names a flavor twice, the Rust `Error`'s message.
 */
export function composeRanges(profile: Profile): ComposedRanges {
  const given = Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== undefined));
  const view = compose_ranges(given) as ComposedRangesView;
  return {
    ranges: new Map(view.ranges.map(({ key, acceptable, ideal }) => [key, { acceptable, ideal }])),
    issues: view.issues,
  };
}

/**
 * The base a mix of `style` is built on, read from its composition at Sci-Cream's lines, or
 * `undefined` for a style that takes no base; wraps the Rust `detect_base`
 */
export function detectBase(
  style: StyleName,
  composition: Composition,
): IceCreamBaseName | GelatoBaseName | undefined {
  const base = detect_base(Style[style], composition) as IceCreamBaseName | GelatoBaseName | null;
  return base ?? undefined;
}

/** The flavors a mix has, read from its composition at Sci-Cream's lines; wraps `detect_flavors` */
export function detectFlavors(composition: Composition): FlavorName[] {
  return detect_flavors(composition) as FlavorName[];
}
