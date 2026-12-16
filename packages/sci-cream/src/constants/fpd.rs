//! Constants and utilities for [Freezing Point Depression
//! (FPD)](crate::docs#freezing-point-depression) calculations

use std::ops::Range;

use crate::fpd::{FpdMethod, PacToFpdMethod};

#[cfg(doc)]
use crate::fpd::{FPD, compute_pac_from_fpd_curve_point};

/// The default [`FpdMethod`], used by [`FPD::compute_from_composition`].
///
/// Also used by `balancing::translate::translate_target_value` to invert FPD curve points to PAC
/// values via [`compute_pac_from_fpd_curve_point`]; it must match the forward computation's method.
pub const DEFAULT_FPD_METHOD: FpdMethod = FpdMethod::SciCream(PacToFpdMethod::Interpolation);

/// Typical x-axis value ("hardness" or "frozen water") of an FPD curve at the draw temperature of
/// an ice cream mix, at which it leaves the freezer
///
/// _Assuming a typical ice cream formulation, about 50% of the water is in the form of ice at draw
/// temperature (-5 to -6°C)_ (Goff & Hartel, 2025, p. 281)[^20]. Goff (n.d., "7. Freezing/Whipping
/// of Ice Cream")[^90], Tetra Pak (n.d., ch. 21)[^162], Gallagher (2024, p. 5)[^163], and Warren
/// (2015, p. 6)[^164] also give about 50%.
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/90.md")]
#[doc = include_str!("../../docs/references/index/162.md")]
#[doc = include_str!("../../docs/references/index/163.md")]
#[doc = include_str!("../../docs/references/index/164.md")]
pub const DRAW_TEMP_X_AXIS: f64 = 50.0;

/// Typical x-axis value ("hardness" or "frozen water") of an FPD curve at the serving temperature
/// of an ice cream mix
///
/// _Whatever our serving temperature, they will be balanced so that, at this temperature, they
/// have 75% of frozen water_ (Corvitto, 2005, p. 81)[^3], as on pp. 51 and 77. Clarke (2004,
/// p. 143)[^4] also gives about 75%, and Goff (n.d., "30. Structure from the Ice crystals")[^90]
/// about 72% at a typical serving temperature of -16°C.
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/4.md")]
#[doc = include_str!("../../docs/references/index/90.md")]
pub const SERVING_TEMP_X_AXIS: f64 = 75.0;

/// Range of hardness (%) at which ice cream counts as standard, read on the "hardness" FPD curve
///
/// Below its start ice cream counts as soft, and from its end as hard. The sources speak of frozen
/// water; the hardness curve stands in for it here, as it does for [`SERVING_TEMP_X_AXIS`].
///
/// The end is sourced: _The products are hardened when a minimum of 80% of the water is frozen
/// into ice crystals_ (Tetra Pak, n.d., ch. 21)[^162]. From about 50% at draw, the ice _increases
/// to about 80% when the temperature has decreased to -18°C_ (Goff & Hartel, 2025, p. 281)[^20].
/// This is a hardened state, not a limit on scooping.
///
/// The start is not sourced: no source found gives a share of frozen water at which ice cream stops
/// being soft. It sits 5 points below [`SERVING_TEMP_X_AXIS`], as the end sits 5 points above it,
/// so the range is centered on the serving point:
///
/// ```
/// # use sci_cream::constants::fpd::{SERVING_TEMP_X_AXIS, STANDARD_HARDNESS_X_AXIS};
/// let range = STANDARD_HARDNESS_X_AXIS;
/// assert_eq!((range.start + range.end) / 2.0, SERVING_TEMP_X_AXIS);
/// ```
///
/// Corroborated by built-in Underbelly recipes, read at -14°C:
/// - Grand Marnier Ice Cream (67%, soft)
/// - Standard Base (77%, standard)
/// - Double/Single Origin Chocolate (~88%, hard)
#[doc = include_str!("../../docs/references/index/162.md")]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const STANDARD_HARDNESS_X_AXIS: Range<f64> = 70.0..80.0;

/// Temperature (°C) of a home freezer, at which ice cream is typically kept and served from
///
/// Underbelly takes ice cream _out of a normal freezer (0°F / -18°C)_ (Raphaelson, 2016)[^7], and
/// Clarke (2004, p. 77)[^4] gives -18°C as _a typical serving temperature_. A restaurant's freezer
/// runs at -18 to -20°C (Corvitto, 2005, p. 33)[^3], and _after hardening, ice cream is commonly
/// stored at -18°C to -23°C_ (Warren, 2015)[^164].
#[doc = include_str!("../../docs/references/index/7.md")]
#[doc = include_str!("../../docs/references/index/4.md")]
#[doc = include_str!("../../docs/references/index/3.md")]
#[doc = include_str!("../../docs/references/index/164.md")]
pub const HOME_FREEZER_TEMP: f64 = -18.0;

/// Temperature (°C) of a storage freezer, colder than [`HOME_FREEZER_TEMP`], at which ice cream
/// keeps for long periods
///
/// _Below about -25° C, ice cream is stable for indefinite periods without danger of ice crystal
/// growth_ (Goff, n.d., "8. Hardening")[^90], and hardening takes it to -25 to -30°C (Goff &
/// Hartel, 2013, ch. 1)[^2]. The cold chain has it _stored at -18°F (-27.8°C) or lower_ (Global
/// Cold Chain Foundation, 2024)[^165].
#[doc = include_str!("../../docs/references/index/90.md")]
#[doc = include_str!("../../docs/references/index/2.md")]
#[doc = include_str!("../../docs/references/index/165.md")]
pub const STORAGE_FREEZER_TEMP: f64 = -25.0;

/// PAC to FPD polynomial coefficients, a*x^2 + b*x + c => [a, b, c]
///
/// _Polynomial equation with intercept through zero derived from regression model where g
/// sucrose/100 g water is graphed against FPD °C._ (Goff & Hartel, 2025, Table 5.3.c, p. 162)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const PAC_TO_FPD_POLY_COEFFS: [f64; 3] = [-0.00009, -0.0612, 0.0];

/// Freezing Point Depression (FPD) constant (°C) for salts contained in MSNF and WS
///
/// _The freezing point depression for salts (°C) contained in MSNF and WS, ... based on the
/// average molecular weight and concentration of the salts present in milk._ (Goff & Hartel,
/// 2025, p. 158)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const FPD_CONST_FOR_MSNF_WS_SALTS: f64 = -2.37;

/// Sucrose equivalence of a gram of salt, _342/58.4 (5.9)_ as printed (Goff & Hartel, 2025,
/// p. 158)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const GOFF_HARTEL_SE_FACTOR_SALT: f64 = 5.9;

/// Sucrose equivalence of a gram of ethanol, _342/46 (7.4)_ as printed (Goff & Hartel, 2025,
/// p. 158)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const GOFF_HARTEL_SE_FACTOR_ALCOHOL: f64 = 7.4;

/// PAC to FPD lookup table
///
/// Table of empirical measurements, referenced from _Freezing point depression (°C) below 0 °C
/// of sucrose solutions (g/100 g water)_ (Goff & Hartel, 2025, Table 5.1, p. 160)[^20]
#[doc = include_str!("../../docs/references/index/20.md")]
pub const PAC_TO_FPD_TABLE: [(u32, f64); 61] = [
    // (g Sucrose/100g water, FPD (°C))
    (0, 0.00),
    (3, 0.18),
    (6, 0.35),
    (9, 0.53),
    (12, 0.72),
    (15, 0.90),
    (18, 1.10),
    (21, 1.29),
    (24, 1.47),
    (27, 1.67),
    (30, 1.86),
    (33, 2.03),
    (36, 2.21),
    (39, 2.40),
    (42, 2.60),
    (45, 2.78),
    (48, 2.99),
    (51, 3.20),
    (54, 3.42),
    (57, 3.63),
    (60, 3.85),
    (63, 4.10),
    (66, 4.33),
    (69, 4.54),
    (72, 4.77),
    (75, 5.00),
    (78, 5.26),
    (81, 5.53),
    (84, 5.77),
    (87, 5.99),
    (90, 6.23),
    (93, 6.50),
    (96, 6.80),
    (99, 7.04),
    (102, 7.32),
    (105, 7.56),
    (108, 7.80),
    (111, 8.04),
    (114, 8.33),
    (117, 8.62),
    (120, 8.92),
    (123, 9.19),
    (126, 9.45),
    (129, 9.71),
    (132, 9.96),
    (135, 10.22),
    (138, 10.47),
    (141, 10.72),
    (144, 10.97),
    (147, 11.19),
    (150, 11.41),
    (153, 11.63),
    (156, 11.88),
    (159, 12.14),
    (162, 12.40),
    (165, 12.67),
    (168, 12.88),
    (171, 13.08),
    (174, 13.28),
    (177, 13.48),
    (180, 13.68),
];

/// AFP of salt, the same as sucrose's
///
/// _"Salt, like saccarose, is an anti-freezer and has an AFP of 100"_ (Corvitto, 2005, p. 329)[^3]
#[doc = include_str!("../../docs/references/index/3.md")]
pub const CORVITTO_AFP_SALT: f64 = 100.0;

/// AFP of a gram of alcohol in a kg of mix
///
/// _"each percentage of alcohol in a kilo of mix is equal to 9 points of AFP"_ (Corvitto, 2005, p.
/// 357)[^3], a percentage being a gram per 100 g of spirit (Corvitto, 2005, p. 358)[^3]
#[doc = include_str!("../../docs/references/index/3.md")]
pub const CORVITTO_AFP_PER_ALCOHOL: f64 = 9.0;

/// Serving temperature by total AFP in points per kg of mix (Corvitto, 2005, p. 78)[^3]
///
/// The book gives 20-point ranges to a degree, from 241–260 points at -10°C to 401–420 at -18°C.
/// The table takes the middle of each, so its line, rounded, reads every range back.
///
/// Corvitto balances his mixes for about 75% frozen water at the serving temperature (Corvitto,
/// 2005, p. 81)[^3], the fraction [`SERVING_TEMP_X_AXIS`] uses. This table, however, doesn't
/// explicitly take into account effects that vary per mix, such as the milk salts' anti-freezing
/// effect and the mix's water content (Corvitto, 2005, pp. 76–78)[^3]. For his white creams, the
/// Goff & Hartel method (2025, p. 157)[^20] reaches its temperatures at about 70% frozen water
/// instead, or 67–69% counting the milk salts. This is the crate's own finding, reading the curve
/// with [`PAC_TO_FPD_POLY_COEFFS`] and taking a tenth of the AFP as
/// [`PAC::sugars`](field@crate::composition::PAC::sugars).
#[doc = include_str!("../../docs/references/index/20.md")]
#[doc = include_str!("../../docs/references/index/3.md")]
pub const CORVITTO_AFP_TO_SERVING_TEMP_TABLE: [(f64, f64); 9] = [
    // (afp, serving_temp)
    (250.5, -10.0),
    (270.5, -11.0),
    (290.5, -12.0),
    (310.5, -13.0),
    (330.5, -14.0),
    (350.5, -15.0),
    (370.5, -16.0),
    (390.5, -17.0),
    (410.5, -18.0),
];

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[expect(clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use super::*;
    use crate::util::{
        fast_interpolate_pairs, interpolate_pairs, table_supports_fast_interpolation, table_supports_interpolation,
    };

    #[test]
    fn standard_hardness_starts_past_draw_and_brackets_serving() {
        assert_true!(DRAW_TEMP_X_AXIS < STANDARD_HARDNESS_X_AXIS.start);
        assert_true!(STANDARD_HARDNESS_X_AXIS.contains(&SERVING_TEMP_X_AXIS));
    }

    #[test]
    fn storage_freezer_is_colder_than_home_freezer() {
        assert_true!(STORAGE_FREEZER_TEMP < HOME_FREEZER_TEMP);
    }

    #[test]
    fn pac_to_fpd_table_supports_fast_interpolation() {
        assert_true!(table_supports_interpolation(&PAC_TO_FPD_TABLE, |p| p.0.into()));
        assert_true!(table_supports_fast_interpolation(&PAC_TO_FPD_TABLE));
    }

    #[test]
    fn pac_to_fpd_table_supports_inverse_interpolation() {
        assert_true!(table_supports_interpolation(&PAC_TO_FPD_TABLE, |p| p.1));
    }

    #[test]
    fn interpolate_pairs_recovers_pac_to_fpd_table() {
        for (pac, expected_fpd) in &PAC_TO_FPD_TABLE {
            assert_eq!(interpolate_pairs(&PAC_TO_FPD_TABLE, (*pac).into(), |p| p.0.into(), |p| p.1), *expected_fpd);
        }
    }

    #[test]
    fn fast_interpolate_pairs_recovers_pac_to_fpd_table() {
        for (pac, expected_fpd) in &PAC_TO_FPD_TABLE {
            assert_eq!(fast_interpolate_pairs(&PAC_TO_FPD_TABLE, (*pac).into()), *expected_fpd);
        }
    }

    #[test]
    fn corvitto_afp_to_serving_temp_table_supports_interpolation() {
        assert_true!(table_supports_interpolation(&CORVITTO_AFP_TO_SERVING_TEMP_TABLE, |p| p.0));
    }

    #[test]
    fn interpolate_pairs_recovers_corvitto_afp_to_serving_temp_table() {
        for (afp, expected_serving_temp) in &CORVITTO_AFP_TO_SERVING_TEMP_TABLE {
            assert_eq!(
                interpolate_pairs(&CORVITTO_AFP_TO_SERVING_TEMP_TABLE, *afp, |p| p.0, |p| p.1),
                *expected_serving_temp,
            );
        }
    }
}
