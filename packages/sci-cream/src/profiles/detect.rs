//! Detection of a mix's [`Profile`], its [`Base`] and [`Flavor`]s, from its composition, at
//! Sci-Cream's lines.

use strum::IntoEnumIterator;

use crate::{
    composition::{CompKey, Composition},
    constants::composition::egg::STD_SOLIDS_IN_EGG_YOLK,
    profiles::{Base, Flavor, GelatoBase, IceCreamBase, Profile, Style, StyleProfile},
};

/// Yolk solids at or above which an ice cream's base is [`IceCreamBase::Custard`], 2.5% of the mix
///
/// Cree's custard minimum, 5% egg yolk (Cree, 2017, p. 544)[^6], as the standard yolk's solids.
/// Underbelly's Standard Base falls below it, with two yolks a batch for texture and stability,
/// under 2% yolk solids (Raphaelson, 2016, May)[^7], and the reference custards run 3.9-5.5%. The
/// US standard's line for frozen custard is lower, 1.4% egg yolk solids (U.S. FDA, CFR 21,
/// 135.110)[^52]. The line is both the custard floor and the normal base's allowance, so detection
/// and ranges never disagree.
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/7.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
pub const CUSTARD_YOLK_SOLIDS_LINE: f64 = 5.0 * STD_SOLIDS_IN_EGG_YOLK;

/// Egg solids at or below which a base is egg-free, ice cream's [`IceCreamBase::EggFree`] or
/// gelato's [`GelatoBase::White`], 0.5% of the mix
///
/// Philadelphia style is made without eggs (Cree, 2017, p. 175)[^6], and Corvitto's white creams
/// take none (Corvitto, 2005, p. 147)[^3]; the line allows a trace of whites or yolk alike, chosen
/// by Sci-Cream. It is also the egg-free bases' allowance and the yellow base's floor, so detection
/// and ranges never disagree. The yellow base's yolk solids start at it too.
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
pub const EGG_FREE_EGG_SOLIDS_LINE: f64 = 0.5;

/// Cocoa solids non-fat at or above which a mix is [`Flavor::Chocolate`], 2% of the mix
///
/// Codex's standard for edible ices required a chocolate ice's flavor to come from nonfat cocoa
/// solids, as its final draft puts it (Codex, ALINORM 78/11, App. II, §7.1.3)[^155]; it was adopted
/// in 1981 and revoked in 1997 (Codex, n.d.)[^156]. Chocolate ice cream needs at least 2-2.5% of
/// them (Goff & Hartel, 2025, p. 107)[^20]. The reference chocolates run 4.2-8.8%.
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/155.md")]
#[doc = include_str!("../../docs/references/index/156.md")]
pub const CHOCOLATE_COCOA_SNF_LINE: f64 = 2.0;

/// Nut solids non-fat at or above which a mix is [`Flavor::Nut`], 2% of the mix
///
/// Chosen by Sci-Cream, as for chocolate; the reference nut recipes run 3.9-5.8%.
pub const NUT_SNF_LINE: f64 = 2.0;

/// Alcohol by volume at or above which a mix is [`Flavor::Alcohol`], 1.5%
///
/// Chosen by Sci-Cream above what a flavoring brings: vanilla extract brings up to 0.9% in the
/// reference recipes, and the booze recipes run 2.6-3.1%.
pub const ALCOHOL_ABV_LINE: f64 = 1.5;

/// The key and line at or above which a mix has `flavor`
const fn flavor_line(flavor: Flavor) -> (CompKey, f64) {
    match flavor {
        Flavor::Chocolate => (CompKey::CocoaSNF, CHOCOLATE_COCOA_SNF_LINE),
        Flavor::Nut => (CompKey::NutSNF, NUT_SNF_LINE),
        Flavor::Alcohol => (CompKey::ABV, ALCOHOL_ABV_LINE),
    }
}

/// A mix's base, one of those its style takes, or `None` for a style that takes none
///
/// - [`IceCreamBase::Custard`] at [`CUSTARD_YOLK_SOLIDS_LINE`] of yolk solids or above.
/// - [`IceCreamBase::EggFree`] and [`GelatoBase::White`] at [`EGG_FREE_EGG_SOLIDS_LINE`] of
///   egg solids or below.
/// - [`IceCreamBase::Normal`] and [`GelatoBase::Yellow`] otherwise.
#[must_use]
pub fn detect_base(style: Style, composition: &Composition) -> Option<Base> {
    match style {
        Style::IceCream => Some(Base::IceCream(detect_ice_cream_base(composition))),
        Style::Gelato => Some(Base::Gelato(detect_gelato_base(composition))),
        Style::FrozenYogurt | Style::Sherbet | Style::Sorbet => None,
    }
}

/// An ice cream's base, read from its yolk and egg solids
fn detect_ice_cream_base(composition: &Composition) -> IceCreamBase {
    if composition.get(CompKey::YolkSolids) >= CUSTARD_YOLK_SOLIDS_LINE {
        IceCreamBase::Custard
    } else if is_egg_free(composition) {
        IceCreamBase::EggFree
    } else {
        IceCreamBase::Normal
    }
}

/// A gelato's base, read from its egg solids
fn detect_gelato_base(composition: &Composition) -> GelatoBase {
    if is_egg_free(composition) {
        GelatoBase::White
    } else {
        GelatoBase::Yellow
    }
}

/// Whether a mix's egg solids are at [`EGG_FREE_EGG_SOLIDS_LINE`] or below
fn is_egg_free(composition: &Composition) -> bool {
    composition.get(CompKey::EggSolids) <= EGG_FREE_EGG_SOLIDS_LINE
}

/// The flavors of a mix, in [`Flavor`] order, each at its line or above
///
/// - [`Flavor::Chocolate`] at [`CHOCOLATE_COCOA_SNF_LINE`] of [`CompKey::CocoaSNF`]
/// - [`Flavor::Nut`] at [`NUT_SNF_LINE`] of [`CompKey::NutSNF`]
/// - [`Flavor::Alcohol`] at [`ALCOHOL_ABV_LINE`] of [`CompKey::ABV`]
#[must_use]
pub fn detect_flavors(composition: &Composition) -> Vec<Flavor> {
    Flavor::iter()
        .filter(|&flavor| {
            let (key, line) = flavor_line(flavor);
            composition.get(key) >= line
        })
        .collect()
}

/// What a mix of `style` reads as: its [base](detect_base), where the style takes one, and its
/// [flavors](detect_flavors), with no tier, which no composition places a mix in
#[must_use]
pub fn detect_profile(style: Style, composition: &Composition) -> Profile {
    let style = match style {
        Style::IceCream => StyleProfile::IceCream {
            tier: None,
            base: detect_ice_cream_base(composition),
        },
        Style::Gelato => StyleProfile::Gelato {
            base: detect_gelato_base(composition),
        },
        Style::FrozenYogurt => StyleProfile::FrozenYogurt { tier: None },
        Style::Sherbet => StyleProfile::Sherbet,
        Style::Sorbet => StyleProfile::Sorbet,
    };
    Profile::new(style).with_flavors(&detect_flavors(composition))
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
pub(crate) mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::assets::reference_recipe_properties;

    use super::*;
    use crate::{
        composition::{EggSolids, Fats, SimpleSolids, Solids},
        data::get_all_recipe_entry_ids,
        profiles::{
            Flavor::{Alcohol, Chocolate, Nut},
            Profile,
            Style::{FrozenYogurt, Gelato, IceCream, Sherbet, Sorbet},
            StyleProfile,
        },
    };

    /// An embedded reference recipe, with the style, base, and flavors its source describes
    pub(crate) struct ReferenceRecipe {
        pub author: &'static str,
        pub name: &'static str,
        /// The style and base, with no tier, as no source places one in a tier
        pub style: StyleProfile,
        pub flavors: &'static [Flavor],
    }

    impl ReferenceRecipe {
        const fn new(
            author: &'static str,
            name: &'static str,
            style: StyleProfile,
            flavors: &'static [Flavor],
        ) -> Self {
            Self {
                author,
                name,
                style,
                flavors,
            }
        }

        /// The recipe's profile
        pub(crate) fn profile(&self) -> Profile {
            Profile::new(self.style).with_flavors(self.flavors)
        }
    }

    const fn ice_cream(base: IceCreamBase) -> StyleProfile {
        StyleProfile::IceCream { tier: None, base }
    }

    const EGG_FREE: StyleProfile = ice_cream(IceCreamBase::EggFree);
    const NORMAL: StyleProfile = ice_cream(IceCreamBase::Normal);
    const CUSTARD: StyleProfile = ice_cream(IceCreamBase::Custard);
    const WHITE: StyleProfile = StyleProfile::Gelato {
        base: GelatoBase::White,
    };
    const YELLOW: StyleProfile = StyleProfile::Gelato {
        base: GelatoBase::Yellow,
    };

    /// Every embedded reference recipe, as its source describes it: a gelato where it says so,
    /// yellow where it takes yolk; a custard where it calls the recipe one or builds it on yolks;
    /// egg-free where an ice cream takes no egg; and its flavors by name
    pub(crate) const REFERENCE_RECIPES: &[ReferenceRecipe] = &[
        ReferenceRecipe::new("Corvitto", "White Cream, -11°C", WHITE, &[]),
        ReferenceRecipe::new("Corvitto", "White Cream, -18°C", WHITE, &[]),
        ReferenceRecipe::new("Corvitto", "Egg Yolk Cream, -11°C", YELLOW, &[]),
        ReferenceRecipe::new("Corvitto", "Egg Yolk Cream, -18°C", YELLOW, &[]),
        ReferenceRecipe::new("Dana Cree", "Blank Slate Custard Ice Cream", CUSTARD, &[]),
        ReferenceRecipe::new("Dana Cree", "Vanilla Ice Cream", CUSTARD, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Chocolate Ice Cream", CUSTARD, &[Chocolate]),
        ReferenceRecipe::new("Ice Cream Science", "Sweet Cream Ice Cream", CUSTARD, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Pistachio Ice Cream", CUSTARD, &[Nut]),
        ReferenceRecipe::new("Ice Cream Science", "Roasted Hazelnut Ice Cream", CUSTARD, &[Nut]),
        ReferenceRecipe::new("Ice Cream Science", "Roasted Almond Ice Cream", CUSTARD, &[Nut]),
        ReferenceRecipe::new("Ice Cream Science", "Vanilla Bean Ice Cream", CUSTARD, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Vanilla Bean Gelato", YELLOW, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Egg-free Vanilla Bean Ice Cream", EGG_FREE, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Ninja Creami NC301 Easy No-Cook Tres Leches (US)", EGG_FREE, &[]),
        ReferenceRecipe::new("Ice Cream Science", "Ninja Creami NC301 Easy No-Cook Tres Leches (UK)", EGG_FREE, &[]),
        ReferenceRecipe::new("Underbelly", "Standard Base", NORMAL, &[]),
        ReferenceRecipe::new("Underbelly", "French Variation", CUSTARD, &[]),
        ReferenceRecipe::new("Underbelly", "Light Variation", EGG_FREE, &[]),
        ReferenceRecipe::new("Underbelly", "\"Double Origin\" Chocolate Ice Cream", EGG_FREE, &[Chocolate]),
        ReferenceRecipe::new("Underbelly", "Single Origin Cocoa Ice Cream", EGG_FREE, &[Chocolate]),
        ReferenceRecipe::new("Underbelly", "Grand Marnier Ice Cream", NORMAL, &[Alcohol]),
        ReferenceRecipe::new("Underbelly", "Bourbon Smash Ice Cream", NORMAL, &[Alcohol]),
    ];

    fn yolk_solids(amount: f64) -> Composition {
        Composition::new().solids(Solids::new().egg(EggSolids::new().yolk(SimpleSolids::new().others(amount))))
    }

    #[test]
    fn ice_cream_base_is_custard_at_the_line() {
        let base = |yolk| detect_base(IceCream, &yolk_solids(yolk));
        assert_eq!(base(CUSTARD_YOLK_SOLIDS_LINE - 0.01), Some(Base::IceCream(IceCreamBase::Normal)));
        assert_eq!(base(CUSTARD_YOLK_SOLIDS_LINE), Some(Base::IceCream(IceCreamBase::Custard)));
    }

    #[test]
    fn ice_cream_base_is_egg_free_at_the_line_or_below() {
        let base = |yolk| detect_base(IceCream, &yolk_solids(yolk));
        assert_eq!(base(0.0), Some(Base::IceCream(IceCreamBase::EggFree)));
        assert_eq!(base(EGG_FREE_EGG_SOLIDS_LINE), Some(Base::IceCream(IceCreamBase::EggFree)));
        assert_eq!(base(EGG_FREE_EGG_SOLIDS_LINE + 0.01), Some(Base::IceCream(IceCreamBase::Normal)));
    }

    #[test]
    fn gelato_base_is_white_at_the_line_or_below_and_yellow_above() {
        let base = |yolk| detect_base(Gelato, &yolk_solids(yolk));
        assert_eq!(base(0.0), Some(Base::Gelato(GelatoBase::White)));
        assert_eq!(base(EGG_FREE_EGG_SOLIDS_LINE), Some(Base::Gelato(GelatoBase::White)));
        assert_eq!(base(EGG_FREE_EGG_SOLIDS_LINE + 0.01), Some(Base::Gelato(GelatoBase::Yellow)));
        assert_eq!(base(CUSTARD_YOLK_SOLIDS_LINE), Some(Base::Gelato(GelatoBase::Yellow)));
    }

    #[test]
    fn whites_alone_never_make_a_custard_but_count_as_egg() {
        let whites =
            Composition::new().solids(Solids::new().egg(EggSolids::new().white(SimpleSolids::new().others(10.0))));
        assert_eq!(detect_base(IceCream, &whites), Some(Base::IceCream(IceCreamBase::Normal)));
        assert_eq!(detect_base(Gelato, &whites), Some(Base::Gelato(GelatoBase::Yellow)));
    }

    #[test]
    fn a_style_detects_only_bases_it_takes() {
        for style in Style::iter() {
            for yolk in [0.0, EGG_FREE_EGG_SOLIDS_LINE + 0.01, CUSTARD_YOLK_SOLIDS_LINE] {
                let base = detect_base(style, &yolk_solids(yolk));
                let takes = match style {
                    IceCream | Gelato => base.is_some_and(|base| base.style() == style),
                    FrozenYogurt | Sherbet | Sorbet => base.is_none(),
                };
                assert!(takes, "{style:?} {yolk}: {base:?}");
            }
        }
    }

    #[test]
    fn flavors_at_their_lines() {
        assert_eq!(detect_flavors(&Composition::new()), []);

        let nut = |snf: f64| {
            Composition::new().solids(Solids::new().nut(SimpleSolids::new().fats(Fats::new().total(1.0)).others(snf)))
        };
        assert_eq_flt!(nut(NUT_SNF_LINE - 0.01).get(CompKey::NutSNF), NUT_SNF_LINE - 0.01);
        assert_eq!(detect_flavors(&nut(NUT_SNF_LINE - 0.01)), []);
        assert_eq!(detect_flavors(&nut(NUT_SNF_LINE)), [Nut]);
    }

    #[test]
    fn a_profile_is_its_style_with_the_detected_base_and_flavors_and_no_tier() {
        for style in Style::iter() {
            for yolk in [0.0, EGG_FREE_EGG_SOLIDS_LINE + 0.01, CUSTARD_YOLK_SOLIDS_LINE] {
                let composition = yolk_solids(yolk);
                let profile = detect_profile(style, &composition);
                assert_eq!(
                    (Style::from(profile.style), profile.style.tier(), profile.style.base(), profile.flavors),
                    (style, None, detect_base(style, &composition), detect_flavors(&composition)),
                    "{style:?} {yolk}"
                );
            }
        }
    }

    #[test]
    fn reference_recipes_cover_the_embedded_recipes() {
        let mut ids = get_all_recipe_entry_ids();
        let mut references: Vec<_> = REFERENCE_RECIPES
            .iter()
            .map(|recipe| format!("{}: {}", recipe.author, recipe.name))
            .collect();
        ids.sort();
        references.sort();
        assert_eq!(references, ids);
    }

    #[test]
    fn reference_recipes_get_the_base_and_flavors_their_sources_describe() {
        for recipe in REFERENCE_RECIPES {
            let composition = reference_recipe_properties(recipe.author, recipe.name).composition;
            assert_eq!(
                (detect_base(recipe.style.into(), &composition), detect_flavors(&composition)),
                (recipe.style.base(), recipe.flavors.to_vec()),
                "{}: {}",
                recipe.author,
                recipe.name
            );
        }
    }

    #[test]
    fn reference_recipes_get_the_profiles_their_sources_describe() {
        for recipe in REFERENCE_RECIPES {
            let composition = reference_recipe_properties(recipe.author, recipe.name).composition;
            assert_eq!(
                detect_profile(recipe.style.into(), &composition),
                recipe.profile(),
                "{}: {}",
                recipe.author,
                recipe.name
            );
        }
    }
}
