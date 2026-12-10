import { MixProperties, TsStyle, compose_ranges, detect_profile } from "../../wasm/index";

import {
  Flavor,
  FrozenYogurtTier,
  GelatoBase,
  IceCreamBase,
  IceCreamTier,
  PropKey,
  Style,
} from "./enums";
import { IssueView } from "./issue";

/**
 * A style with the tier and base it takes, mirroring the Rust `StyleProfile` in its serde form
 *
 * Without a tier, a style keeps its own ranges, wide enough for every tier; without a base, it
 * takes its default base, `Normal` for ice cream and `White` for gelato.
 */
export type StyleProfile =
  | { style: typeof Style.IceCream; tier?: IceCreamTier; base?: IceCreamBase }
  | { style: typeof Style.Gelato; base?: GelatoBase }
  | { style: typeof Style.FrozenYogurt; tier?: FrozenYogurtTier }
  | { style: typeof Style.Sherbet }
  | { style: typeof Style.Sorbet };

/** What a mix is, mirroring the Rust `Profile`: its style, with tier and base, and its flavors */
export type Profile = StyleProfile & { flavors: Flavor[] };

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

/** A profile's composed ranges, and the issues found composing them */
export interface ComposedRanges {
  /** Each graded key's range, in the order the profile's entries first set them */
  ranges: ReadonlyMap<PropKey, PropRange>;
  /** What doesn't reconcile: an `error` per empty range, a `warning` per empty ideal band */
  issues: readonly IssueView[];
}

/** The Rust `ComposedRangesView`, as `compose_ranges` returns it */
interface ComposedRangesView {
  ranges: ({ key: PropKey } & PropRange)[];
  issues: IssueView[];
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
 * What a mix of `style` reads as, at Sci-Cream's lines: its base, where the style takes one, and
 * its flavors, with no tier; wraps the Rust `detect_profile`, which reads `mix` in place
 */
export function detectProfile(style: Style, mix: MixProperties): Profile {
  return detect_profile(TsStyle[style], mix) as Profile;
}
