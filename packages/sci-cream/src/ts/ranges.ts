import {
  Composition,
  TsStyle,
  compose_ranges,
  detect_base,
  detect_flavors,
} from "../../wasm/index";

import { Flavor, FrozenYogurtTier, GelatoBase, IceCreamBase, IceCreamTier, Style } from "./enums";
import { IssueView } from "./issue";
import { PropKey } from "./prop-key";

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
 * The base a mix of `style` is built on, read from its composition at Sci-Cream's lines, or
 * `undefined` for a style that takes no base; wraps the Rust `detect_base`
 */
export function detectBase(
  style: Style,
  composition: Composition,
): IceCreamBase | GelatoBase | undefined {
  const base = detect_base(TsStyle[style], composition) as IceCreamBase | GelatoBase | null;
  return base ?? undefined;
}

/** The flavors a mix has, read from its composition at Sci-Cream's lines; wraps `detect_flavors` */
export function detectFlavors(composition: Composition): Flavor[] {
  return detect_flavors(composition) as Flavor[];
}
