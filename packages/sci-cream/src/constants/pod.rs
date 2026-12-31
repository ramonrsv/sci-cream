//! [Potere Dolcificante (POD)](crate::docs#pod) values (g/100g of sucrose equivalence) for various
//! sweeteners and other ingredients
//!
//! For the artificial sweeteners, sources give how many times as sweet as sucrose each is, which is
//! a hundredth of its POD. They differ, partly because most sweeteners are less potent at higher
//! concentrations (Nabors, 2012, p. 153)[^48], so each also has the range reported for it.
#![doc = include_str!("../../docs/references/index/48.md")]

use std::ops::Range;

/// Also known by the name 'dextrose', commonly sold as dextrose monohydrate powder.
///
/// Goff & Hartel cites a relative sweetness of 74 _"on an as is or product basis"_ for dextrose
/// with 92% solids, which works out to ~80 on a dry solids basis. Hull cites a relative sweetness
/// of 80, inferred to be on a dry solids basis; see the [analysis](crate::docs#sweetness-values)
/// for this inference and the consolidation of different sources for the sweetness values.
///
/// (Goff & Hartel, 2013, Table 3.4, p. 67)[^2], (Hull, 2010, Appendix C.3, p. 323)[^15]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
pub const GLUCOSE: f64 = 80.0;
/// (Goff & Hartel, 2013, Table 3.4, p. 67)[^2]
#[doc = include_str!("../../docs/references/index/2.md")]
pub const FRUCTOSE: f64 = 173.0;
/// (Spillane, 2006, p. 264)[^9]
#[doc = include_str!("../../docs/references/index/9.md")]
pub const GALACTOSE: f64 = 65.0;
/// (Goff & Hartel, 2013, Table 3.4, p. 67)[^2]
#[doc = include_str!("../../docs/references/index/2.md")]
pub const SUCROSE: f64 = 100.0;
/// (Goff & Hartel, 2013, Table 3.4, p. 67)[^2]
#[doc = include_str!("../../docs/references/index/2.md")]
pub const LACTOSE: f64 = 16.0;
/// (Goff & Hartel, 2013, Table 3.4, p. 67)[^2], (Spillane, 2006, p. 253)[^9]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
pub const MALTOSE: f64 = 32.0;
/// (Hull, 2010, Appendix C.3, p. 324)[^15], (Spillane, 2006, p. 262)[^9]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
pub const TREHALOSE: f64 = 45.0;

/// (Spillane, 2006, Table 8.5, p. 159)[^9], (The European Commission, 2025, E968)[^10],
/// (Hull, 2010, Appendix C.3, p. 324)[^15]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
pub const ERYTHRITOL: f64 = 70.0;
/// (Spillane, 2006, Table 8.5, p. 159)[^9], (Hull, 2010, Appendix C.3, p. 324)[^15]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
pub const MALTITOL: f64 = 90.0;
/// (Spillane, 2006, Table 8.5, p. 159)[^9], (Hull, 2010, Appendix C.3, p. 324)[^15]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
pub const SORBITOL: f64 = 55.0;
/// (Spillane, 2006, Table 8.5, p. 159)[^9], (Hull, 2010, Appendix C.3, p. 324)[^15]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
pub const XYLITOL: f64 = 95.0;
/// The middle of the 60-70% that Goff & Hartel cites for frozen desserts, and of the 55-75% from
/// studies at different concentrations. Hull cites 80, above every other source.
///
/// 65 is also what Moskowitz's sweetness functions, `0.40 * C^1.13` for glycerin and
/// `0.43 * C^1.35` for sucrose, give for a 10% solution, which tastes as sweet as 6.5% sucrose.
///
/// (Goff & Hartel, 2025, Table 3.7, p. 70)[^20], (The Soap and Detergent Association, 1990,
/// p. 17)[^174], (IFIC, 2025)[^177], (Moskowitz, 1970, Table 3, p. 317)[^179], (Hull, 2010,
/// Appendix C.3, p. 324)[^15]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/174.md")]
#[doc = include_str!("../../docs/references/index/177.md")]
#[doc = include_str!("../../docs/references/index/179.md")]
pub const GLYCERIN: f64 = 65.0;

/// About 200 times as sweet as sucrose (The European Commission, 2025, E951)[^10]
///
/// Corroborated by (Goff & Hartel, 2013, p. 74)[^2], (Goff & Hartel, 2025, p. 72)[^20],
/// (International Food Information Council Foundation, 2019, "What is aspartame?")[^21], (Nabors,
/// 2012, p. 61)[^48], and (Spillane, 2006, Table 9.4, p. 187)[^9].
///
/// Others give less: 180 (Hull, 2010, Appendix C.3, p. 324)[^15], also against 6% sucrose (Nabors,
/// 2012, p. 165)[^48], and 133 against 10% (Belitz et al., 2009, Table 8.10, p. 441)[^17].
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/21.md")]
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/17.md")]
pub const ASPARTAME: f64 = 200.0 * 100.0;
/// Range reported for [`ASPARTAME`] (Spillane, 2006, Table 9.4, p. 187)[^9], by the food or drink
/// it's in (Nabors, 2012, p. 60)[^48]
///
/// Others differ: 180-250 times as sweet as sucrose (Goff & Hartel, 2025, Table 3.7, p. 70)[^20],
/// and, in water, from 100 against 15% sucrose to 215 against 4.3%, and 340 at the taste threshold
/// (Belitz et al., 2009, Table 8.10, p. 441)[^17].
///
/// ```
/// # use sci_cream::constants::pod::{ASPARTAME, ASPARTAME_RANGE};
/// assert!(ASPARTAME_RANGE.contains(&ASPARTAME));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/17.md")]
pub const ASPARTAME_RANGE: Range<f64> = 16_000.0..22_000.0;
/// About 30 times as sweet as sucrose (Spillane, 2006, Table 9.4, p. 188)[^9]
///
/// Corroborated by (Hull, 2010, Appendix C.3, p. 324)[^15], (Nabors, 2012, p. 95)[^48], and (The
/// European Commission, 2025, E952)[^10], which gives it for the sodium and calcium salts, and 40
/// for cyclamic acid. Another source gives 35, against 10% sucrose (Belitz et al., 2009,
/// p. 435)[^17].
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/17.md")]
pub const CYCLAMATE: f64 = 30.0 * 100.0;
/// Range reported for [`CYCLAMATE`], from 24 times as sweet as sucrose, against a 20% solution of
/// it, to 40, against a 2% one (Nabors, 2012, p. 95)[^48]
///
/// ```
/// # use sci_cream::constants::pod::{CYCLAMATE, CYCLAMATE_RANGE};
/// assert!(CYCLAMATE_RANGE.contains(&CYCLAMATE));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
pub const CYCLAMATE_RANGE: Range<f64> = 2_400.0..4_000.0;
/// The middle of 300-500 times as sweet as sucrose (The European Commission, 2025, E954)[^10],
/// (Goff & Hartel, 2013, p. 74)[^2]
///
/// Others give a single value:
/// - 300 (Hull, 2010, Appendix C.3, p. 324)[^15], as most publications do (Nabors, 2012,
///   p. 153)[^48], or against 7% sucrose (Spillane, 2006, Table 9.4, p. 190)[^9]
/// - 450, against 10% sucrose (Hull, 2010, Table 16.1, p. 234)[^15]
/// - 550, against 10% sucrose, and 450 for its sodium salt (Belitz et al., 2009, p. 433)[^17]
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/17.md")]
pub const SACCHARIN: f64 = 400.0 * 100.0;
/// Range reported for [`SACCHARIN`], by its concentration in water (Nabors, 2012, p. 151)[^48]
///
/// Others give narrower ranges: 200-700 times as sweet as sucrose (Spillane, 2006, Table 9.4,
/// p. 190)[^9], and 300-500 (The European Commission, 2025, E954)[^10], (Goff & Hartel, 2013,
/// p. 74)[^2].
///
/// ```
/// # use sci_cream::constants::pod::{SACCHARIN, SACCHARIN_RANGE};
/// assert!(SACCHARIN_RANGE.contains(&SACCHARIN));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
pub const SACCHARIN_RANGE: Range<f64> = 20_000.0..80_000.0;
/// About 600 times as sweet as sucrose (Castro-Muñoz, 2022)[^11], (Hull, 2010, Appendix C.3,
/// p. 324)[^15]
///
/// Corroborated by (Goff & Hartel, 2013, p. 75)[^2], (Goff & Hartel, 2025, Table 3.7, p. 70)[^20],
/// (Nabors, 2012, pp. 182-183)[^48], and (Spillane, 2006, Table 9.4, p. 191)[^9].
#[doc = include_str!("../../docs/references/index/11.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
pub const SUCRALOSE: f64 = 600.0 * 100.0;
/// Range reported for [`SUCRALOSE`], from 480 times as sweet as sucrose, against a 9-10% solution
/// of it, to 750, against a 3% one (Nabors, 2012, p. 183)[^48]
///
/// Another source gives 385-650, by the food or drink it's in (Schiffman, 2013,
/// introduction)[^23].
///
/// ```
/// # use sci_cream::constants::pod::{SUCRALOSE, SUCRALOSE_RANGE};
/// assert!(SUCRALOSE_RANGE.contains(&SUCRALOSE));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/23.md")]
pub const SUCRALOSE_RANGE: Range<f64> = 48_000.0..75_000.0;

/// The mean of stevioside, 210 times as sweet as sucrose, and rebaudioside A, about 240 (Spillane,
/// 2006, p. 297)[^9]
///
/// Others differ. For stevioside, they give 300 (Hull, 2010, Appendix C.3, p. 324)[^15], against
/// 0.4% sucrose (Spillane, 2006, Table 9.4, p. 190)[^9] or 4% (Belitz et al., 2009, p. 438)[^17].
/// For rebaudioside A, one gives 200, against 6% sucrose (Nabors, 2012, p. 165)[^48].
///
/// <div class='warning'>
/// The POD values for steviosides vary significantly between different sources, are dependent
/// on concentration, extract purity, and on specific glycoside composition. The values listed
/// here are very rough estimations for general reference only. Given that, and that products
/// rarely list the exact amounts of extracts used, these should not be used to calculate POD
/// contributions in formulations; ingredients should explicitly provide POD values instead.
/// </div>
///
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/15.md")]
#[doc = include_str!("../../docs/references/index/17.md")]
#[doc = include_str!("../../docs/references/index/48.md")]
pub const STEVIOSIDES: f64 = 225.0 * 100.0;
/// Range reported for [`STEVIOSIDES`], from the low end of stevioside's (Nabors, 2012, p. 165)[^48]
/// to the high end of rebaudioside A's (Spillane, 2006, Table 9.7, p. 212)[^9]
///
/// Sources differ, partly by the glycosides they cover. In times as sweet as sucrose, they give:
/// - Stevioside: 150-250 (Nabors, 2012, p. 165)[^48], 100-150 (Goff & Hartel, 2013, p. 75)[^2]
/// - Rebaudioside A: 200-300 (Nabors, 2012, p. 165)[^48], 250-450 (Spillane, 2006, Table 9.7,
///   p. 212)[^9]
/// - Steviol glycosides, at least 95% pure: 200-350, against 5% sucrose (The European Commission,
///   2025, E960a)[^10]
/// - Stevioside and rebaudioside: 100-150 (Goff & Hartel, 2025, p. 73)[^20]
/// - Steviol glycosides, or stevia, in general: 40-300 (Goff & Hartel, 2025, Table 3.7,
///   p. 70)[^20], 50-350 (Priscilla, 2018, "Abstract")[^28]
///
/// ```
/// # use sci_cream::constants::pod::{STEVIOSIDES, STEVIOSIDES_RANGE};
/// assert!(STEVIOSIDES_RANGE.contains(&STEVIOSIDES));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/10.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/28.md")]
pub const STEVIOSIDES_RANGE: Range<f64> = 15_000.0..45_000.0;
/// About the middle of 250-425 times as sweet as sucrose, for mogroside V, the main one (Spillane,
/// 2006, p. 297)[^9]
///
/// Monk fruit concentrate, an extract of varying composition, is less sweet, about 250 (Goff &
/// Hartel, 2025, Table 3.7, p. 70)[^20].
///
/// <div class='warning'>
/// The POD values for mogrosides vary significantly between different sources, are dependent
/// on concentration, extract purity, and on specific glycoside composition. The values listed
/// here are very rough estimations for general reference only. Given that, and that products
/// rarely list the exact amounts of extracts used, these should not be used to calculate POD
/// contributions in formulations; ingredients should explicitly provide POD values instead.
/// </div>
///
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const MOGROSIDES: f64 = 340.0 * 100.0;
/// Range reported for [`MOGROSIDES`], by concentration: mogroside IV is 233-392 times as sweet as
/// sucrose, and mogroside V 250-425 (Nabors, 2012, p. 227)[^48], (Spillane, 2006, Table 9.7,
/// p. 210)[^9]
///
/// Another source gives 100-250, for monk fruit sweeteners (International Food Information Council,
/// 2021, "What are monk fruit sweeteners?")[^30].
///
/// ```
/// # use sci_cream::constants::pod::{MOGROSIDES, MOGROSIDES_RANGE};
/// assert!(MOGROSIDES_RANGE.contains(&MOGROSIDES));
/// ```
#[doc = include_str!("../../docs/references/index/48.md")]
#[doc = include_str!("../../docs/references/index/9.md")]
#[doc = include_str!("../../docs/references/index/30.md")]
pub const MOGROSIDES_RANGE: Range<f64> = 23_300.0..42_500.0;

/// (Niness, 1999, "Inulin and Oligofructose: What Are They?")[^24]
#[doc = include_str!("../../docs/references/index/24.md")]
pub const INULIN: f64 = 0.0;
/// (Niness, 1999, "Inulin and Oligofructose: What Are They?")[^24]
#[doc = include_str!("../../docs/references/index/24.md")]
pub const OLIGOFRUCTOSE: f64 = 40.0;
