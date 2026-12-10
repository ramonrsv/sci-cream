//! WASM compatible wrappers for [`crate::display`] functions and trait methods.

use wasm_bindgen::prelude::*;

use crate::{
    composition::{CompKey, KeyScope, RatioKey},
    display::{FacetAsStr, KeyAsStrings},
    fpd::FpdKey,
    profiles::{Flavor, FrozenYogurtTier, GelatoBase, IceCreamBase, IceCreamTier, Style},
};

macro_rules! key_str_wrappers {
    ($($fn:ident => ($key:ty, $method:ident, $label:literal)),+ $(,)?) => {
        $(
            #[doc = concat!(
                "WASM compatible wrapper for [`KeyAsStrings::", stringify!($method), "`] for [`", $label, "`]")]
            #[wasm_bindgen]
            #[must_use]
            pub fn $fn(key: $key) -> String {
                key.$method().to_string()
            }
        )+
    };
}

key_str_wrappers! {
    comp_key_as_short_str  => (CompKey,  as_short_str, "CompKey"),
    comp_key_as_med_str    => (CompKey,  as_med_str,   "CompKey"),
    comp_key_as_long_str   => (CompKey,  as_long_str,  "CompKey"),
    ratio_key_as_short_str => (RatioKey, as_short_str, "RatioKey"),
    ratio_key_as_med_str   => (RatioKey, as_med_str,   "RatioKey"),
    ratio_key_as_long_str  => (RatioKey, as_long_str,  "RatioKey"),
    fpd_key_as_short_str   => (FpdKey,   as_short_str, "FpdKey"),
    fpd_key_as_med_str     => (FpdKey,   as_med_str,   "FpdKey"),
    fpd_key_as_long_str    => (FpdKey,   as_long_str,  "FpdKey"),
}

macro_rules! facet_str_wrappers {
    ($($fn:ident => $facet:ident),+ $(,)?) => {
        $(
            #[doc = concat!("WASM compatible wrapper for [`FacetAsStr::as_str`] for [`", stringify!($facet), "`]")]
            #[wasm_bindgen]
            #[must_use]
            pub fn $fn(value: $facet) -> String {
                value.as_str().to_string()
            }
        )+
    };
}

facet_str_wrappers! {
    style_as_str              => Style,
    ice_cream_tier_as_str     => IceCreamTier,
    frozen_yogurt_tier_as_str => FrozenYogurtTier,
    ice_cream_base_as_str     => IceCreamBase,
    gelato_base_as_str        => GelatoBase,
    flavor_as_str             => Flavor,
}

/// WASM compatible wrapper for [`RatioKey::scope`]
#[wasm_bindgen]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
#[must_use]
pub fn ratio_key_scope(key: RatioKey) -> KeyScope {
    key.scope()
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
mod tests {
    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::assert_eq;
    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use super::*;

    macro_rules! key_str_wrapper_tests {
        ($($test:ident => ($fn:ident, $iter:expr, $method:ident)),+ $(,)?) => {
            $(
                #[test]
                fn $test() {
                    for key in $iter {
                        assert_eq!($fn(key), key.$method());
                    }
                }
            )+
        };
    }

    key_str_wrapper_tests! {
        comp_key_as_short_str_matches_inner  => (comp_key_as_short_str,  CompKey::iter(),  as_short_str),
        comp_key_as_med_str_matches_inner    => (comp_key_as_med_str,    CompKey::iter(),  as_med_str),
        comp_key_as_long_str_matches_inner   => (comp_key_as_long_str,   CompKey::iter(),  as_long_str),
        ratio_key_as_short_str_matches_inner => (ratio_key_as_short_str, RatioKey::iter(), as_short_str),
        ratio_key_as_med_str_matches_inner   => (ratio_key_as_med_str,   RatioKey::iter(), as_med_str),
        ratio_key_as_long_str_matches_inner  => (ratio_key_as_long_str,  RatioKey::iter(), as_long_str),
        fpd_key_as_short_str_matches_inner   => (fpd_key_as_short_str,   FpdKey::iter(),   as_short_str),
        fpd_key_as_med_str_matches_inner     => (fpd_key_as_med_str,     FpdKey::iter(),   as_med_str),
        fpd_key_as_long_str_matches_inner    => (fpd_key_as_long_str,    FpdKey::iter(),   as_long_str),
    }

    macro_rules! facet_str_wrapper_tests {
        ($($test:ident => ($fn:ident, $facet:ident)),+ $(,)?) => {
            $(
                #[test]
                fn $test() {
                    for value in $facet::iter() {
                        assert_eq!($fn(value), value.as_str());
                    }
                }
            )+
        };
    }

    facet_str_wrapper_tests! {
        style_as_str_matches_inner              => (style_as_str,              Style),
        ice_cream_tier_as_str_matches_inner     => (ice_cream_tier_as_str,     IceCreamTier),
        frozen_yogurt_tier_as_str_matches_inner => (frozen_yogurt_tier_as_str, FrozenYogurtTier),
        ice_cream_base_as_str_matches_inner     => (ice_cream_base_as_str,     IceCreamBase),
        gelato_base_as_str_matches_inner        => (gelato_base_as_str,        GelatoBase),
        flavor_as_str_matches_inner             => (flavor_as_str,             Flavor),
    }

    #[test]
    fn ratio_key_scope_matches_inner() {
        for key in RatioKey::iter() {
            assert_eq!(ratio_key_scope(key), key.scope());
        }
    }
}
