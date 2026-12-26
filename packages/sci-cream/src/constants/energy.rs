//! Energy constants (kcal/g) for macronutrients and other components
//!
//! _The data represent physiologically available energy, which is the energy value remaining after
//! digestive and urinary losses are deducted from gross energy._ (U.S. Department of Agriculture,
//! 2013, p. 13)[^18] Energy values for major macronutrients are based on the Atwater system
//! (Merrill & Watt, 1973)[^33], and those for polyols, artificial sweeteners, and other ingredients
//! are based on various sources as noted.
#![doc = include_str!("../../docs/references/index/18.md")]
#![doc = include_str!("../../docs/references/index/33.md")]

/// ( U.S. Department of Agriculture, 2013, p. 13)[^18]
#[doc = include_str!("../../docs/references/index/18.md")]
pub const FATS: f64 = 9.0;
/// Energy for digestible carbohydrates; fiber and polyols are not included.
///
/// ( U.S. Department of Agriculture, 2013, p. 13)[^18]
#[doc = include_str!("../../docs/references/index/18.md")]
pub const CARBOHYDRATES: f64 = 4.0;
/// ( U.S. Department of Agriculture, 2013, p. 13)[^18]
#[doc = include_str!("../../docs/references/index/18.md")]
pub const PROTEINS: f64 = 4.0;
/// ( U.S. Department of Agriculture, 2013, p. 13)[^18]
#[doc = include_str!("../../docs/references/index/18.md")]
pub const ALCOHOL: f64 = 6.93;

/// Energy content of erythritol, in kcal/g
///
/// The low end of Spillane's range of 0.2-2.6 kcal/g, which is also the CFIA's value. The European
/// Association of Polyols Producers lists _"zero calories per gram"_.
///
/// (Spillane, 2006, Table 8.3, p. 157)[^9], (European Association of Polyols Producers, 2026,
/// "Polyol Erythritol")[^19], (CFIA, 2025, "Energy values of sugar alcohols, glycerol and
/// polydextrose")[^176]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/19.md")]
#[doc = include_str!("../../docs/references/index/176.md")]
pub const ERYTHRITOL: f64 = 0.2;
/// Energy content of maltitol, in kcal/g
///
/// The middle of Spillane's range of 2.0-3.0 kcal/g. The European Association of Polyols Producers
/// lists 2.4 kcal/g, and the CFIA 3.0 kcal/g.
///
/// (Spillane, 2006, Table 8.3, p. 157)[^9], (European Association of Polyols Producers, 2026,
/// "Polyol Maltitol")[^19], (CFIA, 2025, "Energy values of sugar alcohols, glycerol and
/// polydextrose")[^176]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/19.md")]
#[doc = include_str!("../../docs/references/index/176.md")]
pub const MALTITOL: f64 = 2.5;
/// Energy content of sorbitol, in kcal/g
///
/// The middle of Spillane's range of 2.6-3.0 kcal/g. The CFIA lists 2.6 kcal/g.
///
/// (Spillane, 2006, Table 8.3, p. 157)[^9], (CFIA, 2025, "Energy values of sugar alcohols, glycerol
/// and polydextrose")[^176]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/176.md")]
pub const SORBITOL: f64 = 2.8;
/// Energy content of xylitol, in kcal/g
///
/// The middle of Spillane's range of 2.4-3.0 kcal/g. The European Association of Polyols Producers
/// lists 2.4 kcal/g, and the CFIA 3.0 kcal/g.
///
/// (Spillane, 2006, Table 8.3, p. 157)[^9], (European Association of Polyols Producers, 2026,
/// "Polyol Xylitol")[^19], (CFIA, 2025, "Energy values of sugar alcohols, glycerol and
/// polydextrose")[^176]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/19.md")]
#[doc = include_str!("../../docs/references/index/176.md")]
pub const XYLITOL: f64 = 2.7;
/// Energy content of glycerin, in kcal/g
///
/// Unlike most polyols, glycerin is almost completely absorbed (EFSA et al., 2017, 3.5.1.4
/// Excretion)[^175], hence its much higher energy. The sources below all list 4.32 kcal/g.
///
/// (CFIA, 2025, "Energy values of sugar alcohols, glycerol and polydextrose")[^176], (The Soap and
/// Detergent Association, 1990, p. 8)[^174], (IFIC, 2025)[^177]
#[doc = include_str!("../../docs/references/index/174.md")]
#[doc = include_str!("../../docs/references/index/175.md")]
#[doc = include_str!("../../docs/references/index/176.md")]
#[doc = include_str!("../../docs/references/index/177.md")]
pub const GLYCERIN: f64 = 4.32;

/// (International Food Information Council Foundation, 2019, "What is aspartame?")[^21]
#[doc = include_str!("../../docs/references/index/21.md")]
pub const ASPARTAME: f64 = 4.0;
/// (Lawrence, 2003, "Cyclamates")[^32]
#[doc = include_str!("../../docs/references/index/32.md")]
pub const CYCLAMATE: f64 = 0.0;
/// (American Diabetes Association, 2014, "Saccharin")[^22]
#[doc = include_str!("../../docs/references/index/22.md")]
pub const SACCHARIN: f64 = 0.0;
/// (Schiffman, 2013, "Abstract")[^23]
#[doc = include_str!("../../docs/references/index/23.md")]
pub const SUCRALOSE: f64 = 0.0;
/// (Priscilla, 2018, "Metabolism of steviol glycosides")[^28]
#[doc = include_str!("../../docs/references/index/28.md")]
pub const STEVIOSIDES: f64 = 0.0;
/// (Murata, 2010, "Abstract")[^29]
#[doc = include_str!("../../docs/references/index/29.md")]
pub const MOGROSIDES: f64 = 0.0;

/// (Niness, 1999, "Inulin and Oligofructose: What Are They?")[^24]
/// (Roberfoid, 1999, "Caloric Value of Inulin and Oligofructose")[^25]
#[doc = include_str!("../../docs/references/index/24.md")]
#[doc = include_str!("../../docs/references/index/25.md")]
pub const INULIN_AND_OLIGOFRUCTOSE: f64 = 1.5;
