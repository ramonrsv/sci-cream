// The enums that cross the WASM boundary by name, each a name object derived from the numeric enum
// wasm-bindgen generates, with the union of its names as its type. They're read from wasm-bindgen's
// glue, which defines them without loading the WASM, so this entry, `./enums`, serves code that
// can't load it: drizzle-kit, which loads the schema as CommonJS, and the server.
import type * as Wasm from "../../wasm/index";
// The glue, whose exports `index.js` re-exports once it has loaded the WASM and handed it over
// @ts-expect-error -- wasm-pack types the glue only through `index.js`, as `generated` casts it
import * as glue from "../../wasm/index_bg.js";

import { makeStrEnumFromTsEnum } from "./util";

const generated = glue as typeof Wasm;

/** A balancing target's priority, the Rust `Priority` by name */
export const Priority = makeStrEnumFromTsEnum(generated.TsPriority);
export type Priority = (typeof Priority)[keyof typeof Priority];

/** An issue's severity, the Rust `Severity` by name */
export const Severity = makeStrEnumFromTsEnum(generated.TsSeverity);
export type Severity = (typeof Severity)[keyof typeof Severity];

/** An ingredient's category, the Rust `Category` by name */
export const Category = makeStrEnumFromTsEnum(generated.TsCategory);
export type Category = (typeof Category)[keyof typeof Category];

/** What kind of frozen dessert a mix is, the Rust `Style` by name */
export const Style = makeStrEnumFromTsEnum(generated.TsStyle);
export type Style = (typeof Style)[keyof typeof Style];

/** How rich an ice cream is, the Rust `IceCreamTier` by name */
export const IceCreamTier = makeStrEnumFromTsEnum(generated.TsIceCreamTier);
export type IceCreamTier = (typeof IceCreamTier)[keyof typeof IceCreamTier];

/** How rich a frozen yogurt is, the Rust `FrozenYogurtTier` by name */
export const FrozenYogurtTier = makeStrEnumFromTsEnum(generated.TsFrozenYogurtTier);
export type FrozenYogurtTier = (typeof FrozenYogurtTier)[keyof typeof FrozenYogurtTier];

/** What an ice cream's base is built on, the Rust `IceCreamBase` by name */
export const IceCreamBase = makeStrEnumFromTsEnum(generated.TsIceCreamBase);
export type IceCreamBase = (typeof IceCreamBase)[keyof typeof IceCreamBase];

/** What a gelato's base is built on, the Rust `GelatoBase` by name */
export const GelatoBase = makeStrEnumFromTsEnum(generated.TsGelatoBase);
export type GelatoBase = (typeof GelatoBase)[keyof typeof GelatoBase];

/** An added ingredient that shifts a mix's balance, the Rust `Flavor` by name */
export const Flavor = makeStrEnumFromTsEnum(generated.TsFlavor);
export type Flavor = (typeof Flavor)[keyof typeof Flavor];

/** A property's key by name: a `CompKey`, `RatioKey`, or `FpdKey`, whose numbers overlap */
export const PropKey = Object.freeze({
  ...makeStrEnumFromTsEnum(generated.CompKey),
  ...makeStrEnumFromTsEnum(generated.RatioKey),
  ...makeStrEnumFromTsEnum(generated.FpdKey),
});
export type PropKey = (typeof PropKey)[keyof typeof PropKey];
