//! Constants and utilities for stabilizer strength values and stabilization calculations
//!
//! Stabilizer "strength" is a very fuzzy concept, since "stabilization" is a broad term that
//! encompasses various properties and effects, e.g. ice crystal growth suppression, viscosity,
//! texture, etc., it is difficult to precisely quantify the contributions of different stabilizers
//! to each of these properties and effects, and their efficacy various greatly depending on the
//! rest of the formulation, processing conditions, etc. Some stabilizers also exhibit synergistic
//! effects when used in combinations with other stabilizers, making it even more difficult to
//! quantify their individual contributions. For example, Locust Bean Gum, Guar Gum, and
//! Carrageenans are often used together, since LBG and Guar Gum strengthen each other's effects,
//! and Carrageenans help control the wheying off that both LBG and Guar Gum can cause (Goff &
//! Hartel, 2025, p. 80)[^20], (Raphaelson, 2023, January)[^37]. However, this allows for a rough
//! scaling, differentiating between weak and strong ingredients, for example between cornstarch and
//! Locust Bean Gum as stabilizers, the recommended usage levels of which differ greatly. It also
//! allows for a rough estimation of the total stabilization effect in a formulation, including
//! contributions from other core ingredients like egg yolk proteins, milk proteins, sugars, etc.
//!
//! The strength values are expressed as a percentage relative to a reference stabilizer. Locust
//! Bean Gum is taken as the reference stabilizer, since it is commonly used and widely regarded as
//! the best stabilizer for many ice cream applications (Clarke, 2004, Chapter 3: Locust Bean Gum,
//! p. 52)[^4], (Goff & Hartel, 2025, p. 77, p. 81)[^20]. As the reference, it has a strength of
//! 100, with a recommended dosage of ~2g/kg (Cree, 2017, Locust Bean Gum, p. 71)[^6]. The relative
//! strength of other stabilizers is estimated by comparing their recommended dosages to that of
//! Locust Bean Gum, e.g. cornstarch has a recommended dosage of ~10g/kg (Cree, 2017, Cornstarch, p.
//! 69)[^6], so its strength is estimated as 100 * (2 / 10) = 20.
//!
//! Unless otherwise stated, these strength values are on an as-is basis, describing the product as
//! a whole, including any typical moisture content and diluents. For most stabilizers, like gums,
//! starches, gelatin, etc., the commercial product is usually close to 100% of the active component
//! and there is no practical way to get a more concentrated product. As such, any experiments to
//! determine the strength of the effects would necessarily involve using the commercial product
//! as-is, making the distinction between as-is and pure component strength largely irrelevant.
//!
//! Note that the above does not apply to commercial blends of stabilizers that may also include
//! fillers like maltodextrin, dextrose, etc. In these cases the ingredients should be defined
//! using a [`CompositeSpec`] including the individual stabilizer components.
//!
//! The hydration temperatures are those at which a stabilizer takes up water and starts to work.
//! Each range spans what sources report, which varies by brand and by how they define hydration. A
//! stabilizer that hydrates in cold water has the range of water temperatures that suffice.
//
// @todo Find a better way to estimate the relative strength of other stabilizers, ideally from
// literature, and without referencing the recommended dosages, as those can vary significantly
// depending on the rest of the formulation.
#![doc = include_str!("../../docs/references/index/4.md")]
#![doc = include_str!("../../docs/references/index/6.md")]
#![doc = include_str!("../../docs/references/index/20.md")]
#![doc = include_str!("../../docs/references/index/37.md")]

use std::ops::Range;

#[cfg(doc)]
use crate::specs::CompositeSpec;

/// Stabilizer strength for Locust Bean Gum (LBG), set to 100 as the reference stabilizer
///
/// Locust Bean Gum, with a recommended dosage of ~2g/kg, is taken as the reference stabilizer,
/// and has a stabilizer strength of 100 (Cree, 2017, Locust Bean Gum, p. 71)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_LOCUST_BEAN_GUM: f64 = 100.0;

/// Stabilizer strength for egg yolk solids; a placeholder, not yet sourced
//
// @todo Source a value
pub const STABILIZER_STRENGTH_EGG_YOLK_SOLIDS: f64 = 1.0;

/// Stabilizer strength for whey proteins; a placeholder, not yet sourced
//
// @todo Source a value
pub const STABILIZER_STRENGTH_WHEY_PROTEINS: f64 = 1.0;

/// Stabilizer strength for cornstarch, expressed as a percentage relative to a reference
///
/// Cornstarch, with a recommended dosage of ~10g/kg, has a stabilizer strength of ~20 (Cree,
/// 2017, Cornstarch, p. 69)[^6], (Cree, 2017, Blank Slate Custard Ice Cream, p. 115)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_CORNSTARCH: f64 = 20.0;

/// Stabilizer strength for tapioca starch, expressed as a percentage relative to a reference
///
/// Tapioca starch, with a recommended dosage of ~5g/kg, has a stabilizer strength of ~40, twice
/// as strong as cornstarch (Cree, 2017, Tapioca Starch, p. 71)[^6], (Cree, 2017, Blank Slate
/// Custard Ice Cream, p. 115)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_TAPIOCA_STARCH: f64 = 40.0;

/// Stabilizer strength for pectin, expressed as a percentage relative to a reference
///
/// Pectin, with a recommended dosage of ~1g/kg, has a stabilizer strength of ~200 (Cree, 2017,
/// Pectin, p. 72)[^6].
///
/// @todo It is unclear if Cree is stating a recommended dosage for a typical retail product, which
/// contain significant amounts of filler, or for pure pectin. If the former, then this value would
/// need to be adjusted to be for pure pectin, and it would need to be much higher.
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_PECTIN: f64 = 200.0;

/// Stabilizer strength for gelatin, expressed as a percentage relative to a reference
///
/// Gelatin, with a recommended dosage of ~4g/kg, has a stabilizer strength of ~50 (Cree, 2017,
/// Gelatin, p. 76)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_GELATIN: f64 = 50.0;

/// Stabilizer strength for Guar Gum, expressed as a percentage relative to a reference
///
/// Guar Gum, with a recommended dosage of ~1g/kg, has a stabilizer strength of ~200 (Cree,
/// 2017, Guar Gum, p. 73)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_GUAR_GUM: f64 = 200.0;

/// Stabilizer strength for Carrageenans, expressed as a percentage relative to a reference
///
/// Iota carrageenan, with a recommended dosage of ~2.5g/kg, has a stabilizer strength of ~80 (Cree,
/// 2017, Carrageenans, p. 74)[^6], taken here for all carrageenans.
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_CARRAGEENANS: f64 = 80.0;

/// Stabilizer strength for Carboxymethyl Cellulose (CMC); a placeholder, not yet sourced
//
// @todo Source a value
pub const STABILIZER_STRENGTH_CARBOXYMETHYL_CELLULOSE: f64 = 1.0;

/// Stabilizer strength for Xanthan Gum, expressed as a percentage relative to a reference
///
/// Xanthan Gum, with a recommended dosage of ~1g/kg, has a stabilizer strength of ~200 (Cree,
/// 2017, Xanthan Gum, p. 73)[^6].
#[doc = include_str!("../../docs/references/index/6.md")]
pub const STABILIZER_STRENGTH_XANTHAN_GUM: f64 = 200.0;

/// Stabilizer strength for Sodium Alginate; a placeholder, not yet sourced
//
// @todo Source a value
pub const STABILIZER_STRENGTH_SODIUM_ALGINATE: f64 = 1.0;

/// Stabilizer strength for Tara Gum; a placeholder, not yet sourced
//
// @todo Source a value
pub const STABILIZER_STRENGTH_TARA_GUM: f64 = 1.0;

/// Stabilizer strength for propylene glycol esters, expressed as a reference-relative percentage
///
/// Propylene Glycol Monostearate (PGMS), which dramatically reduced ice crystal sizes in ice cream
/// at 0.3% (Goff & Hartel, 2025, p. 82)[^20], has a stabilizer strength of ~67 at that dosage of
/// 3g/kg, taken here for all propylene glycol esters. Its effect is on the ice crystals alone, as
/// it does not affect mix viscosity (Goff & Hartel, 2025, p. 82)[^20].
#[doc = include_str!("../../docs/references/index/20.md")]
pub const STABILIZER_STRENGTH_PROPYLENE_GLYCOL_ESTERS: f64 = 67.0;

/// Temperatures (°C) at which Guar Gum hydrates, in cold water
///
/// _Dissolves readily in cold water (10-30°C)_ (Goff & Hartel, 2025, p. 81)[^20]. Others agree
/// that it hydrates cold: best below 80°F (27°C) (Cree, 2017, Guar Gum, p. 73)[^6], at room
/// temperature, if slowly (Raphaelson, 2023, January)[^37], (Carl, 2024, April)[^43], and in cold
/// or hot water (Clarke, 2004, p. 52)[^4], (Lersch, 2014, p. 47)[^193].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
#[doc = include_str!("../../docs/references/index/37.md")]
#[doc = include_str!("../../docs/references/index/43.md")]
#[doc = include_str!("../../docs/references/index/4.md")]
#[doc = include_str!("../../docs/references/index/193.md")]
pub const HYDRATION_TEMP_GUAR_GUM: Range<f64> = 10.0..30.0;

/// Temperatures (°C) at which Xanthan Gum hydrates, in cold water
///
/// It has _good solubility at 10-30°C_ (Goff & Hartel, 2025, p. 83)[^20]. Others agree,
/// without a number: at room temperature, or in cold or hot water (Carl, 2024, April)[^43],
/// (Lersch, 2014, p. 87)[^193].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/43.md")]
#[doc = include_str!("../../docs/references/index/193.md")]
pub const HYDRATION_TEMP_XANTHAN_GUM: Range<f64> = 10.0..30.0;

/// Temperatures (°C) at which Carboxymethyl Cellulose (CMC) hydrates, in cold water
///
/// The numbers are assumed, as those of [`HYDRATION_TEMP_GUAR_GUM`]: the source found says only
/// that it _hydrates cold_ (Raphaelson, 2023, January)[^37].
#[doc = include_str!("../../docs/references/index/37.md")]
pub const HYDRATION_TEMP_CARBOXYMETHYL_CELLULOSE: Range<f64> = 10.0..30.0;

/// Temperatures (°C) at which lambda carrageenan hydrates, in cold water
///
/// The numbers are assumed, as those of [`HYDRATION_TEMP_GUAR_GUM`]: sources say only that it is
/// _cold soluble_ (Goff & Hartel, 2025, p. 79)[^20], _readily water-soluble_ (EFSA et al.,
/// 2018)[^194], and that it hydrates at room temperature (Raphaelson, 2023, January)[^37].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/194.md")]
#[doc = include_str!("../../docs/references/index/37.md")]
pub const HYDRATION_TEMP_LAMBDA_CARRAGEENAN: Range<f64> = 10.0..30.0;

/// Temperatures (°C) at which Sodium Alginate hydrates, in cold water
///
/// The numbers are assumed, as those of [`HYDRATION_TEMP_GUAR_GUM`]: one source says only cold
/// or hot water, over a couple of hours if cold (Lersch, 2014, p. 81)[^193]. Another has it
/// dissolve in cold water, but hydrate best at 68-71°C (Carl, 2024, April)[^43].
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/43.md")]
pub const HYDRATION_TEMP_SODIUM_ALGINATE: Range<f64> = 10.0..30.0;

/// Temperatures (°C) at which low-methoxy pectin hydrates, in cold water
///
/// The numbers are assumed, as those of [`HYDRATION_TEMP_GUAR_GUM`]: one source says only cold
/// or hot water (Lersch, 2014, p. 75)[^193]. A supplier has it heated to 80-90°C (Cape Crystal
/// Brands, 2026, February)[^196].
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/196.md")]
pub const HYDRATION_TEMP_LOW_METHOXY_PECTIN: Range<f64> = 10.0..30.0;

/// Range reported for the temperature (°C) at which gelatin hydrates, from about 50°C (Lersch,
/// 2014, p. 27)[^193] to 60°C (Raphaelson, 2023, January)[^37]
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/37.md")]
pub const HYDRATION_TEMP_GELATIN: Range<f64> = 50.0..60.0;

/// Range of temperatures (°C) at which tapioca starch gelatinizes, its granules taking up water
///
/// From (Belitz et al., 2009, Table 4.24, p. 317)[^17]. Within it, another source has the granules
/// swell at 140°F (60°C), with no need to boil them (Cree, 2017, Tapioca Starch, p. 71)[^6].
#[doc = include_str!("../../docs/references/index/17.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
pub const HYDRATION_TEMP_TAPIOCA_STARCH: Range<f64> = 52.0..64.0;

/// Range reported for the temperature (°C) at which kappa and iota carrageenan hydrate, from above
/// about 60°C (EFSA et al., 2018)[^194] to above 70°C (Lersch, 2014, p. 17)[^193]
///
/// Others give more: 70-80°C for both, from a supplier (Cape Crystal Brands, 2026, February)[^196],
/// and near boiling for iota (Cree, 2017, Carrageenans, p. 75)[^6].
#[doc = include_str!("../../docs/references/index/194.md")]
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/196.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
pub const HYDRATION_TEMP_KAPPA_AND_IOTA_CARRAGEENAN: Range<f64> = 60.0..70.0;

/// Range of temperatures (°C) from where cornstarch's granules start to take up water to where it
/// thickens
///
/// Sources differ by which of the two they give:
/// - Gelatinization at 62-70°C (Belitz et al., 2009, Table 4.24, p. 317)[^17], and hydration at
///   62-72°C, thickening above 70°C (Lersch, 2014, p. 23)[^193]
/// - Thickening only once cooked to 95°C (Exploratorium, n.d.)[^195], and boiling to cook it
///   completely (Cree, 2017, Cornstarch, p. 69)[^6]
#[doc = include_str!("../../docs/references/index/17.md")]
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/195.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
pub const HYDRATION_TEMP_CORNSTARCH: Range<f64> = 62.0..95.0;

/// Temperature (°C) at which most Tara Gum fully hydrates, approximately (Raphaelson, 2023,
/// January)[^37]
#[doc = include_str!("../../docs/references/index/37.md")]
pub const HYDRATION_TEMP_TARA_GUM: f64 = 80.0;

/// Range reported for the temperature (°C) at which Locust Bean Gum (LBG) fully hydrates, from 74°C
/// for some brands (Raphaelson, 2023, January)[^37] to above 90°C (Lersch, 2014, p. 61)[^193]
///
/// Others fall within it, or near its end: above 80°C for most brands (Raphaelson, 2023,
/// January)[^37], about 85°C (Carl, 2024, April)[^43], above 85°C (Clarke, 2004, p. 52)[^4],
/// pasteurization temperature (Goff & Hartel, 2025, p. 81)[^20], and near boiling (Cree, 2017,
/// Locust Bean Gum, p. 72)[^6].
#[doc = include_str!("../../docs/references/index/37.md")]
#[doc = include_str!("../../docs/references/index/193.md")]
#[doc = include_str!("../../docs/references/index/43.md")]
#[doc = include_str!("../../docs/references/index/4.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/6.md")]
pub const HYDRATION_TEMP_LOCUST_BEAN_GUM: Range<f64> = 74.0..90.0;

/// Range of the minimum temperatures (°C) for pasteurizing an ice cream mix, from 68°C for 30
/// minutes, in a batch, to 82°C for 15 seconds, to compare the hydration temperatures with
///
/// From (Goff & Hartel, 2025, Table 6.1, p. 176)[^20], which also has hotter, shorter processes:
/// 90°C for 1-3 seconds, and 138°C for 2 seconds or more. For ice cream, US law itself lists only
/// 155°F (68°C) for 30 minutes and 175°F (79°C) for 25 seconds, or any equivalent (U.S. FDA, CFR
/// 21, 135.3)[^52]. It lists 180°F (82°C) for 15 seconds for eggnog (U.S. FDA, CFR 21,
/// 1240.61(c))[^52].
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/52.md")]
pub const PASTEURIZATION_TEMP: Range<f64> = 68.0..82.0;
