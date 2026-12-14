//! The built-in entries: each facet value's [`RangeRule`]s.
//!
//! The ranges are Sci-Cream's own, informed by the sources each entry's docs cite. A style's entry
//! sets every shared key it grades; a tier's sets fat, MSNF, and total solids; and a base's or
//! flavor's sets only the keys it owns (see [`Facet::exclusive_keys`]), adjusting shared ones.
//!
//! Rules several styles share are constants of their own: [`OTHER_FATS`], [`LACTOSE`],
//! [`SERVING_TEMP`], [`DAIRY_STABILIZERS`], [`DAIRY_EMULSIFIERS`], [`ICE_STABILIZERS`], and
//! [`EGG_FREE`], which the egg-free bases share.

use std::ops::RangeInclusive;

use crate::{
    composition::{
        CompKey::{
            Alcohol, CocoaButter, CocoaSNF, EggFat, EggSolids, Lactose, MSNF, MilkFat, NutFat, NutSNF, OtherFats, POD,
            Salt, TotalFats, TotalSNF, TotalSolids, YolkSolids,
        },
        RatioKey::{EmulsifiersPerFat, StabilizersPerWater},
    },
    constants::composition::{dairy::milk::STD_LACTOSE_IN_MSNF, egg::STD_SOLIDS_IN_EGG_YOLK},
    fpd::FpdKey::ServingTemp,
    profiles::{
        Base, Facet, Flavor, FrozenYogurtTier, GelatoBase, IceCreamBase, IceCreamTier, PropRange, RangeOp, RangeRule,
        Style, Tier,
        detect::{CHOCOLATE_COCOA_SNF_LINE, CUSTARD_YOLK_SOLIDS_LINE, EGG_FREE_EGG_SOLIDS_LINE, NUT_SNF_LINE},
    },
    properties::PropKey::{self, Comp, Fpd, Ratio},
};

#[cfg(doc)]
use crate::profiles::compose_ranges;

impl Facet {
    /// This facet's entry
    #[must_use]
    pub const fn rules(self) -> &'static [RangeRule] {
        match self {
            Self::Style(Style::IceCream) => STYLE_ICE_CREAM,
            Self::Style(Style::Gelato) => STYLE_GELATO,
            Self::Style(Style::FrozenYogurt) => STYLE_FROZEN_YOGURT,
            Self::Style(Style::Sherbet) => STYLE_SHERBET,
            Self::Style(Style::Sorbet) => STYLE_SORBET,
            Self::Tier(Tier::IceCream(IceCreamTier::NonFat)) => TIER_ICE_CREAM_NON_FAT,
            Self::Tier(Tier::IceCream(IceCreamTier::LowFat)) => TIER_ICE_CREAM_LOW_FAT,
            Self::Tier(Tier::IceCream(IceCreamTier::Light)) => TIER_ICE_CREAM_LIGHT,
            Self::Tier(Tier::IceCream(IceCreamTier::ReducedFat)) => TIER_ICE_CREAM_REDUCED_FAT,
            Self::Tier(Tier::IceCream(IceCreamTier::Economy)) => TIER_ICE_CREAM_ECONOMY,
            Self::Tier(Tier::IceCream(IceCreamTier::Standard)) => TIER_ICE_CREAM_STANDARD,
            Self::Tier(Tier::IceCream(IceCreamTier::Premium)) => TIER_ICE_CREAM_PREMIUM,
            Self::Tier(Tier::IceCream(IceCreamTier::SuperPremium)) => TIER_ICE_CREAM_SUPER_PREMIUM,
            Self::Tier(Tier::FrozenYogurt(FrozenYogurtTier::NonFat)) => TIER_FROZEN_YOGURT_NON_FAT,
            Self::Tier(Tier::FrozenYogurt(FrozenYogurtTier::Regular)) => TIER_FROZEN_YOGURT_REGULAR,
            Self::Base(Base::IceCream(IceCreamBase::EggFree)) => BASE_ICE_CREAM_EGG_FREE,
            Self::Base(Base::IceCream(IceCreamBase::Normal)) => BASE_ICE_CREAM_NORMAL,
            Self::Base(Base::IceCream(IceCreamBase::Custard)) => BASE_ICE_CREAM_CUSTARD,
            Self::Base(Base::Gelato(GelatoBase::White)) => BASE_GELATO_WHITE,
            Self::Base(Base::Gelato(GelatoBase::Yellow)) => BASE_GELATO_YELLOW,
            Self::Flavor(Flavor::Chocolate) => FLAVOR_CHOCOLATE,
            Self::Flavor(Flavor::Nut) => FLAVOR_NUT,
            Self::Flavor(Flavor::Alcohol) => FLAVOR_ALCOHOL,
        }
    }
}

// -------------------------------------------------------------------------------------------------
// Rules shared by several styles
// -------------------------------------------------------------------------------------------------

/// Every style's other fats, from no milk, egg, cocoa, or nut: 0-0.5%, a trace, Sci-Cream's choice
pub const OTHER_FATS: RangeRule = set(Comp(OtherFats), acceptable(0.0..=0.5));

/// Every style's lactose, up to 8.72%, ideally up to 6%
///
/// - Ideally up to 6%: Goff & Hartel put a mix's lactose at about 6% without whey, above which
///   sandiness grows likelier (Goff & Hartel, 2025, p. 304)[^20], and usually under 6-7% (Goff &
///   Hartel, 2025, p. 58)[^20].
/// - Up to 8.72%: the lactose of Goff & Hartel's 16% MSNF, at milk's [`STD_LACTOSE_IN_MSNF`], past
///   which lactose crystallizes most readily in storage at -10 to -15°C (Goff & Hartel, 2025,
///   p. 369)[^20]. Whey, richer in lactose than milk's MSNF, reaches it sooner.
#[doc = include_str!("../../docs/references/index/20.md")]
pub const LACTOSE: RangeRule = set(Comp(Lactose), acceptable(0.0..=16.0 * STD_LACTOSE_IN_MSNF).with_ideal(0.0..=6.0));

/// Ice cream's, gelato's, frozen yogurt's, and sherbet's serving temperature, -18°C to -10°C
///
/// - Down to -18°C: Corvitto's restaurant freezers, at -18 to -20°C, for which he balances each
///   recipe a second time (Corvitto, 2005, p. 33)[^3], and Clarke's typical serving temperature
///   (Clarke, 2004, p. 77)[^4].
/// - Up to -10°C: Reid & Arbuckle's judges preferred vanilla ice cream at -10°C, and found every
///   ice cream too warm at -7.8°C (Reid & Arbuckle, 1938, p. 32)[^161]. Corvitto's display cabinet
///   runs at -10 to -11°C at the tray's surface (Corvitto, 2005, p. 51)[^3], and Goff & Hartel's
///   serving freezer for gelato at -10 to -12°C (Goff & Hartel, 2025, p. 424)[^20].
/// - Between them: Reid & Arbuckle's most desirable serving temperature, -12.2°C, for ice creams
///   and sherbets alike (Reid & Arbuckle, 1938, pp. 32-33)[^161]; Underbelly's standard serving
///   temperature, -12 to -14°C (Raphaelson, 2016, May)[^7]; and ice cream's usual dipping cabinet,
///   -13 to -16°C, where sherbet should be as firm as ice cream (Goff & Hartel, 2025, p. 428)[^20].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/4.md")]
#[doc = include_str!("../../docs/references/index/7.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/161.md")]
pub const SERVING_TEMP: RangeRule = set(Fpd(ServingTemp), acceptable(-18.0..=-10.0));

/// Ice cream's, gelato's, and frozen yogurt's stabilizers per water, 0-0.55%, typically 0.24-0.34%
///
/// Underbelly's gums, 0-0.3% of the mix and typically 0.15-0.2%, per water at his 35-45%
/// solids (Raphaelson, 2016, May)[^7].
#[doc = include_str!("../../docs/references/index/7.md")]
pub const DAIRY_STABILIZERS: RangeRule =
    set(Ratio(StabilizersPerWater), acceptable(0.0..=0.55).with_ideal(0.24..=0.34));

/// Ice cream's and gelato's emulsifiers per fat, up to 2.5%
///
/// Emulsifiers at 1-2 g/kg (Raphaelson, 2023, January)[^38], up to 0.2% of the mix against 8% fat.
/// The base adds the lecithin of its yolk.
#[doc = include_str!("../../docs/references/index/38.md")]
pub const DAIRY_EMULSIFIERS: RangeRule = set(Ratio(EmulsifiersPerFat), acceptable(0.0..=2.5));

/// Sherbet's and sorbet's stabilizers per water, 0-0.8%, typically 0.55-0.78%
///
/// Goff & Hartel's 0.4-0.5%, per water at 28-36% solids: of stabilizers and emulsifiers in sherbet
/// (Goff & Hartel, 2025, Table 1.6, p. 13)[^20], and of pectin or other stabilizing gums in sorbet
/// (Goff & Hartel, 2025, p. 432)[^20].
#[doc = include_str!("../../docs/references/index/20.md")]
pub const ICE_STABILIZERS: RangeRule = set(Ratio(StabilizersPerWater), acceptable(0.0..=0.8).with_ideal(0.55..=0.78));

/// The egg-free bases' egg solids, up to a trace, [`EGG_FREE_EGG_SOLIDS_LINE`]
///
/// Ice cream's [`BASE_ICE_CREAM_EGG_FREE`] and gelato's [`BASE_GELATO_WHITE`] share it.
pub const EGG_FREE: RangeRule = set(Comp(EggSolids), acceptable(0.0..=EGG_FREE_EGG_SOLIDS_LINE));

// -------------------------------------------------------------------------------------------------
// Styles
// -------------------------------------------------------------------------------------------------

/// Ice cream's own ranges, for a profile with no tier: wide enough for every tier and for
/// Underbelly's master template, a general profile spanning egg-free bases to custard
///
/// - Total fat 0-30%, typically 12-20%: Underbelly's ceiling and typical band (Raphaelson, 2016,
///   May)[^7], with Goff & Hartel's non-fat ice cream, under 0.5%, at the floor (Goff & Hartel,
///   2025, Table 1.6, p. 13)[^20].
/// - Milk fat 0-20%: Cree's most, for Philadelphia style (Cree, 2017, p. 544)[^6], above
///   Underbelly's 18% (Raphaelson, 2016, May)[^7], with Goff & Hartel's non-fat ice cream at the
///   floor (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
/// - MSNF 5-15%, typically 10-12%: Underbelly's ceiling and typical band (Raphaelson, 2016,
///   May)[^7], with Goff & Hartel's super premium ice cream at the floor (Goff & Hartel, 2025,
///   Table 1.6, p. 13)[^20].
/// - Total solids 28-45%, typically 37-42%: Underbelly's ceiling and typical band (Raphaelson,
///   2016, May)[^7], with Goff & Hartel's non-fat and low-fat ice creams at the floor (Goff &
///   Hartel, 2025, Table 1.6, p. 13)[^20].
/// - Total solids non-fat 15-32%: Underbelly's range (Raphaelson, 2016, May)[^7].
/// - POD 12-22%: up to Cree's and Corvitto's 22% (Cree, 2017, p. 544)[^6], (Corvitto, 2005, p.
///   148)[^3]; down to just below Underbelly's [Standard Base](crate::docs::recipes#standard-base),
///   12.2%, the least sweet reference recipe without alcohol, and a point below Goff & Hartel's 13%
///   of sweeteners by weight (Goff & Hartel, 2025, Table 1.6, p. 13)[^20], which sweeten less than
///   sucrose where corn syrup solids join it.
/// - Salt up to 0.2%: Underbelly's ceiling (Raphaelson, 2016, May)[^7].
/// - Shared with other styles: [`DAIRY_STABILIZERS`], [`DAIRY_EMULSIFIERS`], [`LACTOSE`], and
///   [`SERVING_TEMP`].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/7.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const STYLE_ICE_CREAM: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(0.0..=30.0).with_ideal(12.0..=20.0)),
    set(Comp(MilkFat), acceptable(0.0..=20.0)),
    OTHER_FATS,
    set(Comp(MSNF), acceptable(5.0..=15.0).with_ideal(10.0..=12.0)),
    set(Comp(TotalSolids), acceptable(28.0..=45.0).with_ideal(37.0..=42.0)),
    set(Comp(TotalSNF), acceptable(15.0..=32.0)),
    set(Comp(POD), acceptable(12.0..=22.0)),
    set(Comp(Salt), acceptable(0.0..=0.2)),
    DAIRY_STABILIZERS,
    DAIRY_EMULSIFIERS,
    LACTOSE,
    SERVING_TEMP,
];

/// Gelato's ranges, from Corvitto's creams for a -11°C display cabinet and Goff & Hartel's gelato
///
/// - Total fat 4-12%: Goff & Hartel's 4-8% milk fat (Goff & Hartel, 2025, p. 23)[^20] and
///   Corvitto's 6-10% (Corvitto, 2005, p. 148)[^3], read as total fat, up to 12%, the top of
///   Underbelly's usual 5-12% (Underbelly, 2025, April)[^157]. Corvitto holds total fat at 8% as he
///   adds egg yolk, chocolate, or nuts (Corvitto, 2005, pp. 178, 244, 276)[^3].
/// - MSNF 7-10%: Goff & Hartel's 7.5% (Goff & Hartel, 2025, p. 423)[^20] to Corvitto's 10% of
///   skimmed milk solids at most (Corvitto, 2005, p. 148)[^3].
/// - Total solids 32-42%: Corvitto's creams, about 36% (Corvitto, 2005, p. 32)[^3], run 33-42%
///   across his white and fruit creams for -11°C and -18°C (Corvitto, 2005, pp. 150-231)[^3].
/// - POD 17-22%, Corvitto's sweetness, 18% for reference (Corvitto, 2005, p. 148)[^3].
/// - Shared with other styles: [`DAIRY_STABILIZERS`], [`DAIRY_EMULSIFIERS`], [`LACTOSE`], and
///   [`SERVING_TEMP`].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/157.md")]
pub const STYLE_GELATO: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(4.0..=12.0)),
    OTHER_FATS,
    set(Comp(MSNF), acceptable(7.0..=10.0)),
    set(Comp(TotalSolids), acceptable(32.0..=42.0)),
    set(Comp(POD), acceptable(17.0..=22.0)),
    DAIRY_STABILIZERS,
    DAIRY_EMULSIFIERS,
    LACTOSE,
    SERVING_TEMP,
];

/// Frozen yogurt's own ranges, for a profile with no tier: the span of Goff & Hartel's non-fat
/// and regular frozen yogurts
///
/// - Total fat 0-6% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20], the milk fat read as total fat.
/// - MSNF 9-14% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
/// - Total solids 28-36% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
/// - POD 15-25%: Goff & Hartel's 15-17% of sweeteners (Goff & Hartel, 2025, Table 1.6, p.
///   13)[^20] to Cree's ideal 23-25% of sugar (Cree, 2017, p. 545)[^6].
/// - Shared with other styles: [`DAIRY_STABILIZERS`], [`LACTOSE`], and [`SERVING_TEMP`].
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const STYLE_FROZEN_YOGURT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(0.0..=6.0)),
    OTHER_FATS,
    set(Comp(MSNF), acceptable(9.0..=14.0)),
    set(Comp(TotalSolids), acceptable(28.0..=36.0)),
    set(Comp(POD), acceptable(15.0..=25.0)),
    DAIRY_STABILIZERS,
    LACTOSE,
    SERVING_TEMP,
];

/// Sherbet's ranges, from Goff & Hartel's table and the US standard
///
/// - Milk fat 1-2% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20], also the US standard's (U.S. FDA,
///   CFR 21, 135.140)[^52]. Milk fat is set, not total fat, so a flavor's fat adds to it.
/// - MSNF 1-3% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
/// - Total solids 28-34% (Goff & Hartel, 2025, Table 1.6, p. 13)[^20].
/// - POD 20-27%, ideally 23-25%: Cree's added sugar, by weight (Cree, 2017, p. 545)[^6].
/// - Shared with other styles: [`ICE_STABILIZERS`], [`LACTOSE`], and [`SERVING_TEMP`].
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
pub const STYLE_SHERBET: &[RangeRule] = &[
    set(Comp(MilkFat), acceptable(1.0..=2.0)),
    OTHER_FATS,
    set(Comp(MSNF), acceptable(1.0..=3.0)),
    set(Comp(TotalSolids), acceptable(28.0..=34.0)),
    set(Comp(POD), acceptable(20.0..=27.0).with_ideal(23.0..=25.0)),
    ICE_STABILIZERS,
    LACTOSE,
    SERVING_TEMP,
];

/// Sorbet's ranges: a fruit or water ice, with no more than a trace of dairy
///
/// - Milk fat 0-0.5%, a trace: US standards give water ices none (U.S. FDA, CFR 21, 135.160)[^52],
///   and sherbet at least 1% (U.S. FDA, CFR 21, 135.140)[^52].
/// - MSNF 0-0.5%, a trace: US standards give water ices none (U.S. FDA, CFR 21, 135.160)[^52], and
///   sherbet at least 1% (U.S. FDA, CFR 21, 135.140)[^52].
/// - Total solids 28-36%: Goff & Hartel's 28-32% of sugar (Goff & Hartel, 2025, p. 432)[^20], plus
///   the fruit's own solids. Corvitto's tea and herb sorbets, which take no fruit, run 29-33%
///   (Corvitto, 2005, pp. 316-323)[^3].
/// - POD 20-28%: Corvitto sweetens fruit, tea, and herb sorbets to 23% (Corvitto, 2005, pp.
///   196-211, 316-323)[^3]; Goff & Hartel's 28-32% of sugar, by weight, sweetens less where
///   dextrose or glucose syrup joins the sucrose.
/// - Serving temperature -14°C to -10°C: Goff & Hartel serve sorbets at about -10°C, apart from
///   ice cream (Goff & Hartel, 2025, pp. 432-433)[^20], and Underbelly at -12 to -14°C
///   (Raphaelson, 2019, July)[^35]. Corvitto balances sorbets for -18°C freezers too (Corvitto,
///   2005, pp. 196-211)[^3], but sorbet, freezing harder than ice cream, is softened before serving
///   (Lebovitz, 2018, p. 211)[^160].
/// - Shared with other styles: [`ICE_STABILIZERS`] and [`LACTOSE`].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/35.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
#[doc = include_str!("../../docs/references/index/160.md")]
pub const STYLE_SORBET: &[RangeRule] = &[
    set(Comp(MilkFat), acceptable(0.0..=0.5)),
    set(Comp(MSNF), acceptable(0.0..=0.5)),
    OTHER_FATS,
    set(Comp(TotalSolids), acceptable(28.0..=36.0)),
    set(Comp(POD), acceptable(20.0..=28.0)),
    ICE_STABILIZERS,
    LACTOSE,
    set(Fpd(ServingTemp), acceptable(-14.0..=-10.0)),
];

// -------------------------------------------------------------------------------------------------
// Tiers
// -------------------------------------------------------------------------------------------------

/// Non-fat ice cream: total fat under 0.5%, MSNF 12-14%, and total solids 28-32% (Goff & Hartel,
/// 2025, Table 1.6, p. 13)[^20]
///
/// Each ice cream tier is a row of Goff & Hartel's table, its milk fat read as total fat, the same
/// for the plain mixes it describes; a flavor's fat then takes its share of the same band.
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_NON_FAT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(0.0..=0.5)),
    set(Comp(MSNF), acceptable(12.0..=14.0)),
    set(Comp(TotalSolids), acceptable(28.0..=32.0)),
];

/// Low-fat ice cream: total fat 2-5%, MSNF 12-14%, and total solids 28-32% (Goff & Hartel, 2025,
/// Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_LOW_FAT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(2.0..=5.0)),
    set(Comp(MSNF), acceptable(12.0..=14.0)),
    set(Comp(TotalSolids), acceptable(28.0..=32.0)),
];

/// Light ice cream: total fat 5-7%, MSNF 11-12%, and total solids 30-35% (Goff & Hartel, 2025,
/// Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_LIGHT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(5.0..=7.0)),
    set(Comp(MSNF), acceptable(11.0..=12.0)),
    set(Comp(TotalSolids), acceptable(30.0..=35.0)),
];

/// Reduced-fat ice cream: total fat 7-9%, MSNF 10-12%, and total solids 32-36% (Goff & Hartel,
/// 2025, Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_REDUCED_FAT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(7.0..=9.0)),
    set(Comp(MSNF), acceptable(10.0..=12.0)),
    set(Comp(TotalSolids), acceptable(32.0..=36.0)),
];

/// Economy ice cream: total fat 10-11%, MSNF 10-11%, and total solids 35-36% (Goff & Hartel, 2025,
/// Table 1.6, p. 13)[^20]
///
/// Goff & Hartel give the fat as 10%, ice cream's legal minimum; the band runs a point above it,
/// Sci-Cream's choice, as a single value is a range no mix could keep to.
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_ECONOMY: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(10.0..=11.0)),
    set(Comp(MSNF), acceptable(10.0..=11.0)),
    set(Comp(TotalSolids), acceptable(35.0..=36.0)),
];

/// Standard ice cream: total fat 10-12%, MSNF 9-10%, and total solids 36-38% (Goff & Hartel, 2025,
/// Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_STANDARD: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(10.0..=12.0)),
    set(Comp(MSNF), acceptable(9.0..=10.0)),
    set(Comp(TotalSolids), acceptable(36.0..=38.0)),
];

/// Premium ice cream: total fat 12-14%, MSNF 8-10%, and total solids 38-40% (Goff & Hartel, 2025,
/// Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_PREMIUM: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(12.0..=14.0)),
    set(Comp(MSNF), acceptable(8.0..=10.0)),
    set(Comp(TotalSolids), acceptable(38.0..=40.0)),
];

/// Super premium ice cream: total fat 14-18%, MSNF 5-8%, and total solids 40-42% (Goff & Hartel,
/// 2025, Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_ICE_CREAM_SUPER_PREMIUM: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(14.0..=18.0)),
    set(Comp(MSNF), acceptable(5.0..=8.0)),
    set(Comp(TotalSolids), acceptable(40.0..=42.0)),
];

/// Non-fat frozen yogurt: total fat under 0.5%, MSNF 9-14%, and total solids 28-32% (Goff &
/// Hartel, 2025, Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_FROZEN_YOGURT_NON_FAT: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(0.0..=0.5)),
    set(Comp(MSNF), acceptable(9.0..=14.0)),
    set(Comp(TotalSolids), acceptable(28.0..=32.0)),
];

/// Regular frozen yogurt: total fat 3-6%, MSNF 9-13%, and total solids 30-36% (Goff & Hartel,
/// 2025, Table 1.6, p. 13)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const TIER_FROZEN_YOGURT_REGULAR: &[RangeRule] = &[
    set(Comp(TotalFats), acceptable(3.0..=6.0)),
    set(Comp(MSNF), acceptable(9.0..=13.0)),
    set(Comp(TotalSolids), acceptable(30.0..=36.0)),
];

// -------------------------------------------------------------------------------------------------
// Bases
// -------------------------------------------------------------------------------------------------

/// Fat per yolk solids of the leanest embedded egg, USDA's frozen pasteurized yolk: 25.1% fat in
/// 43.9% solids
///
/// (USDA, 2019, "Egg, yolk, raw, frozen, pasteurized")[^547]
#[expect(clippy::doc_markdown)] // _FoodData_ false positive
#[doc = include_str!("../../docs/references/index/547.md")]
const LEANEST_YOLK_FAT_IN_YOLK_SOLIDS: f64 = 25.1 / (100.0 - 56.1);

/// Fat per yolk solids of the fattest embedded egg, Goff & Hartel's yolk: 33% fat in 51.2% solids
///
/// (Goff & Hartel, 2025, Table 3.2, p. 48)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
const FATTEST_YOLK_FAT_IN_YOLK_SOLIDS: f64 = 33.0 / (100.0 - 48.8);

/// The egg fat that yolk solids in `range` carry, bounds and band alike: at each floor as the
/// leanest yolk's fat, at each ceiling as the fattest's
const fn yolk_fat(range: &PropRange) -> PropRange {
    const fn fat(solids: &RangeInclusive<f64>) -> RangeInclusive<f64> {
        *solids.start() * LEANEST_YOLK_FAT_IN_YOLK_SOLIDS..=*solids.end() * FATTEST_YOLK_FAT_IN_YOLK_SOLIDS
    }

    PropRange {
        acceptable: fat(&range.acceptable),
        ideal: match &range.ideal {
            Some(ideal) => Some(fat(ideal)),
            None => None,
        },
    }
}

/// Yolk solids of Cree's custard chart, from her yolk by weight: 5% at least, the custard line,
/// ideally 9-12%, and 15% at most
///
/// (Cree, 2017, p. 544)[^6]
#[doc = include_str!("../../docs/references/index/6.md")]
const CREE_YOLK_SOLIDS: PropRange = acceptable(CUSTARD_YOLK_SOLIDS_LINE..=15.0 * STD_SOLIDS_IN_EGG_YOLK)
    .with_ideal(9.0 * STD_SOLIDS_IN_EGG_YOLK..=12.0 * STD_SOLIDS_IN_EGG_YOLK);

/// Yolk solids of Corvitto's egg yolk creams, his 80-100 g of yolk per kg
///
/// (Corvitto, 2005, p. 178)[^3]
#[doc = include_str!("../../docs/references/index/3.md")]
const CORVITTO_YOLK_SOLIDS: RangeInclusive<f64> = 8.0 * STD_SOLIDS_IN_EGG_YOLK..=10.0 * STD_SOLIDS_IN_EGG_YOLK;

/// Yolk solids of the normal base: up to the custard line
const NORMAL_YOLK_SOLIDS: PropRange = acceptable(0.0..=CUSTARD_YOLK_SOLIDS_LINE);

/// Yolk solids of gelato's yellow base: from the egg-free line to Corvitto's top, ideally his range
const YELLOW_YOLK_SOLIDS: PropRange =
    acceptable(EGG_FREE_EGG_SOLIDS_LINE..=*CORVITTO_YOLK_SOLIDS.end()).with_ideal(CORVITTO_YOLK_SOLIDS);

/// Ice cream's egg-free base: egg up to a trace, [`EGG_FREE_EGG_SOLIDS_LINE`]
///
/// - Egg solids up to the line, as [`EGG_FREE`] sets them: Philadelphia style is made without eggs
///   (Cree, 2017, p. 175)[^6].
/// - Emulsifiers per fat as the style sets them, with no yolk lecithin to allow for.
#[doc = include_str!("../../docs/references/index/6.md")]
pub const BASE_ICE_CREAM_EGG_FREE: &[RangeRule] = &[EGG_FREE];

/// Ice cream's normal base, the default: yolk up to the [custard line](CUSTARD_YOLK_SOLIDS_LINE)
///
/// A little yolk for texture and stability, as in Underbelly's Standard Base (Raphaelson, 2016,
/// May)[^7], or none: what lies between Cree's Philadelphia style, made without eggs, and her
/// custard (Cree, 2017, pp. 175, 544)[^6], and what the US standard calls custard from 1.4% yolk
/// solids (U.S. FDA, CFR 21, 135.110)[^52].
///
/// - Yolk solids up to the line.
/// - Egg fat up to the fat of the fattest embedded yolk's solids at the line.
/// - Emulsifiers per fat up 3 points, for the lecithin of yolk below the line, chosen by
///   Sci-Cream: 2.5% yolk solids carry 0.48% lecithin, under 5% of a 10% fat mix.
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/7.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
pub const BASE_ICE_CREAM_NORMAL: &[RangeRule] = &[
    set(Comp(YolkSolids), NORMAL_YOLK_SOLIDS),
    set(Comp(EggFat), yolk_fat(&NORMAL_YOLK_SOLIDS)),
    shift(Ratio(EmulsifiersPerFat), (0.0, 3.0)),
];

/// Ice cream's custard base: yolk from the [custard line](CUSTARD_YOLK_SOLIDS_LINE) to Cree's most
///
/// - Yolk solids from Cree's 5% yolk, the line, to her 15%, ideally 9-12% (Cree, 2017, p. 544)[^6],
///   as the standard yolk's solids.
/// - Egg fat from Cree's 5% yolk, the line, to her 15%, ideally 9-12% (Cree, 2017, p. 544)[^6], as
///   the leanest embedded yolk's fat at each floor and the fattest's at each ceiling.
/// - MSNF lower by up to 3 points: Cree's custard chart sits 1-2 points below her Philadelphia
///   style's (Cree, 2017, p. 544)[^6], and Underbelly's French Variation 4.5 points below his
///   Standard Base (Raphaelson, 2016, May)[^7].
/// - Emulsifiers per fat up 12 points, for yolk lecithin, chosen by Sci-Cream: 7.5% yolk solids
///   carry 1.4% lecithin, 14% of a 10% fat mix. The reference custards run 5.6-11.6%.
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/7.md")]
pub const BASE_ICE_CREAM_CUSTARD: &[RangeRule] = &[
    set(Comp(YolkSolids), CREE_YOLK_SOLIDS),
    set(Comp(EggFat), yolk_fat(&CREE_YOLK_SOLIDS)),
    shift(Comp(MSNF), (-3.0, 0.0)),
    shift(Ratio(EmulsifiersPerFat), (0.0, 12.0)),
];

/// Gelato's white base, _base bianca_, the default: egg up to a trace, [`EGG_FREE_EGG_SOLIDS_LINE`]
///
/// - Egg solids up to the line, as [`EGG_FREE`] sets them: Corvitto's white creams take no egg
///   (Corvitto, 2005, p. 147)[^3].
/// - Emulsifiers per fat as the style sets them, with no yolk lecithin to allow for.
#[doc = include_str!("../../docs/references/index/3.md")]
pub const BASE_GELATO_WHITE: &[RangeRule] = &[EGG_FREE];

/// Gelato's yellow base, _base gialla_: egg past the trace, [`EGG_FREE_EGG_SOLIDS_LINE`], as yolk
///
/// - Egg solids from the line up to Corvitto's 100 g of yolk per kg of mix, as the standard yolk's
///   solids (Corvitto, 2005, p. 178)[^3], above Goff & Hartel's typical gelato, with up to 4% yolk
///   solids (Goff & Hartel, 2025, p. 423)[^20].
/// - Yolk solids from the line up to the same, ideally Corvitto's 80-100 g of yolk per kg
///   (Corvitto, 2005, p. 178)[^3], as the standard yolk's solids. Egg white alone makes no base:
///   Corvitto would remove fresh egg white from gelato altogether (Corvitto, 2005, p. 87)[^3].
/// - Egg fat from the line up to the same, ideally Corvitto's, as the leanest embedded yolk's fat
///   at each floor and the fattest's at each ceiling.
/// - MSNF as the style sets it: Corvitto's egg yolk cream keeps his white cream's MSNF (Corvitto,
///   2005, pp. 150, 180)[^3].
/// - Emulsifiers per fat up 12 points, for yolk lecithin, chosen by Sci-Cream: Corvitto's 5% yolk
///   solids carry 0.95% lecithin, 12% of his 8% fat, and his yolk needs no other emulsifier
///   (Corvitto, 2005, p. 178)[^3].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const BASE_GELATO_YELLOW: &[RangeRule] = &[
    set(Comp(EggSolids), acceptable(EGG_FREE_EGG_SOLIDS_LINE..=*CORVITTO_YOLK_SOLIDS.end())),
    set(Comp(YolkSolids), YELLOW_YOLK_SOLIDS),
    set(Comp(EggFat), yolk_fat(&YELLOW_YOLK_SOLIDS)),
    shift(Ratio(EmulsifiersPerFat), (0.0, 12.0)),
];

// -------------------------------------------------------------------------------------------------
// Flavors
// -------------------------------------------------------------------------------------------------

/// Chocolate: its cocoa solids, and the sugar and solids that come with them
///
/// - Cocoa solids non-fat 2-10%: from the least chocolate ice cream needs, 2-2.5% (Goff & Hartel,
///   2025, p. 107)[^20], also the detection line, [`CHOCOLATE_COCOA_SNF_LINE`]; up to a ceiling
///   chosen above the reference chocolates' 8.8%.
/// - Cocoa butter up to 6%, chosen by Sci-Cream: 15% of a 70% dark chocolate. Its fat counts
///   against the total fat of the style or tier, taking milk fat's place.
/// - Total solids up 3-5 points: Goff & Hartel's chocolate mixes against their plain ones at the
///   same fat (Goff & Hartel, 2025, Table 4.2, p. 106, and Table 2.3, p. 23)[^20].
/// - MSNF down by up to 2 points: Corvitto cuts skimmed milk powder by 2% for the water cocoa
///   takes up (Corvitto, 2005, p. 244)[^3]; Underbelly's chocolates run lower still.
/// - POD up 1-7 points, for the cocoa's bitterness: Goff & Hartel add the cocoa's weight in sucrose
///   (Goff & Hartel, 2025, p. 106)[^20], Underbelly's chocolates sweeten 2 points above his base
///   (Raphaelson, 2018, September)[^81], and Corvitto's dark chocolate creams 6.5-7 points above
///   his white cream (Corvitto, 2005, pp. 251, 260)[^3].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/81.md")]
pub const FLAVOR_CHOCOLATE: &[RangeRule] = &[
    set(Comp(CocoaSNF), acceptable(CHOCOLATE_COCOA_SNF_LINE..=10.0)),
    set(Comp(CocoaButter), acceptable(0.0..=6.0)),
    shift(Comp(TotalSolids), (3.0, 5.0)),
    shift(Comp(MSNF), (-2.0, 0.0)),
    shift(Comp(POD), (1.0, 7.0)),
];

/// Nuts: their solids, and the sugar that offsets their fat's hardening
///
/// - Nut solids non-fat 2-8%, chosen by Sci-Cream: from the detection line, [`NUT_SNF_LINE`], past
///   the reference nut recipes' 3.9-5.8%.
/// - Nut fat up to 8%, chosen by Sci-Cream: past the reference nut recipes' 5.2-7.0%. It counts
///   against the total fat of the style or tier, as Corvitto counts the paste's fat in his 8%
///   (Corvitto, 2005, p. 276)[^3].
/// - Total solids up 2-6 points: Corvitto's hazelnut creams run 2.7-3.2 points above his white
///   creams (Corvitto, 2005, pp. 150-151, 278-279)[^3], and the reference nut recipes 6.6.
/// - MSNF down by up to 2 points: Corvitto limits skimmed milk powder to 8% above 42% solids
///   (Corvitto, 2005, p. 276)[^3].
/// - POD up to 6 points, offsetting the hardening of nut fat: Corvitto's hazelnut and nougat creams
///   sweeten 5.6-5.9 points above his white cream (Corvitto, 2005, pp. 276-280)[^3].
#[doc = include_str!("../../docs/references/index/3.md")]
pub const FLAVOR_NUT: &[RangeRule] = &[
    set(Comp(NutSNF), acceptable(NUT_SNF_LINE..=8.0)),
    set(Comp(NutFat), acceptable(0.0..=8.0)),
    shift(Comp(TotalSolids), (2.0, 6.0)),
    shift(Comp(MSNF), (-2.0, 0.0)),
    shift(Comp(POD), (0.0, 6.0)),
];

/// Alcohol: spirits, liqueurs, or wine, whose antifreeze power displaces sugar's
///
/// - Alcohol up to 3% by weight (Raphaelson, 2016, December)[^82].
/// - POD capped at 16%, Corvitto's most for liquor sorbets (Corvitto, 2005, p. 378)[^3], and its
///   floor lowered by 30%: Corvitto sweetens his liquor sorbets to 16% against 23% for his fruit
///   ones (Corvitto, 2005, pp. 196, 380)[^3], 0.7 times.
/// - Stabilizers per water up to 25% more: Underbelly adds 20-25% more locust bean gum
///   (Raphaelson, 2016, December)[^82], and Corvitto 25% more stabilizer to liquor sorbets
///   (Corvitto, 2005, p. 378)[^3].
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/82.md")]
pub const FLAVOR_ALCOHOL: &[RangeRule] = &[
    set(Comp(Alcohol), acceptable(0.0..=3.0)),
    scale(Comp(POD), (0.7, 1.0)),
    clamp_max(Comp(POD), 16.0),
    scale(Ratio(StabilizersPerWater), (1.0, 1.25)),
];

// -------------------------------------------------------------------------------------------------
// Rule builders
// -------------------------------------------------------------------------------------------------

const fn acceptable(range: RangeInclusive<f64>) -> PropRange {
    PropRange::new(range)
}

const fn set(key: PropKey, range: PropRange) -> RangeRule {
    RangeRule {
        key,
        op: RangeOp::Set(range),
    }
}

const fn scale(key: PropKey, (min, max): (f64, f64)) -> RangeRule {
    RangeRule {
        key,
        op: RangeOp::Scale(min, max),
    }
}

const fn shift(key: PropKey, (min, max): (f64, f64)) -> RangeRule {
    RangeRule {
        key,
        op: RangeOp::Shift(min, max),
    }
}

const fn clamp_max(key: PropKey, max: f64) -> RangeRule {
    RangeRule {
        key,
        op: RangeOp::Clamp(None, Some(max)),
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
mod tests {
    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::{
        profiles::facets::tests::{every_base, every_style_profile, every_tier},
        tests::assets::{EMBEDDED_DB, REFERENCE_RECIPES, reference_recipe_properties},
    };

    use super::*;
    use crate::{
        composition::CompKey,
        profiles::{ComposedRange, Profile, ProfileIssue, StyleProfile, compose_ranges},
        validate::Validate,
    };

    /// Every facet: each style, each tier, each base, and each flavor
    fn every_facet() -> Vec<Facet> {
        Style::iter()
            .map(Facet::Style)
            .chain(every_tier().into_iter().map(Facet::Tier))
            .chain(every_base().into_iter().map(Facet::Base))
            .chain(Flavor::iter().map(Facet::Flavor))
            .collect()
    }

    /// Every valid profile: each style profile, with each set of flavors
    fn every_valid_profile() -> Vec<Profile> {
        let flavors: Vec<Flavor> = Flavor::iter().collect();
        let flavor_sets: Vec<Vec<Flavor>> = (0..1_u8 << flavors.len())
            .map(|mask| {
                flavors
                    .iter()
                    .enumerate()
                    .filter(|(i, _)| mask & (1 << i) != 0)
                    .map(|(_, &flavor)| flavor)
                    .collect()
            })
            .collect();

        every_style_profile()
            .into_iter()
            .flat_map(|style| {
                flavor_sets
                    .iter()
                    .map(move |flavors| Profile::new(style).with_flavors(flavors))
            })
            .collect()
    }

    /// A style's profile with its defaults: no tier, and its default base
    fn style_defaults(style: Style) -> StyleProfile {
        serde_json::from_value(serde_json::json!({ "style": style })).unwrap()
    }

    /// The profile one facet short of `profile`, or `None` for its style's defaults: without its
    /// last flavor, or with no flavors, with its style's default base, or with that, with no tier
    fn parent(profile: &Profile) -> Option<Profile> {
        let mut flavors = profile.flavors.clone();
        flavors.sort_unstable();
        if flavors.pop().is_some() {
            return Some(Profile::new(profile.style).with_flavors(&flavors));
        }

        let style = profile.style;
        let defaults = style_defaults(style.into());
        let (tier, base) = if style.base() == defaults.base() {
            (defaults.tier(), style.base())
        } else {
            (style.tier(), defaults.base())
        };
        let parent = every_style_profile()
            .into_iter()
            .find(|&other| Style::from(other) == Style::from(style) && other.tier() == tier && other.base() == base)
            .unwrap();
        (parent != style).then(|| Profile::new(parent))
    }

    /// Every valid profile as a tree, depth first, each with its depth: each style's defaults, then
    /// under each profile, its children, those it's the [`parent`] of, by the facet they add: a
    /// flavor, then a base, then a tier
    fn profile_tree() -> Vec<(usize, Profile)> {
        let profiles: Vec<(Profile, Option<Profile>)> = every_valid_profile()
            .into_iter()
            .map(|profile| {
                let parent = parent(&profile);
                (profile, parent)
            })
            .collect();
        let children = |of: &Profile| {
            let mut children: Vec<Profile> = profiles
                .iter()
                .filter(|(_, parent)| parent.as_ref() == Some(of))
                .map(|(child, _)| child.clone())
                .collect();
            children.sort_by_key(|child| {
                if child.flavors != of.flavors {
                    0
                } else if child.style.base() != of.style.base() {
                    1
                } else {
                    2
                }
            });
            children
        };

        let mut tree = Vec::new();
        let roots = profiles.iter().filter(|(_, parent)| parent.is_none());
        let mut stack: Vec<(usize, Profile)> = roots.rev().map(|(root, _)| (0, root.clone())).collect();
        while let Some((depth, profile)) = stack.pop() {
            stack.extend(children(&profile).into_iter().rev().map(|child| (depth + 1, child)));
            tree.push((depth, profile));
        }
        tree
    }

    fn key_label(key: PropKey) -> String {
        match key {
            Comp(key) => format!("{key:?}"),
            Ratio(key) => format!("{key:?}"),
            Fpd(key) => format!("{key:?}"),
        }
    }

    /// Facets by their variant names, as the keys are, rather than their labels
    fn facets_label(facets: &[Facet]) -> String {
        let name = |facet: &Facet| match facet {
            Facet::Style(style) => format!("{style:?}"),
            Facet::Tier(Tier::IceCream(tier)) => format!("{tier:?}"),
            Facet::Tier(Tier::FrozenYogurt(tier)) => format!("{tier:?}"),
            Facet::Base(Base::IceCream(base)) => format!("{base:?}"),
            Facet::Base(Base::Gelato(base)) => format!("{base:?}"),
            Facet::Flavor(flavor) => format!("{flavor:?}"),
        };
        facets.iter().map(name).collect::<Vec<_>>().join(", ")
    }

    /// An issue's severity, kind, and key
    fn issue_label(issue: &ProfileIssue) -> String {
        let (kind, key) = match issue {
            ProfileIssue::EmptyRange { key, .. } => ("EmptyRange", key),
            ProfileIssue::EmptyIdeal { key, .. } => ("EmptyIdeal", key),
        };
        format!("[{:?}] {kind} {}", issue.severity(), key_label(*key))
    }

    /// An issue's label, then the facets behind it
    fn issue_line(issue: &ProfileIssue) -> String {
        let (ProfileIssue::EmptyRange { facets, .. } | ProfileIssue::EmptyIdeal { facets, .. }) = issue;
        format!("{}: {}", issue_label(issue), facets_label(facets))
    }

    /// A range's bounds, each to two decimals without trailing zeros, in a column 15 wide
    fn span(range: &RangeInclusive<f64>) -> String {
        let bound = |value: f64| {
            let fixed = format!("{value:.2}");
            fixed.trim_end_matches('0').trim_end_matches('.').to_owned()
        };
        format!("{:>6} - {:<6}", bound(*range.start()), bound(*range.end()))
    }

    /// A profile's report rows, each as what tells it apart from a parent's row, then its line:
    /// each key's range and ideal band, in a key column `key_width` wide, with the facets of its
    /// rules, then each issue, told apart by its label
    fn report_rows(profile: &Profile, key_width: usize) -> Vec<(String, String)> {
        let facets = profile.facets().unwrap();
        let ranges = compose_ranges(profile).unwrap();

        let mut rows: Vec<(String, String)> = ranges
            .ranges
            .iter()
            .map(|ComposedRange { key, range }| {
                let on_key: Vec<Facet> = facets
                    .iter()
                    .copied()
                    .filter(|facet| facet.rules().iter().any(|rule| rule.key == *key))
                    .collect();
                let ideal = range.ideal.as_ref().map_or_else(String::new, span);
                let bounds = format!("{}  {ideal:<15}", span(&range.acceptable));
                let key = key_label(*key);
                (format!("{key} {bounds}"), format!("{key:<key_width$}{bounds}  {}", facets_label(&on_key)))
            })
            .collect();
        let issues = ranges
            .issues
            .iter()
            .map(|issue| (issue_label(issue), issue_line(issue)));
        rows.extend(issues);
        rows
    }

    #[test]
    fn every_facet_has_an_entry() {
        for facet in every_facet() {
            assert!(!facet.rules().is_empty(), "{facet:?}");
        }
    }

    #[test]
    fn no_entry_sets_a_key_twice() {
        for facet in every_facet() {
            let mut set_keys: Vec<PropKey> = Vec::new();
            for rule in facet.rules() {
                if let RangeOp::Set(_) = rule.op {
                    assert!(!set_keys.contains(&rule.key), "{facet:?} {:?}", rule.key);
                    set_keys.push(rule.key);
                }
            }
        }
    }

    #[test]
    fn every_set_range_is_valid() {
        for facet in every_facet() {
            for rule in facet.rules() {
                if let RangeOp::Set(range) = &rule.op {
                    range
                        .validate()
                        .unwrap_or_else(|e| panic!("{facet:?} {:?}: {e}", rule.key));
                }
            }
        }
    }

    #[test]
    fn tiers_set_total_fat_msnf_and_total_solids() {
        for tier in every_tier() {
            let rules = Facet::Tier(tier).rules();
            let keys: Vec<PropKey> = rules.iter().map(|rule| rule.key).collect();
            assert_eq!(keys, [Comp(TotalFats), Comp(MSNF), Comp(TotalSolids)], "{tier:?}");
            assert!(rules.iter().all(|rule| matches!(rule.op, RangeOp::Set(_))), "{tier:?}");
        }
    }

    #[test]
    fn tiers_narrow_their_styles_ranges() {
        let set_range = |rule: &RangeRule| match &rule.op {
            RangeOp::Set(range) => Some(range.acceptable.clone()),
            RangeOp::Scale(..) | RangeOp::Shift(..) | RangeOp::Clamp(..) => None,
        };

        for tier in every_tier() {
            let style = tier.style();
            for rule in Facet::Tier(tier).rules() {
                let narrow = set_range(rule).unwrap();
                let wide = Facet::Style(style)
                    .rules()
                    .iter()
                    .filter(|style_rule| style_rule.key == rule.key)
                    .find_map(set_range)
                    .unwrap_or_else(|| panic!("{style:?} sets no {:?}", rule.key));
                let within = wide.contains(narrow.start()) && wide.contains(narrow.end());
                assert!(within, "{tier:?} {:?}: {narrow:?} outside {wide:?}", rule.key);
            }
        }
    }

    #[test]
    fn bases_and_flavors_set_only_their_exclusive_keys_and_adjust_only_shared_ones() {
        let exclusive: Vec<CompKey> = Base::exclusive_keys()
            .iter()
            .chain(Flavor::iter().flat_map(Flavor::exclusive_keys))
            .copied()
            .collect();
        let is_exclusive = |key: PropKey| exclusive.iter().any(|&exclusive| Comp(exclusive) == key);

        for facet in every_base()
            .into_iter()
            .map(Facet::Base)
            .chain(Flavor::iter().map(Facet::Flavor))
        {
            for rule in facet.rules() {
                match rule.op {
                    RangeOp::Set(_) => {
                        let its_own = facet.exclusive_keys().iter().any(|&own| Comp(own) == rule.key);
                        assert!(its_own, "{facet:?} sets {:?}", rule.key);
                    }
                    RangeOp::Scale(..) | RangeOp::Shift(..) | RangeOp::Clamp(..) => {
                        assert!(!is_exclusive(rule.key), "{facet:?} adjusts {:?}", rule.key);
                    }
                }
            }
        }
    }

    #[test]
    fn styles_and_tiers_leave_base_and_flavor_keys_alone() {
        let exclusive: Vec<CompKey> = Base::exclusive_keys()
            .iter()
            .chain(Flavor::iter().flat_map(Flavor::exclusive_keys))
            .copied()
            .collect();

        for facet in every_facet()
            .into_iter()
            .filter(|facet| facet.exclusive_keys().is_empty())
        {
            for rule in facet.rules() {
                let sets_exclusive = exclusive.iter().any(|&exclusive| Comp(exclusive) == rule.key);
                assert!(!sets_exclusive, "{facet:?} {:?}", rule.key);
            }
        }
    }

    #[test]
    fn every_valid_profile_composes() {
        let profiles = every_valid_profile();
        let mut lines = Vec::new();
        for profile in &profiles {
            let ranges = compose_ranges(profile).unwrap_or_else(|e| panic!("{profile:?}: {e}"));
            for composed in &ranges.ranges {
                composed
                    .range
                    .validate()
                    .unwrap_or_else(|e| panic!("{profile:?} {:?}: {e}", composed.key));
            }
            if !ranges.issues.is_empty() {
                lines.push(facets_label(&profile.facets().unwrap()));
                lines.extend(ranges.issues.iter().map(|issue| format!("  {}", issue_line(issue))));
            }
        }

        assert_eq!(profiles.len(), 272);
        insta::assert_snapshot!(lines.join("\n"));
    }

    #[test]
    fn every_msnf_ceiling_of_milk_fits_under_the_lactose_ceiling() {
        for profile in every_valid_profile() {
            let ranges = compose_ranges(&profile).unwrap();
            let ceiling = |key| *ranges.get(key).unwrap().range.acceptable.end();
            assert!(ceiling(Comp(MSNF)) * STD_LACTOSE_IN_MSNF <= ceiling(Comp(Lactose)), "{profile:?}");
        }
    }

    /// Every valid profile's ranges, each style's defaults in full, then each other profile's rows
    /// that differ from its parent's, indented under it
    #[test]
    fn profile_tree_composes_to_its_reviewed_ranges() {
        let tree = profile_tree();
        let key_column = 2 * tree.iter().map(|&(depth, _)| depth).max().unwrap() + 22;

        let mut report = vec![format!(
            "{:<key_column$}{:<15}  {:<15}  Facets",
            "Key", "Acceptable", "Ideal"
        )];
        let mut ancestors: Vec<Vec<(String, String)>> = Vec::new();
        for (depth, profile) in &tree {
            let indent = "  ".repeat(*depth);
            let rows = report_rows(profile, key_column - indent.len() - 2);
            ancestors.truncate(*depth);
            let parent_rows = ancestors.last();

            if *depth == 0 && report.len() > 1 {
                report.push(String::new());
            }
            report.push(format!("{indent}== {}", facets_label(&profile.facets().unwrap())));
            for (id, line) in &rows {
                if !parent_rows.is_some_and(|parent_rows| parent_rows.iter().any(|(parent_id, _)| parent_id == id)) {
                    report.push(format!("{indent}  {line}"));
                }
            }
            ancestors.push(rows);
        }

        assert_eq!(tree.len(), 272);
        insta::assert_snapshot!(report.join("\n"));
    }

    const CORVITTO_COLD: &str = "Corvitto's -18°C, about -20°C by the Goff & Hartel method";
    const PAST_THE_FLOOR: &str = "Under half a degree colder than the floor, -18°C";
    const COCOA_HARD: &str = "Hardened by its cocoa butter, or its hardness factor overstates it";
    const RICH: &str = "Ice Cream Science writes rich, past the other sources and commercial tables";

    /// A recipe's keys outside its profile's ranges, each with its reason
    type Misses = &'static [(PropKey, &'static str)];

    /// The reference recipes' values outside their profiles' ranges, each with its reason
    ///
    /// Each is a finding, not a bound to loosen: a new miss fails until it's understood and listed,
    /// and a listed one fails once it no longer misses.
    const KNOWN_MISSES: &[(&str, &str, Misses)] = &[
        ("Corvitto", "White Cream, -18°C", &[(Fpd(ServingTemp), CORVITTO_COLD)]),
        ("Corvitto", "Egg Yolk Cream, -18°C", &[(Fpd(ServingTemp), CORVITTO_COLD)]),
        (
            "Ice Cream Science",
            "Chocolate Ice Cream",
            &[
                (Comp(MilkFat), RICH),
                (Comp(TotalSolids), RICH),
                (Comp(TotalSNF), RICH),
                (Comp(Salt), "Salted for its chocolate"),
            ],
        ),
        ("Ice Cream Science", "Sweet Cream Ice Cream", &[(Comp(MilkFat), RICH), (Comp(TotalSolids), RICH)]),
        ("Ice Cream Science", "Pistachio Ice Cream", &[(Comp(MilkFat), RICH), (Comp(TotalSolids), RICH)]),
        (
            "Ice Cream Science",
            "Roasted Hazelnut Ice Cream",
            &[
                (Comp(TotalFats), RICH),
                (Comp(MilkFat), RICH),
                (Comp(TotalSolids), RICH),
            ],
        ),
        ("Ice Cream Science", "Roasted Almond Ice Cream", &[(Comp(MilkFat), RICH), (Comp(TotalSolids), RICH)]),
        (
            "Ice Cream Science",
            "Vanilla Bean Ice Cream",
            &[
                (Comp(MilkFat), RICH),
                (Comp(TotalSolids), RICH),
                (Fpd(ServingTemp), PAST_THE_FLOOR),
            ],
        ),
        ("Ice Cream Science", "Vanilla Bean Gelato", &[(Comp(MSNF), RICH), (Comp(TotalSolids), RICH)]),
        ("Ice Cream Science", "Egg-free Vanilla Bean Ice Cream", &[(Comp(TotalSolids), RICH)]),
        (
            "Ice Cream Science",
            "Ninja Creami NC301 Easy No-Cook Tres Leches (UK)",
            &[(Comp(TotalSolids), RICH)],
        ),
        ("Underbelly", "\"Double Origin\" Chocolate Ice Cream", &[(Fpd(ServingTemp), COCOA_HARD)]),
        ("Underbelly", "Single Origin Cocoa Ice Cream", &[(Fpd(ServingTemp), COCOA_HARD)]),
        ("Underbelly", "Bourbon Smash Ice Cream", &[(Fpd(ServingTemp), PAST_THE_FLOOR)]),
    ];

    #[test]
    fn reference_recipes_fall_within_their_profiles_ranges() {
        let label = |author: &str, name: &str, key: PropKey| format!("{author}: {name}: {}", key_label(key));

        let mut misses = Vec::new();
        let mut details = Vec::new();
        for recipe in REFERENCE_RECIPES.iter() {
            let properties = reference_recipe_properties(&recipe.author, &recipe.name);
            for composed in &compose_ranges(&recipe.profile()).unwrap().ranges {
                let value = properties.get(composed.key);
                let acceptable = &composed.range.acceptable;
                if !acceptable.contains(&value) {
                    let (min, max) = (acceptable.start(), acceptable.end());
                    misses.push(label(&recipe.author, &recipe.name, composed.key));
                    details.push(format!("{}: {value:.2} not in [{min:.2}, {max:.2}]", misses.last().unwrap()));
                }
            }
        }

        let listed: Vec<(String, &str)> = KNOWN_MISSES
            .iter()
            .flat_map(|&(author, name, recipe_misses)| {
                recipe_misses
                    .iter()
                    .map(move |&(key, reason)| (label(author, name, key), reason))
            })
            .collect();
        for (miss, reason) in &listed {
            if !misses.contains(miss) {
                details.push(format!("{miss}: listed, but within range ({reason})"));
            }
        }

        let mut known: Vec<String> = listed.into_iter().map(|(miss, _)| miss).collect();
        misses.sort();
        known.sort();
        assert_eq!(misses, known, "\n{}", details.join("\n"));
    }

    #[test]
    fn yolk_fat_bounds_are_the_embedded_eggs_leanest_and_fattest() {
        let fat_in_yolk_solids: Vec<f64> = EMBEDDED_DB
            .get_all_ingredients()
            .iter()
            .map(|ingredient| &ingredient.composition)
            .filter(|composition| composition.get(YolkSolids) > 0.0)
            .map(|composition| composition.get(EggFat) / composition.get(YolkSolids))
            .collect();

        let leanest = fat_in_yolk_solids.iter().copied().fold(f64::INFINITY, f64::min);
        let fattest = fat_in_yolk_solids.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert_eq_flt!(leanest, LEANEST_YOLK_FAT_IN_YOLK_SOLIDS);
        assert_eq_flt!(fattest, FATTEST_YOLK_FAT_IN_YOLK_SOLIDS);
    }
}
