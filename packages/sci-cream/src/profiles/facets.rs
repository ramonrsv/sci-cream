//! The facets a [`Profile`] selects, a [`StyleProfile`], a [`Style`] with the tier and base it
//! takes, and [`Flavor`]s, and the [`Facet`] naming each entry they select.

use serde::{Deserialize, Serialize};
use strum_macros::{EnumDiscriminants, EnumIter};

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

use crate::{
    composition::CompKey,
    error::{Error, Result},
    validate::Validate,
};

#[cfg(doc)]
use crate::profiles::{CUSTARD_YOLK_SOLIDS_LINE, EGG_FREE_EGG_SOLIDS_LINE, RangeRule, compose_ranges};

/// What kind of frozen dessert a mix is, with the tier and base its style takes
///
/// The styles are culinary and market kinds, tied loosely to regulation. The US standardizes ice
/// cream, at least 10% milk fat, sherbet, 1-2%, and water ices, which take no dairy, the nearest it
/// has to sorbet (U.S. FDA, CFR 21, 135.110, 135.140, 135.160)[^52]. It has no standard for
/// gelato, nor for frozen yogurt (Goff & Hartel, 2025, p. 26)[^20]. The EU has none of its own; its
/// industry code names ice cream and sorbet, gelato only as Italian for ice cream, and neither
/// sherbet nor frozen yogurt (Euroglaces, 2013, 3.2, 3.6)[^154]. Nor do the sources divide gelato
/// from ice cream clearly: Goff & Hartel call it Italian-style ice cream (Goff & Hartel, 2025,
/// pp. 23, 423)[^20], and Underbelly a family of styles of ice cream that evolved in Italy, usually
/// leaner, at 5-12% fat, and denser, at 20-30% overrun (Underbelly, 2025, April)[^157].
///
/// Each style takes its own tiers and bases, under the names its tradition uses, so no profile can
/// name one its style doesn't take. A style's entry sets defaults for every shared key: the ranges
/// of a style taken as a whole, which a [`Tier`] then narrows for the styles that take one. Each
/// style's entry, in [`entries`](super::entries), gives its ranges and their sources.
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
#[doc = include_str!("../../docs/references/index/154.md")]
#[doc = include_str!("../../docs/references/index/157.md")]
#[derive(EnumDiscriminants, Hash, PartialEq, Eq, Serialize, Deserialize, Copy, Clone, Debug)]
#[strum_discriminants(name(Style), derive(EnumIter, Hash, PartialOrd, Ord, Serialize, Deserialize))]
#[strum_discriminants(doc = "What kind of frozen dessert a mix is: a [`StyleProfile`] without its tier and base")]
#[cfg_attr(feature = "wasm", strum_discriminants(wasm_bindgen(js_name = "TsStyle")))]
#[serde(tag = "style")]
pub enum StyleProfile {
    /// Ice cream, from egg-free to custard, as [`IceCreamBase`] names them
    IceCream {
        /// The richness tier; `None` keeps ice cream's own ranges, wide enough for every tier
        #[serde(default, skip_serializing_if = "Option::is_none")]
        tier: Option<IceCreamTier>,
        /// The base, [`IceCreamBase::Normal`] unless another is given
        #[serde(default)]
        base: IceCreamBase,
    },
    /// Gelato, leaner and denser than ice cream, white or yellow, as [`GelatoBase`] names them
    Gelato {
        /// The base, [`GelatoBase::White`] unless another is given
        #[serde(default)]
        base: GelatoBase,
    },
    /// Frozen yogurt, a cultured dairy mix
    FrozenYogurt {
        /// The richness tier; `None` keeps frozen yogurt's own ranges, wide enough for every tier
        #[serde(default, skip_serializing_if = "Option::is_none")]
        tier: Option<FrozenYogurtTier>,
    },
    /// Sherbet, a fruit ice with a little milk fat and milk solids
    Sherbet,
    /// Sorbet, a fruit or water ice with no dairy
    Sorbet,
}

/// How rich a mix is, in its style's own tiers: [`IceCreamTier`] or [`FrozenYogurtTier`]
///
/// The tiers are the rows of Goff & Hartel's table of commercial mixes: eight for ice cream and two
/// for frozen yogurt (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
///
/// Each tier's entry, in [`entries`](super::entries), gives its ranges and their sources.
#[doc = include_str!("../../docs/references/index/20.md")]
#[derive(Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum Tier {
    /// An ice cream's tier
    IceCream(IceCreamTier),
    /// A frozen yogurt's tier
    FrozenYogurt(FrozenYogurtTier),
}

/// How rich an ice cream is, from leanest to richest, as [`Tier`] describes
///
/// The names follow regulation and the market loosely. Non-fat through reduced-fat are US labeling
/// claims, made per serving or against a reference food rather than by composition (U.S. FDA, CFR
/// 21, 101.56, 101.62)[^52]. Economy through super premium are market grades within the US standard
/// for ice cream (U.S. FDA, CFR 21, 135.110)[^52], economy at its minimum of 10% milk fat (Goff &
/// Hartel, 2025, p. 22)[^20]. The EU's claims differ, its low fat and fat free set per 100 g
/// (Regulation (EC) No 1924/2006, n.d., Annex)[^153], and it has no ice cream standard of its own,
/// only an industry code (Euroglaces, 2013, 3.2-3.4)[^154].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
#[doc = include_str!("../../docs/references/index/153.md")]
#[doc = include_str!("../../docs/references/index/154.md")]
#[cfg_attr(feature = "wasm", wasm_bindgen(js_name = "TsIceCreamTier"))]
#[derive(EnumIter, Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum IceCreamTier {
    /// Non-fat, under 0.5% fat
    NonFat,
    /// Low fat
    LowFat,
    /// Light
    Light,
    /// Reduced fat
    ReducedFat,
    /// Economy, at ice cream's legal minimum fat
    Economy,
    /// Standard, the regular product
    Standard,
    /// Premium
    Premium,
    /// Super premium, the richest
    SuperPremium,
}

/// How rich a frozen yogurt is, from leanest to richest, as [`Tier`] describes
///
/// Non-fat is a labeling claim, fat free: in the US, under 0.5 g of fat per serving (U.S. FDA, CFR
/// 21, 101.62)[^52], and in the EU, at most 0.5 g per 100 g (Regulation (EC) No 1924/2006, n.d.,
/// Annex)[^153]. Regular makes no claim, and no US standard sets frozen yogurt's composition
/// (Goff & Hartel, 2025, p. 26)[^20].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
#[doc = include_str!("../../docs/references/index/153.md")]
#[cfg_attr(feature = "wasm", wasm_bindgen(js_name = "TsFrozenYogurtTier"))]
#[derive(EnumIter, Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum FrozenYogurtTier {
    /// Non-fat, under 0.5% fat
    NonFat,
    /// Regular, the usual product
    Regular,
}

/// What a mix's base is built on, in its style's own bases: [`IceCreamBase`] or [`GelatoBase`]
///
/// No base has an EU standard: the EU's industry code lets egg fat and protein into even its
/// dairy-only ices, and sets no egg minimum (Euroglaces, 2013, 3.0)[^154].
///
/// Each base's entry, in [`entries`](super::entries), gives its ranges and their sources.
#[doc = include_str!("../../docs/references/index/154.md")]
#[derive(Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum Base {
    /// An ice cream's base
    IceCream(IceCreamBase),
    /// A gelato's base
    Gelato(GelatoBase),
}

/// What an ice cream's base is built on, from no egg to the most
///
/// The sources name two styles of ice cream, Philadelphia style, made without eggs, and custard
/// (Cree, 2017, pp. 175, 544)[^6]. The [egg-free](IceCreamBase::EggFree) base takes Philadelphia
/// style in either sense. The traditional one is cream, or cream and milk, with sugar and flavoring
/// alone, mixed and frozen uncooked (Farmer, 1910, pp. 433, 442)[^158], (Lebovitz, 2018, pp. 15,
/// 62)[^160], or with half the cream scalded to keep it from whipping (Rorer, 1913, "Foreword",
/// "Philadelphia Ice Creams")[^159]. Underbelly uses the name in that sense only (Raphaelson, 2023,
/// January)[^38], while Cree's own is cooked and stabilized (Cree, 2017, pp. 178, 180)[^6]. The
/// [normal](IceCreamBase::Normal) base, the default, takes what lies between egg-free and custard.
/// The US standard names ice cream with at least 1.4% egg yolk solids frozen custard, or French ice
/// cream, and keeps other ice cream below it, with no name for Philadelphia style
/// (U.S. FDA, CFR 21, 135.110)[^52]. Sci-Cream's [custard line](CUSTARD_YOLK_SOLIDS_LINE) sits
/// higher, at Cree's custard minimum.
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/38.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
#[doc = include_str!("../../docs/references/index/158.md")]
#[doc = include_str!("../../docs/references/index/159.md")]
#[doc = include_str!("../../docs/references/index/160.md")]
#[cfg_attr(feature = "wasm", wasm_bindgen(js_name = "TsIceCreamBase"))]
#[derive(EnumIter, Default, Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum IceCreamBase {
    /// Made without eggs but for a trace, [`EGG_FREE_EGG_SOLIDS_LINE`], as Philadelphia style is
    EggFree,
    /// The default: a little yolk for texture, if any, as in Underbelly's Standard Base
    #[default]
    Normal,
    /// Custard, or French ice cream: built on yolk, at or above [`CUSTARD_YOLK_SOLIDS_LINE`]
    Custard,
}

/// What a gelato's base is built on: white, without egg, or yellow, with yolk
///
/// Italian gelato makers call them the _base bianca_, or _base latte_, and the _base gialla_, or
/// _base all'uovo_. Corvitto's families split the same way: white creams, _crema bianca_, whose
/// ingredients take no egg (Corvitto, 2005, p. 147)[^3], and egg yolk creams, _crema all'uovo_,
/// built on yolk (Corvitto, 2005, p. 175)[^3].
#[doc = include_str!("../../docs/references/index/3.md")]
#[cfg_attr(feature = "wasm", wasm_bindgen(js_name = "TsGelatoBase"))]
#[derive(EnumIter, Default, Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum GelatoBase {
    /// The white base, _base bianca_: without eggs but for a trace, [`EGG_FREE_EGG_SOLIDS_LINE`]
    #[default]
    White,
    /// The yellow base, _base gialla_: made with egg yolk, past the trace
    Yellow,
}

/// An added ingredient that shifts a mix's balance, any number per [`Profile`]
#[cfg_attr(feature = "wasm", wasm_bindgen(js_name = "TsFlavor"))]
#[derive(EnumIter, Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum Flavor {
    /// Chocolate or cocoa
    Chocolate,
    /// Nuts, as pastes or butters
    Nut,
    /// Spirits, liqueurs, or wine
    Alcohol,
}

/// The facet value an entry belongs to, naming where a [`RangeRule`] comes from
///
/// Facets order as their entries apply: styles, tiers, bases, then flavors.
#[derive(Hash, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum Facet {
    /// A style's entry
    Style(Style),
    /// A tier's entry
    Tier(Tier),
    /// A base's entry
    Base(Base),
    /// A flavor's entry
    Flavor(Flavor),
}

/// The keys a base owns: egg solids, as yolk and white, and their parts
const BASE_KEYS: &[CompKey] = &[
    CompKey::EggSolids,
    CompKey::EggFat,
    CompKey::EggSNF,
    CompKey::EggProteins,
    CompKey::YolkSolids,
    CompKey::YolkProteins,
    CompKey::WhiteSolids,
    CompKey::WhiteProteins,
];

impl StyleProfile {
    /// The tier, where the style takes one and one is given
    #[must_use]
    pub const fn tier(self) -> Option<Tier> {
        match self {
            Self::IceCream { tier: Some(tier), .. } => Some(Tier::IceCream(tier)),
            Self::FrozenYogurt { tier: Some(tier) } => Some(Tier::FrozenYogurt(tier)),
            Self::IceCream { tier: None, .. }
            | Self::FrozenYogurt { tier: None }
            | Self::Gelato { .. }
            | Self::Sherbet
            | Self::Sorbet => None,
        }
    }

    /// The base, where the style takes one
    #[must_use]
    pub const fn base(self) -> Option<Base> {
        match self {
            Self::IceCream { base, .. } => Some(Base::IceCream(base)),
            Self::Gelato { base } => Some(Base::Gelato(base)),
            Self::FrozenYogurt { .. } | Self::Sherbet | Self::Sorbet => None,
        }
    }
}

impl Tier {
    /// The style this tier belongs to
    #[must_use]
    pub const fn style(self) -> Style {
        match self {
            Self::IceCream(_) => Style::IceCream,
            Self::FrozenYogurt(_) => Style::FrozenYogurt,
        }
    }
}

impl Base {
    /// The style this base belongs to
    #[must_use]
    pub const fn style(self) -> Style {
        match self {
            Self::IceCream(_) => Style::IceCream,
            Self::Gelato(_) => Style::Gelato,
        }
    }

    /// The keys only a base's entry may set, the egg keys
    #[must_use]
    pub const fn exclusive_keys() -> &'static [CompKey] {
        BASE_KEYS
    }
}

impl Flavor {
    /// The keys only this flavor's entry may set, those under its source
    #[must_use]
    pub const fn exclusive_keys(self) -> &'static [CompKey] {
        match self {
            Self::Chocolate => &[CompKey::CocoaSolids, CompKey::CocoaButter, CompKey::CocoaSNF],
            Self::Nut => &[CompKey::NutSolids, CompKey::NutFat, CompKey::NutSNF],
            Self::Alcohol => &[CompKey::Alcohol, CompKey::ABV],
        }
    }
}

impl Facet {
    /// The keys only this facet's entry may set; none for a style or tier, whose keys are shared
    #[must_use]
    pub const fn exclusive_keys(self) -> &'static [CompKey] {
        match self {
            Self::Style(_) | Self::Tier(_) => &[],
            Self::Base(_) => Base::exclusive_keys(),
            Self::Flavor(flavor) => flavor.exclusive_keys(),
        }
    }
}

/// What a mix is, for [`compose_ranges`]: its style, with its tier and base, and its flavors
///
/// # Example
///
/// ```
/// # fn main() -> Result<(), Box<dyn std::error::Error>> {
/// use sci_cream::profiles::{
///     Base, Facet, Flavor, IceCreamBase, IceCreamTier, Profile, Style, StyleProfile, Tier,
/// };
///
/// let style = StyleProfile::IceCream {
///     tier: Some(IceCreamTier::Premium),
///     base: IceCreamBase::default(),
/// };
/// let profile = Profile::new(style).with_flavors(&[Flavor::Nut]);
///
/// assert_eq!(
///     profile.facets()?,
///     [
///         Facet::Style(Style::IceCream),
///         Facet::Tier(Tier::IceCream(IceCreamTier::Premium)),
///         Facet::Base(Base::IceCream(IceCreamBase::Normal)),
///         Facet::Flavor(Flavor::Nut),
///     ]
/// );
/// # Ok(()) }
/// ```
#[derive(PartialEq, Eq, Serialize, Deserialize, Clone, Debug)]
pub struct Profile {
    /// The style, with its tier and base
    #[serde(flatten)]
    pub style: StyleProfile,
    /// The flavors, a set: order doesn't matter, and each may appear once
    pub flavors: Vec<Flavor>,
}

impl Profile {
    /// A profile of `style` alone, with no flavors
    #[must_use]
    pub const fn new(style: StyleProfile) -> Self {
        Self {
            style,
            flavors: Vec::new(),
        }
    }

    /// Sets the flavors, consuming `self`
    #[must_use]
    pub fn with_flavors(mut self, flavors: &[Flavor]) -> Self {
        self.flavors = flavors.to_vec();
        self
    }

    /// The facets whose entries make up this profile, in the order they apply: the style, its
    /// tier, its base, then its flavors, in [`Flavor`] order
    ///
    /// # Errors
    ///
    /// Returns [`Error::InvalidProfile`] for a profile that fails [validation](Profile::validate).
    pub fn facets(&self) -> Result<Vec<Facet>> {
        self.validate()?;

        let mut facets = vec![Facet::Style(self.style.into())];
        facets.extend(self.style.tier().map(Facet::Tier));
        facets.extend(self.style.base().map(Facet::Base));
        let mut flavors = self.flavors.clone();
        flavors.sort_unstable();
        facets.extend(flavors.into_iter().map(Facet::Flavor));

        Ok(facets)
    }
}

impl Validate for Profile {
    /// Checks that no flavor repeats
    fn validate(&self) -> Result<()> {
        let flavors = &self.flavors;
        let repeat = flavors
            .iter()
            .enumerate()
            .find_map(|(i, f)| flavors[..i].contains(f).then_some(f));
        if let Some(flavor) = repeat {
            return Err(Error::InvalidProfile(format!("{flavor:?} appears more than once")));
        }
        Ok(())
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
pub(crate) mod tests {
    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::assert_eq;

    use super::*;

    /// Every style profile: each style, with no tier and with each it takes, and each base it takes
    pub(crate) fn every_style_profile() -> Vec<StyleProfile> {
        let ice_cream_tiers = || std::iter::once(None).chain(IceCreamTier::iter().map(Some));
        let ice_creams = ice_cream_tiers()
            .flat_map(|tier| IceCreamBase::iter().map(move |base| StyleProfile::IceCream { tier, base }));
        let gelatos = GelatoBase::iter().map(|base| StyleProfile::Gelato { base });
        let frozen_yogurts = std::iter::once(None)
            .chain(FrozenYogurtTier::iter().map(Some))
            .map(|tier| StyleProfile::FrozenYogurt { tier });

        ice_creams
            .chain(gelatos)
            .chain(frozen_yogurts)
            .chain([StyleProfile::Sherbet, StyleProfile::Sorbet])
            .collect()
    }

    /// Every tier, of each style that takes them
    pub(crate) fn every_tier() -> Vec<Tier> {
        IceCreamTier::iter()
            .map(Tier::IceCream)
            .chain(FrozenYogurtTier::iter().map(Tier::FrozenYogurt))
            .collect()
    }

    /// Every base, of each style that takes them
    pub(crate) fn every_base() -> Vec<Base> {
        IceCreamBase::iter()
            .map(Base::IceCream)
            .chain(GelatoBase::iter().map(Base::Gelato))
            .collect()
    }

    #[test]
    fn profile_facets_in_layer_order_with_flavors_sorted() {
        let profile = Profile::new(StyleProfile::Gelato {
            base: GelatoBase::Yellow,
        })
        .with_flavors(&[Flavor::Alcohol, Flavor::Chocolate]);

        assert_eq!(
            profile.facets().unwrap(),
            [
                Facet::Style(Style::Gelato),
                Facet::Base(Base::Gelato(GelatoBase::Yellow)),
                Facet::Flavor(Flavor::Chocolate),
                Facet::Flavor(Flavor::Alcohol),
            ]
        );
    }

    #[test]
    fn profile_facets_hold_its_style_tier_and_base() {
        for style in every_style_profile() {
            let facets = Profile::new(style).facets().unwrap();
            let tier = style.tier().map(Facet::Tier);
            let base = style.base().map(Facet::Base);
            let expected: Vec<Facet> = std::iter::once(Facet::Style(style.into()))
                .chain(tier)
                .chain(base)
                .collect();
            assert_eq!(facets, expected, "{style:?}");
            assert!(tier.is_none_or(|tier| matches!(tier, Facet::Tier(tier) if tier.style() == style.into())));
            assert!(base.is_none_or(|base| matches!(base, Facet::Base(base) if base.style() == style.into())));
        }
    }

    #[test]
    fn profile_deserializes_with_each_styles_defaults() {
        let profile = |json: &str| serde_json::from_str::<Profile>(json).unwrap();

        assert_eq!(
            profile(r#"{ "style": "IceCream", "flavors": [] }"#).style,
            StyleProfile::IceCream {
                tier: None,
                base: IceCreamBase::Normal,
            }
        );
        assert_eq!(
            profile(r#"{ "style": "Gelato", "flavors": [] }"#).style,
            StyleProfile::Gelato {
                base: GelatoBase::White,
            }
        );
        assert_eq!(
            profile(r#"{ "style": "IceCream", "tier": "Premium", "base": "Custard", "flavors": ["Nut"] }"#),
            Profile::new(StyleProfile::IceCream {
                tier: Some(IceCreamTier::Premium),
                base: IceCreamBase::Custard,
            })
            .with_flavors(&[Flavor::Nut])
        );
    }

    #[test]
    fn profile_serializes_without_an_absent_tier() {
        let json = |style| serde_json::to_value(Profile::new(style)).unwrap();

        assert_eq!(
            json(StyleProfile::IceCream {
                tier: None,
                base: IceCreamBase::Custard,
            }),
            serde_json::json!({ "style": "IceCream", "base": "Custard", "flavors": [] })
        );
        assert_eq!(
            json(StyleProfile::FrozenYogurt {
                tier: Some(FrozenYogurtTier::NonFat),
            }),
            serde_json::json!({ "style": "FrozenYogurt", "tier": "NonFat", "flavors": [] })
        );
    }

    #[test]
    fn profile_rejects_a_repeated_flavor() {
        let profile = Profile::new(StyleProfile::Sorbet).with_flavors(&[Flavor::Nut, Flavor::Alcohol, Flavor::Nut]);
        assert!(matches!(profile.validate(), Err(Error::InvalidProfile(_))));
    }

    #[test]
    fn styles_with_tiers_and_bases() {
        let styles_with = |has: fn(StyleProfile) -> bool| {
            let mut styles: Vec<Style> = every_style_profile()
                .into_iter()
                .filter(|&style| has(style))
                .map(Style::from)
                .collect();
            styles.dedup();
            styles
        };

        assert_eq!(styles_with(|style| style.tier().is_some()), [Style::IceCream, Style::FrozenYogurt]);
        assert_eq!(styles_with(|style| style.base().is_some()), [Style::IceCream, Style::Gelato]);
        assert_eq!(styles_with(|_| true), Style::iter().collect::<Vec<_>>());
    }

    #[test]
    fn exclusive_keys_are_disjoint_across_bases_and_flavors() {
        let mut facets = Flavor::iter().map(Facet::Flavor).collect::<Vec<_>>();
        facets.push(Facet::Base(Base::IceCream(IceCreamBase::Normal)));

        for (i, a) in facets.iter().enumerate() {
            for b in &facets[i + 1..] {
                let shared = a.exclusive_keys().iter().any(|key| b.exclusive_keys().contains(key));
                assert!(!shared, "{a:?} and {b:?} share keys");
            }
        }
        assert_eq!(Facet::Style(Style::IceCream).exclusive_keys(), []);
        assert_eq!(Facet::Tier(Tier::IceCream(IceCreamTier::Premium)).exclusive_keys(), []);
    }
}
