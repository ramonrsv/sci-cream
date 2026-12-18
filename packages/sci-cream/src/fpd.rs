//! [Freezing Point Depression (FPD)](crate::docs#freezing-point-depression) properties and
//! associated calculations.
//!
//! This module contains structs to represent FPD properties of ice cream mixes, including [FPD
//! curves](crate::docs#freezing-point-depression-curve), as well as functionality to calculate
//! these using the Goff & Hartel method (2025, p. 157)[^20], Corvitto's (2005, pp. 76–78)[^3], and
//! the crate's own Sci-Cream method, which builds on the first and on Corvitto's (2005, p. 243)[^3]
//! hardness factors for cocoa and nuts.
#![doc = include_str!("../docs/references/index/20.md")]
#![doc = include_str!("../docs/references/index/3.md")]

use std::ops::RangeInclusive;

use approx::abs_diff_eq;
use serde::{Deserialize, Serialize};
use strum_macros::EnumIter;

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

use crate::{
    composition::{CompKey, Composition},
    constants::{
        fpd::{
            CORVITTO_AFP_PER_ALCOHOL, CORVITTO_AFP_SALT, CORVITTO_AFP_TO_SERVING_TEMP_TABLE, DEFAULT_FPD_METHOD,
            DRAW_TEMP_X_AXIS, FPD_CONST_FOR_MSNF_WS_SALTS, GOFF_HARTEL_SE_FACTOR_ALCOHOL, GOFF_HARTEL_SE_FACTOR_SALT,
            PAC_TO_FPD_POLY_COEFFS, PAC_TO_FPD_TABLE, SERVING_TEMP_X_AXIS,
        },
        tolerances::COMPOSITION_EPSILON,
    },
    error::{Error, Result},
    util::{fast_interpolate_pairs, impl_abs_diff_eq, interpolate_pairs},
};

#[cfg(doc)]
use crate::{constants::pac, properties};

/// Keys for accessing specific composition values from an [`FPD`] via [`FPD::get()`]
///
/// This exists largely to mirror how [`CompKey`] and [`Composition::get()`] work, which is helpful
/// in downstream applications, e.g. to have a single flattened list of keys for properties; see
/// [`PropKey`](properties::PropKey) and [`MixProperties::get()`](properties::MixProperties::get).
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(EnumIter, Hash, PartialEq, Eq, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum FpdKey {
    /// [Freezing Point Depression (FPD)](crate::docs#freezing-point-depression) in °C
    ///
    /// This denotes the temperature at which a mix begins to freeze, which is typically depressed
    /// to a temperature lower than 0°C, that at which pure water freezes. This value is the first
    /// point on the [frozen water curve](crate::docs#freezing-point-depression-curve) at which the
    /// x-axis is 0% frozen water; see [`CurvePoint`] and [`Curves::frozen_water`].
    FPD,
    /// Temperature in °C at which the mix is drawn from the freezer
    ///
    /// This is the y-value (temperature) of the [hardness](Curves::hardness) [FPD
    /// curve](crate::docs#freezing-point-depression-curve) in [`Curves`] at the hardness of a mix
    /// leaving the freezer, [`DRAW_TEMP_X_AXIS`].
    DrawTemp,
    /// Temperature in °C at which the mix reaches its serving hardness
    ///
    /// This is the y-value (temperature) of the [hardness](Curves::hardness) [FPD
    /// curve](crate::docs#freezing-point-depression-curve) in [`Curves`] at the hardness of a mix
    /// being served, [`SERVING_TEMP_X_AXIS`].
    ServingTemp,
}

impl FpdKey {
    /// The admissible interval for a target value of this key: at most 0°C, as each is a
    /// temperature
    #[must_use]
    pub const fn target_domain(self) -> RangeInclusive<f64> {
        match self {
            Self::FPD | Self::DrawTemp | Self::ServingTemp => f64::NEG_INFINITY..=0.0,
        }
    }
}

/// Keys for selecting one of the [`Curves`] via [`Curves::get()`]
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(EnumIter, Hash, PartialEq, Eq, Copy, Clone, Debug)]
pub enum CurveKey {
    /// The [frozen water](Curves::frozen_water) curve
    FrozenWater,
    /// The [hardness](Curves::hardness) curve
    Hardness,
}

/// [Freezing Point Depression (FPD)](crate::docs#freezing-point-depression) properties...
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(PartialEq, Clone, Debug)]
pub struct FPD {
    /// [FPD](crate::docs#freezing-point-depression) in °C, maps to [`FpdKey::FPD`]
    pub fpd: f64,
    /// Draw temperature in °C, maps to [`FpdKey::DrawTemp`]
    pub draw_temp: f64,
    /// Serving temperature in °C, maps to [`FpdKey::ServingTemp`]
    pub serving_temp: f64,
    /// [FPD curves](crate::docs#freezing-point-depression-curve) for the mix
    #[cfg_attr(feature = "wasm", wasm_bindgen(getter_with_clone))]
    pub curves: Curves,
}

impl FPD {
    /// Create an empty FPD properties, which is equivalent to the properties of a 100% water
    #[must_use]
    pub fn empty() -> Self {
        Self {
            fpd: 0.0,
            draw_temp: 0.0,
            serving_temp: 0.0,
            curves: Curves::empty(),
        }
    }

    /// Compute FPD properties from a given mix composition.
    ///
    /// A [`Composition::empty()`] is equivalent to a 100% water composition, and will result in an
    /// [`FPD`](Self::fpd), [draw temperature](Self::draw_temp), and [serving
    /// temperature](Self::serving_temp) of 0°C, and straight [curves](Self::curves) at 0°C.
    ///
    /// This uses [`DEFAULT_FPD_METHOD`]; see [`compute_with`](Self::compute_with) for the others.
    ///
    /// # Errors
    ///
    /// Forwards any errors that may arise from [`compute_fpd_curves`].
    pub fn compute_from_composition(composition: Composition) -> Result<Self> {
        Self::compute_with(composition, DEFAULT_FPD_METHOD)
    }

    /// Compute FPD properties from a given mix composition, using the specified method.
    ///
    /// [`FpdMethod::Corvitto`] gives only a serving temperature, from [`compute_afp_corvitto`]; the
    /// FPD, the draw temperature, and the curves are [`f64::NAN`] under it.
    ///
    /// # Errors
    ///
    /// Forwards any errors that may arise from [`compute_fpd_curves`] or [`compute_afp_corvitto`].
    pub fn compute_with(composition: Composition, method: FpdMethod) -> Result<Self> {
        let curves = match method {
            FpdMethod::GoffHartel(_) | FpdMethod::SciCream(_) => compute_fpd_curves(composition, method)?,
            FpdMethod::Corvitto => {
                return Ok(Self {
                    fpd: f64::NAN,
                    draw_temp: f64::NAN,
                    serving_temp: compute_afp_corvitto(composition)?.serving_temp,
                    curves: Curves::flat(f64::NAN),
                });
            }
        };

        let fpd = curves.frozen_water[0].temp;
        let draw_temp = curves.temp_at_x_axis(CurveKey::Hardness, DRAW_TEMP_X_AXIS);
        let serving_temp = curves.temp_at_x_axis(CurveKey::Hardness, SERVING_TEMP_X_AXIS);

        Ok(Self {
            fpd,
            draw_temp,
            serving_temp,
            curves,
        })
    }
}

#[cfg_attr(feature = "wasm", wasm_bindgen)]
impl FPD {
    /// Access specific FPD property values via an [`FpdKey`]
    #[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
    #[must_use]
    pub fn get(&self, key: FpdKey) -> f64 {
        match key {
            FpdKey::FPD => self.fpd,
            FpdKey::DrawTemp => self.draw_temp,
            FpdKey::ServingTemp => self.serving_temp,
        }
    }
}

/// A point on an [FPD curve](crate::docs#freezing-point-depression-curve), representing the
/// relationship between temperature (y-axis) and frozen water percentage or hardness (x-axis)
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(PartialEq, Copy, Clone, Debug)]
pub struct CurvePoint {
    /// The x-axis value, representing either frozen water percentage or hardness
    ///
    /// This value ranges from 0 to 100, representing the percentage of the total water in the mix
    /// that is frozen, or the "hardness" in [`Curves::hardness`], at a given temperature.
    pub x_axis: f64,
    /// The y-axis value, representing temperature in °C, less than or equal to 0°C
    pub temp: f64,
}

impl CurvePoint {
    /// Create a new [`CurvePoint`] with the given x-axis and temperature values
    #[must_use]
    pub const fn new(x_axis: f64, temp: f64) -> Self {
        Self { x_axis, temp }
    }
}

/// [Freezing Point Depression Curves](crate::docs#freezing-point-depression-curve) for a mix
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(PartialEq, Clone, Debug)]
pub struct Curves {
    /// Represents the relationship between frozen water percentage and temperature
    ///
    /// That is, the percentage of the total water in the mix that is frozen at a given temperature.
    #[cfg_attr(feature = "wasm", wasm_bindgen(getter_with_clone))]
    pub frozen_water: Vec<CurvePoint>,
    /// Represents the relationship between "hardness" and temperature
    ///
    /// "Hardness" attempts to quantify the perceived firmness of the mix at various temperatures.
    /// Under [`FpdMethod::GoffHartel`], this curve equals the `frozen_water` curve, frozen water
    /// being a proxy for hardness. Under [`FpdMethod::SciCream`], it also takes in Corvitto's
    /// hardness factors, e.g. from cocoa or nut ingredients. Under [`FpdMethod::Corvitto`], which
    /// gives no curves, its temperatures are [`f64::NAN`].
    #[cfg_attr(feature = "wasm", wasm_bindgen(getter_with_clone))]
    pub hardness: Vec<CurvePoint>,
}

impl Curves {
    /// Create empty FPD curves, which are straight lines at 0°C, equivalent to those of 100% water
    #[must_use]
    pub fn empty() -> Self {
        Self::flat(0.0)
    }

    /// Both curves at `temp`, over the x values of computed curves
    fn flat(temp: f64) -> Self {
        let make_curve = || {
            (0..100)
                .map(|x_axis| CurvePoint::new(f64::from(x_axis), temp))
                .collect()
        };

        Self {
            frozen_water: make_curve(),
            hardness: make_curve(),
        }
    }

    /// The curve that `key` selects
    #[must_use]
    pub fn get(&self, key: CurveKey) -> &[CurvePoint] {
        match key {
            CurveKey::FrozenWater => &self.frozen_water,
            CurveKey::Hardness => &self.hardness,
        }
    }

    /// The x value, frozen water or hardness in %, at which the `key` curve reaches `temp` in °C
    ///
    /// Interpolates linearly between points. Warmer than the curve's first point, the mix hasn't
    /// begun to freeze, so it is 0; colder than its last, [`f64::NAN`].
    #[must_use]
    pub fn x_axis_at_temp(&self, key: CurveKey, temp: f64) -> f64 {
        let curve = self.get(key);
        if curve.first().is_some_and(|first| temp > first.temp) {
            return 0.0;
        }

        curve
            .windows(2)
            .find(|pair| pair[0].temp >= temp && pair[1].temp <= temp)
            .map_or(f64::NAN, |pair| {
                let (high, low) = (&pair[0], &pair[1]);
                let slope = (low.x_axis - high.x_axis) / (low.temp - high.temp);
                high.x_axis + (temp - high.temp) * slope
            })
    }

    /// The temperature in °C of the `key` curve at `x_axis`, frozen water or hardness in %
    ///
    /// Reads a point's own temperature at its x value, interpolates linearly between points, and
    /// is [`f64::NAN`] outside the curve's x range.
    #[must_use]
    pub fn temp_at_x_axis(&self, key: CurveKey, x_axis: f64) -> f64 {
        let curve = self.get(key);
        let i = curve.partition_point(|point| point.x_axis < x_axis);

        match curve.get(i) {
            Some(point) if point.x_axis <= x_axis => point.temp,
            Some(right) if i > 0 => {
                let left = &curve[i - 1];
                let slope = (right.temp - left.temp) / (right.x_axis - left.x_axis);
                left.temp + (x_axis - left.x_axis) * slope
            }
            _ => f64::NAN,
        }
    }
}

/// Methods for calculating FPD from [PAC](crate::docs#pac-afp-fpdf-se)
#[derive(Copy, Clone, Debug)]
pub enum PacToFpdMethod {
    /// FPD from PAC via interpolation of [`PAC_TO_FPD_TABLE`]
    Interpolation,
    /// FPD from PAC via polynomial equation with coefficients [`PAC_TO_FPD_POLY_COEFFS`]
    Polynomial,
}

/// Methods for computing [FPD](crate::docs#freezing-point-depression) properties
#[derive(Copy, Clone, Debug)]
pub enum FpdMethod {
    /// Goff & Hartel method (2025, pp. 157–160)[^20]
    ///
    /// - The sugars' sucrose equivalence, with salt and alcohol at the book's factors, read off the
    ///   sucrose curve by the given [`PacToFpdMethod`], plus a linear term for the milk salts.
    /// - Past the sucrose table's 180 g per 100 g of water, where the book gives no rule,
    ///   interpolation extends the table's last segment.
    /// - Hardness factors, which the book doesn't have, are left out, so the hardness curve
    ///   copies the frozen-water curve.
    ///
    /// See [`compute_fpd_curve_step_goff_hartel`].
    #[doc = include_str!("../docs/references/index/20.md")]
    GoffHartel(PacToFpdMethod),
    /// Corvitto's method (2005, pp. 76–78)[^3]
    ///
    /// - AFP per kg of mix, from the sugars, salt, and alcohol, less the hardening of cocoa and nut
    ///   fat, read to a serving temperature by the book's table.
    /// - No FPD, curves, or hardness reading, which the book doesn't give.
    ///
    /// See [`compute_afp_corvitto`].
    #[doc = include_str!("../docs/references/index/3.md")]
    Corvitto,
    /// The crate's own method, building on Goff & Hartel (2025, p. 157)[^20] and Corvitto (2005,
    /// p. 243)[^3]
    ///
    /// - From Goff & Hartel: the sucrose curve, read at PAC per 100 g of unfrozen water by the
    ///   given [`PacToFpdMethod`].
    /// - From Corvitto: the hardness factor, subtracted from PAC for the hardness curve.
    /// - Its own: one lookup of the summed PAC, with milk salts, salt, and alcohol each as PAC.
    ///
    /// See [`compute_fpd_curve_step_sci_cream`].
    #[doc = include_str!("../docs/references/index/20.md")]
    #[doc = include_str!("../docs/references/index/3.md")]
    SciCream(PacToFpdMethod),
}

/// Compute FPD curves for a given mix composition using the specified method
///
/// Returns the frozen water and hardness [`Curves`], using the specified `method`'s calculations;
/// the hardness curve mirrors frozen water for methods without a separate hardness estimation,
/// e.g. [`GoffHartel`](FpdMethod::GoffHartel).
///
/// # Errors
///
/// Returns an [`Error::UnsupportedFpdMethod`] for [`FpdMethod::Corvitto`], which has no curves, and
/// an [`Error::NegativePacValue`] if the mix's PAC, or its SE for
/// [`GoffHartel`](FpdMethod::GoffHartel), is negative.
pub fn compute_fpd_curves(composition: Composition, method: FpdMethod) -> Result<Curves> {
    // A loop per method, so the method is matched once rather than at every point
    match method {
        FpdMethod::GoffHartel(pac_to_fpd_method) => {
            let inputs = GoffHartelFpdCurveInputs::from(&composition);
            let get_fpd_from_pac = get_fpd_from_pac_fn(pac_to_fpd_method);
            curves_from_points(|frozen_water| {
                compute_fpd_curve_step_goff_hartel(inputs, frozen_water, &get_fpd_from_pac)
                    .map(|step| (step.fpd_total, step.fpd_total))
            })
        }
        FpdMethod::SciCream(pac_to_fpd_method) => {
            let inputs = SciCreamFpdCurveInputs::from(&composition);
            let get_fpd_from_pac = get_fpd_from_pac_fn(pac_to_fpd_method);
            curves_from_points(|frozen_water| {
                compute_fpd_curve_step_sci_cream(inputs, frozen_water, &get_fpd_from_pac)
                    .map(|step| (step.fpd_exc_hf, step.fpd_inc_hf))
            })
        }
        FpdMethod::Corvitto => Err(Error::UnsupportedFpdMethod(method)),
    }
}

/// Builds the curves from `point`, which gives each point's `(fpd_frozen_water, hardness_fpd)` pair
fn curves_from_points(point: impl Fn(f64) -> Result<(f64, f64)>) -> Result<Curves> {
    let mut curves = Curves {
        frozen_water: Vec::new(),
        hardness: Vec::new(),
    };

    for x_axis in 0..100 {
        let frozen_water = f64::from(x_axis);
        let (fpd_fw, fpd_hardness) = point(frozen_water)?;

        curves.frozen_water.push(CurvePoint::new(frozen_water, fpd_fw));
        curves.hardness.push(CurvePoint::new(frozen_water, fpd_hardness));
    }

    Ok(curves)
}

/// Compute a single point of the FPD curves at `frozen_water` percent, using the specified method.
///
/// Returns an `(fpd_frozen_water, hardness_fpd)` pair for the respective FPD curves, using the
/// specified `method`'s calculations; the hardness curve mirrors frozen water for methods without a
/// separate hardness estimation, e.g. [`GoffHartel`](FpdMethod::GoffHartel).
///
/// For multiple points, prefer [`compute_fpd_curves`], which reads the composition only once.
///
/// # Errors
///
/// Returns an [`Error::FrozenWaterNotWithin100Percent`] if `frozen_water` is outside `[0, 100]`,
/// and an [`Error::UnsupportedFpdMethod`] for [`FpdMethod::Corvitto`], which has no curves.
/// Forwards any errors from the underlying step functions. See [`get_fpd_from_pac_interpolation`],
/// [`get_fpd_from_pac_polynomial`], [`compute_fpd_curve_step_goff_hartel`], and
/// [`compute_fpd_curve_step_sci_cream`] for more details on potential errors.
pub fn compute_fpd_curve_point(composition: Composition, frozen_water: f64, method: FpdMethod) -> Result<(f64, f64)> {
    if !(0.0..=100.0).contains(&frozen_water) {
        return Err(Error::FrozenWaterNotWithin100Percent(frozen_water));
    }

    match method {
        FpdMethod::GoffHartel(pac_to_fpd_method) => {
            let inputs = GoffHartelFpdCurveInputs::from(&composition);
            compute_fpd_curve_step_goff_hartel(inputs, frozen_water, &get_fpd_from_pac_fn(pac_to_fpd_method))
                .map(|step| (step.fpd_total, step.fpd_total))
        }
        FpdMethod::SciCream(pac_to_fpd_method) => {
            let inputs = SciCreamFpdCurveInputs::from(&composition);
            compute_fpd_curve_step_sci_cream(inputs, frozen_water, &get_fpd_from_pac_fn(pac_to_fpd_method))
                .map(|step| (step.fpd_exc_hf, step.fpd_inc_hf))
        }
        FpdMethod::Corvitto => Err(Error::UnsupportedFpdMethod(method)),
    }
}

/// The PAC-to-FPD conversion `pac_to_fpd_method` names, as the curve steps take it
fn get_fpd_from_pac_fn(pac_to_fpd_method: PacToFpdMethod) -> fn(f64) -> Result<f64> {
    match pac_to_fpd_method {
        PacToFpdMethod::Interpolation => get_fpd_from_pac_interpolation,
        PacToFpdMethod::Polynomial => |pac| get_fpd_from_pac_polynomial(pac, None),
    }
}

/// Compute the PAC at which an FPD curve passes through the given `(frozen_water, fpd)` point,
/// using the specified method — the inverse of [`compute_fpd_curve_point`].
///
/// The returned PAC is per 100 g of the mix's total water: the [`SciCream`](FpdMethod::SciCream)
/// curves read `pac2fpd(pac_per_water · 100 / (100 - x))` at `x` percent frozen water (the solutes
/// concentrate into the unfrozen fraction; see [`compute_fpd_curve_step_sci_cream`]), so pinning
/// the point solves to `pac_per_water = pac2fpd⁻¹(fpd) · (100 - x) / 100`. Read against the
/// hardness curve, the result is the mix's PAC net of the hardness factor; against the frozen-water
/// curve, its total PAC. Each [`PacToFpdMethod`] pairs with its own exact inverse conversion:
/// [`get_pac_from_fpd_interpolation`] or [`get_pac_from_fpd_polynomial`] — matching the forward
/// method makes the point inversion exact.
///
/// **Note**: [`FPD::compute_from_composition`]'s hardness reading linearly interpolates the
/// integer-`x` sampled curve (see [`Curves::x_axis_at_temp`]), so round-tripping a fractional
/// hardness reading through this inverse carries a small linearization residual.
///
/// # Errors
///
/// Returns an [`Error::FrozenWaterNotWithin100Percent`] if `frozen_water` is outside `[0, 100]`,
/// and an [`Error::UnsupportedFpdMethod`] for the [`GoffHartel`](FpdMethod::GoffHartel) method,
/// which sums per-component FPDs that a single PAC value cannot invert, and for
/// [`Corvitto`](FpdMethod::Corvitto), which has no curves. Also forwards any errors from the
/// PAC-from-FPD conversions, e.g. [`Error::PositiveFpdValue`].
pub fn compute_pac_from_fpd_curve_point(frozen_water: f64, fpd: f64, method: FpdMethod) -> Result<f64> {
    if !(0.0..=100.0).contains(&frozen_water) {
        return Err(Error::FrozenWaterNotWithin100Percent(frozen_water));
    }

    match method {
        FpdMethod::GoffHartel(_) | FpdMethod::Corvitto => Err(Error::UnsupportedFpdMethod(method)),
        FpdMethod::SciCream(pac_to_fpd_method) => {
            let pac_in_unfrozen_water = match pac_to_fpd_method {
                PacToFpdMethod::Interpolation => get_pac_from_fpd_interpolation(fpd)?,
                PacToFpdMethod::Polynomial => get_pac_from_fpd_polynomial(fpd, None)?,
            };

            Ok(pac_in_unfrozen_water * (100.0 - frozen_water) / 100.0)
        }
    }
}

/// Compute FPD from PAC via interpolation of [`PAC_TO_FPD_TABLE`]
///
/// Past the table's last row, it extends the table's last segment.
///
/// # Errors
///
/// Returns an [`Error::NegativePacValue`] if the provided PAC value is negative.
pub fn get_fpd_from_pac_interpolation(pac: f64) -> Result<f64> {
    if pac >= 0.0 {
        Ok(-fast_interpolate_pairs(&PAC_TO_FPD_TABLE, pac))
    } else {
        Err(Error::NegativePacValue(pac))
    }
}

/// Compute PAC from FPD via inverse interpolation of [`PAC_TO_FPD_TABLE`]
///
/// This function is the inverse of [`get_fpd_from_pac_interpolation`].
///
/// # Errors
///
/// Returns an [`Error::PositiveFpdValue`] if the provided FPD value is positive.
pub fn get_pac_from_fpd_interpolation(fpd: f64) -> Result<f64> {
    if fpd <= 0.0 {
        Ok(interpolate_pairs(&PAC_TO_FPD_TABLE, -fpd, |p| p.1, |p| f64::from(p.0)))
    } else {
        Err(Error::PositiveFpdValue(fpd))
    }
}

/// Compute FPD from PAC using a polynomial equation with given coefficients
///
/// The coefficients are in the form `[a, b, c]` for the polynomial equation `a*x^2 + b*x + c`.
/// They are an argument for flexibility, but are likely to always be [`PAC_TO_FPD_POLY_COEFFS`].
///
/// <div class='warning'>
/// Summing multiple PAC values and then computing FPD with this function can yield significantly
/// different results than computing FPD for each PAC value separately and then summing the FPDs,
/// particularly at higher PAC values. Summing the PAC values first is the recommended approach.
/// </div>
///
/// # Errors
///
/// Returns an [`Error::NegativePacValue`] if the provided PAC value is negative.
pub fn get_fpd_from_pac_polynomial(pac: f64, coeffs: Option<[f64; 3]>) -> Result<f64> {
    let [a, b, c] = coeffs.unwrap_or(PAC_TO_FPD_POLY_COEFFS);

    if pac < 0.0 {
        return Err(Error::NegativePacValue(pac));
    }

    Ok((a * pac.powi(2)) + (b * pac) + c)
}

/// Compute PAC from FPD using a polynomial equation with given coefficients
///
/// The coefficients are in the form `[a, b, c]` for the polynomial equation `a*x^2 + b*x + c`.
/// They are an argument for flexibility, but are likely to always be [`PAC_TO_FPD_POLY_COEFFS`].
///
/// This function is the inverse of [`get_fpd_from_pac_polynomial`].
///
/// # Errors
///
/// Returns an [`Error::PositiveFpdValue`] if the provided FPD value is positive, as FPD cannot be
/// positive. It may also return an [`Error::CannotComputePAC`] if the discriminant of the
/// polynomial equation is negative (i.e., no real roots exist), or if both roots are negative
/// (i.e., PAC cannot be negative) or both roots are positive (i.e., ambiguous PAC value).
pub fn get_pac_from_fpd_polynomial(fpd: f64, coeffs: Option<[f64; 3]>) -> Result<f64> {
    let [a, b, c] = coeffs.unwrap_or(PAC_TO_FPD_POLY_COEFFS);

    if fpd > 0.0 {
        return Err(Error::PositiveFpdValue(fpd));
    }

    let discriminant = b.powi(2) - 4.0 * a * (c - fpd);

    if discriminant < 0.0 {
        return Err(Error::CannotComputePAC("Discriminant is negative, no real roots exist".to_string()));
    }

    let sqrt_discriminant = discriminant.sqrt();
    let root1 = (-b + sqrt_discriminant) / (2.0 * a);
    let root2 = (-b - sqrt_discriminant) / (2.0 * a);

    if root1 < 0.0 && root2 < 0.0 {
        return Err(Error::CannotComputePAC("Both roots are negative, PAC cannot be negative".to_string()));
    }

    if root1 > 0.0 && root2 > 0.0 {
        return Err(Error::CannotComputePAC("Both roots are positive, ambiguous PAC value".to_string()));
    }

    Ok(root1.max(root2))
}

/// Compute serving temperature from AFP in points per kg of mix, using
/// [`CORVITTO_AFP_TO_SERVING_TEMP_TABLE`]
///
/// Past the table's ends, it extends the line its points lie on, at 20 points per °C.
///
/// # Errors
///
/// Returns an [`Error::NegativePacValue`] if the provided AFP value is negative.
pub fn get_serving_temp_from_afp_corvitto(afp: f64) -> Result<f64> {
    if afp >= 0.0 {
        Ok(interpolate_pairs(&CORVITTO_AFP_TO_SERVING_TEMP_TABLE, afp, |p| p.0, |p| p.1))
    } else {
        Err(Error::NegativePacValue(afp))
    }
}

/// A step in an FPD curve using the Goff & Hartel method
///
/// Maps to [`FpdMethod::GoffHartel`] and [`compute_fpd_curve_step_goff_hartel`].
#[derive(PartialEq, Copy, Clone, Debug)]
pub struct GoffHartelFpdCurveStep {
    /// Percentage of total water in mix that's frozen at this step
    pub frozen_water: f64,
    /// g/100g of mix that is still liquid water at this step
    pub water: f64,
    /// Sucrose equivalence (SE) at this step, g/100g water
    pub se: f64,
    /// FPD due to SE at this step, °C
    pub fpd_se: f64,
    /// FPD due to the salts in MSNF and WS at this step, °C
    pub fpd_sa: f64,
    /// Total FPD at this step, °C
    pub fpd_total: f64,
}

impl GoffHartelFpdCurveStep {
    /// Create an empty Goff-Hartel FPD curve step
    #[must_use]
    pub const fn empty() -> Self {
        Self {
            frozen_water: f64::NAN,
            water: f64::NAN,
            se: f64::NAN,
            fpd_se: f64::NAN,
            fpd_sa: f64::NAN,
            fpd_total: f64::NAN,
        }
    }
}

/// Compute a single step in the FPD curve using the Goff & Hartel method (2025, pp. 157–160)[^20]
///
/// SE is [`PACsgr`](CompKey::PACsgr) plus salt and alcohol at [`GOFF_HARTEL_SE_FACTOR_SALT`] and
/// [`GOFF_HARTEL_SE_FACTOR_ALCOHOL`] per gram, and `get_fpd_from_pac` reads its FPD at SE per
/// 100 g of unfrozen water. The salts in MSNF and WS add [`FPD_CONST_FOR_MSNF_WS_SALTS`] per gram
/// of MSNF per gram of unfrozen water.
///
/// # Errors
///
/// Forwards any errors that may arise from the provided `get_fpd_from_pac` function.
#[doc = include_str!("../docs/references/index/20.md")]
pub fn compute_fpd_curve_step_goff_hartel(
    inputs: GoffHartelFpdCurveInputs,
    next_frozen_water: f64,
    get_fpd_from_pac: &impl Fn(f64) -> Result<f64>,
) -> Result<GoffHartelFpdCurveStep> {
    let mut next = GoffHartelFpdCurveStep::empty();

    next.frozen_water = next_frozen_water;
    next.water = (100.0 - next.frozen_water) / 100.0 * inputs.water;
    next.se = inputs.se / next.water * 100.0;

    next.fpd_se = get_fpd_from_pac(next.se)?;
    next.fpd_sa = inputs.msnf * FPD_CONST_FOR_MSNF_WS_SALTS / next.water;
    next.fpd_total = next.fpd_se + next.fpd_sa;

    Ok(next)
}

/// The values of a mix's [`Composition`] that [`compute_fpd_curve_step_goff_hartel`] reads
#[derive(Copy, Clone, Debug)]
pub struct GoffHartelFpdCurveInputs {
    /// SE of the whole mix, g/100g of mix
    se: f64,
    water: f64,
    msnf: f64,
}

impl From<&Composition> for GoffHartelFpdCurveInputs {
    fn from(composition: &Composition) -> Self {
        Self {
            se: composition.get(CompKey::PACsgr)
                + composition.get(CompKey::Salt) * GOFF_HARTEL_SE_FACTOR_SALT
                + composition.get(CompKey::Alcohol) * GOFF_HARTEL_SE_FACTOR_ALCOHOL,
            water: composition.get(CompKey::Water),
            msnf: composition.get(CompKey::MSNF),
        }
    }
}

/// A mix's AFP by Corvitto's method, in points per kg of mix, as his recipe tables give it
///
/// Maps to [`FpdMethod::Corvitto`] and [`compute_afp_corvitto`].
#[derive(PartialEq, Copy, Clone, Debug)]
pub struct CorvittoAfp {
    /// AFP of the sugars, from [`PACsgr`](CompKey::PACsgr)
    pub sugars: f64,
    /// AFP of the alcohol, at [`CORVITTO_AFP_PER_ALCOHOL`] per gram
    pub alcohol: f64,
    /// AFP of the salt, at [`CORVITTO_AFP_SALT`]
    pub salt: f64,
    /// Hardening of cocoa and nut fat, a negative AFP, from [`HF`](CompKey::HF)
    pub hardening: f64,
    /// Total AFP, the sum of the above
    pub total: f64,
    /// Serving temperature in °C, from [`get_serving_temp_from_afp_corvitto`]
    pub serving_temp: f64,
}

/// Compute a mix's AFP and serving temperature using Corvitto's method (2005, pp. 76–78)[^3]
///
/// AFP is in points per kg of mix, 10 times the crate's PAC per 100 g. It sums the sugars'
/// [`PACsgr`](CompKey::PACsgr), salt at [`CORVITTO_AFP_SALT`] (p. 329)[^3], and alcohol at
/// [`CORVITTO_AFP_PER_ALCOHOL`] per gram (p. 357)[^3], less the hardening of cocoa and nut fat,
/// [`HF`](CompKey::HF) (pp. 243, 274)[^3]. Milk salts, which the book doesn't count, are left out.
///
/// # Errors
///
/// Forwards any errors from [`get_serving_temp_from_afp_corvitto`], e.g. for a negative total.
#[doc = include_str!("../docs/references/index/3.md")]
pub fn compute_afp_corvitto(composition: Composition) -> Result<CorvittoAfp> {
    let per_kg = |key| composition.get(key) * 10.0;

    let sugars = per_kg(CompKey::PACsgr);
    let alcohol = per_kg(CompKey::Alcohol) * CORVITTO_AFP_PER_ALCOHOL;
    let salt = per_kg(CompKey::Salt) * CORVITTO_AFP_SALT / 100.0;
    let hardening = -per_kg(CompKey::HF);
    let total = sugars + alcohol + salt + hardening;

    Ok(CorvittoAfp {
        sugars,
        alcohol,
        salt,
        hardening,
        total,
        serving_temp: get_serving_temp_from_afp_corvitto(total)?,
    })
}

/// A step in an FPD curve using the Sci-Cream method
///
/// Maps to [`FpdMethod::SciCream`] and
/// [`compute_fpd_curve_step_sci_cream`].
#[derive(PartialEq, Copy, Clone, Debug)]
pub struct SciCreamFpdCurveStep {
    /// Percentage of total water in mix that's frozen at this step
    pub frozen_water: f64,
    /// g/100g of mix that is still liquid water at this step
    pub water: f64,
    /// This includes PAC from salts in MSNF and WS, calculated with [`pac::MSNF_WS_SALTS`], and so
    /// [`FPD_CONST_FOR_MSNF_WS_SALTS`] is not applied separately as in the Goff & Hartel method.
    pub pac_exc_hf: f64,
    /// HF/water contribution to PAC at this step
    pub hf: f64,
    /// FPD due to PAC excluding hardness factor at this step, °C
    pub fpd_exc_hf: f64,
    /// FPD due to PAC and hardness factor at this step, °C
    pub fpd_inc_hf: f64,
}

impl SciCreamFpdCurveStep {
    /// Create an empty Sci-Cream FPD curve step
    #[must_use]
    pub const fn empty() -> Self {
        Self {
            frozen_water: f64::NAN,
            water: f64::NAN,
            pac_exc_hf: f64::NAN,
            hf: f64::NAN,
            fpd_exc_hf: f64::NAN,
            fpd_inc_hf: f64::NAN,
        }
    }
}

/// Compute a single step in the FPD curve using the Sci-Cream method
///
/// This function implements a modified version of the Goff & Hartel method (2025, p. 157)[^20]
/// implemented in [`compute_fpd_curve_step_goff_hartel`], with the difference that the
/// contributions from salts in MSNF and WS are included in the PAC values, which are summed before
/// computing FPD. This can yield significantly different results than computing FPD for each PAC
/// value separately and then summing the FPDs, particularly at higher PAC values. I theorize that
/// this method is more accurate, but it needs further validation.
///
/// The Corvitto method (2005, p. 243)[^3] for calculating hardness with cocoa and nut ingredients
/// is also integrated here, subtracting the hardness factor from the total PAC before computing
/// a separate FPD including hardness factor.
///
/// # Errors
///
/// Forwards any errors that may arise from the provided `get_fpd_from_pac` function.
#[doc = include_str!("../docs/references/index/20.md")]
#[doc = include_str!("../docs/references/index/3.md")]
pub fn compute_fpd_curve_step_sci_cream(
    inputs: SciCreamFpdCurveInputs,
    next_frozen_water: f64,
    get_fpd_from_pac: &impl Fn(f64) -> Result<f64>,
) -> Result<SciCreamFpdCurveStep> {
    let mut next = SciCreamFpdCurveStep::empty();

    if abs_diff_eq!(inputs.water, 0.0, epsilon = COMPOSITION_EPSILON) {
        return Ok(next);
    }

    next.frozen_water = next_frozen_water;
    next.water = (100.0 - next.frozen_water) / 100.0 * inputs.water;

    // It's important to sum the PAC values before computing FPD, rather than computing FPD for
    // each PAC value separately and summing the FPDs. See [`get_fpd_from_pac_polynomial`]'s docs.
    next.pac_exc_hf = inputs.total_pac / next.water * 100.0;
    next.hf = inputs.hf / next.water * 100.0;
    let pac_inc_hf = next.pac_exc_hf - next.hf;

    next.fpd_exc_hf = get_fpd_from_pac(next.pac_exc_hf)?;
    next.fpd_inc_hf = if pac_inc_hf >= 0.0 {
        get_fpd_from_pac(pac_inc_hf)?
    } else {
        f64::NAN
    };

    Ok(next)
}

/// The values of a mix's [`Composition`] that [`compute_fpd_curve_step_sci_cream`] reads
#[derive(Copy, Clone, Debug)]
pub struct SciCreamFpdCurveInputs {
    water: f64,
    total_pac: f64,
    hf: f64,
}

impl From<&Composition> for SciCreamFpdCurveInputs {
    fn from(composition: &Composition) -> Self {
        Self {
            water: composition.get(CompKey::Water),
            total_pac: composition.get(CompKey::TotalPAC),
            hf: composition.get(CompKey::HF),
        }
    }
}

impl Default for FPD {
    fn default() -> Self {
        Self::empty()
    }
}

impl_abs_diff_eq! { GoffHartelFpdCurveStep { frozen_water, water, se, fpd_se, fpd_sa, fpd_total } }
impl_abs_diff_eq! { SciCreamFpdCurveStep { frozen_water, water, pac_exc_hf, hf, fpd_exc_hf, fpd_inc_hf } }

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use std::sync::LazyLock;

    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::{assets::get_comp_by_name, util::AssertKeys};

    use super::*;
    use crate::{
        composition::{Carbohydrates, CompKey, Composition, EggSolids, Fats, PAC, Solids, SolidsBreakdown, Sugars},
        constants::{
            composition::dairy::{milk::STD_LACTOSE_IN_MSNF, whey::STD_LACTOSE_IN_WS},
            fpd::{CORVITTO_AFP_TO_SERVING_TEMP_TABLE, FPD_CONST_FOR_MSNF_WS_SALTS},
            hf, pac,
        },
    };

    fn get_fpd_from_pac_inter(pac: f64) -> Result<f64> {
        super::get_fpd_from_pac_interpolation(pac)
    }

    fn get_fpd_from_pac_poly(pac: f64) -> Result<f64> {
        super::get_fpd_from_pac_polynomial(pac, None)
    }

    /// Using [`PAC_TO_FPD_TABLE`] as f64 for testing `get_fpd_from_pac_*` functions
    static PAC_TO_FPD_TABLE_FLOAT: LazyLock<Vec<(f64, f64)>> = LazyLock::new(|| {
        PAC_TO_FPD_TABLE
            .iter()
            .map(|(pac, fpd)| (f64::from(*pac), -*fpd))
            .collect::<Vec<(f64, f64)>>()
    });

    /// Extend [`PAC_TO_FPD_TABLE_FLOAT`] with more granular values for testing
    const PAC_TO_FPD_TABLE_EXTENDED: [(f64, f64); 12] = [
        // (pac, expected_fpd)
        (0.5, -0.03),
        (1.0, -0.06),
        (1.5, -0.09),
        (2.0, -0.12),
        (2.5, -0.15),
        (93.5, -6.55),
        (94.0, -6.60),
        (94.5, -6.65),
        (95.0, -6.70),
        (95.5, -6.75),
        (177.1, -13.4867),
        (181.0, -13.7467),
    ];

    #[test]
    fn get_fpd_from_pac_interpolation() {
        for ref_table in [
            PAC_TO_FPD_TABLE_FLOAT.as_slice(),
            &PAC_TO_FPD_TABLE_EXTENDED[..],
            // Outliers that differ between interpolation and polynomial methods
            &[(38.2, -2.35)],
        ] {
            for (pac, expected_fpd) in ref_table {
                let fpd = get_fpd_from_pac_inter(*pac).unwrap();
                assert_eq_flt!(fpd, expected_fpd, epsilon = 0.001);
            }
        }
    }

    #[test]
    fn get_fpd_from_pac_polynomial() {
        for ref_table in [
            PAC_TO_FPD_TABLE_FLOAT.as_slice(),
            &PAC_TO_FPD_TABLE_EXTENDED[..],
            // Outliers that differ between interpolation and polynomial methods
            &[(38.2, -2.347)],
        ] {
            for (pac, expected_fpd) in ref_table {
                let fpd = get_fpd_from_pac_poly(*pac).unwrap();
                assert_eq_flt!(fpd, expected_fpd, epsilon = 0.35);
            }
        }
    }

    #[test]
    fn get_fpd_from_pac_polynomial_vs_interpolation() {
        #[expect(
            clippy::cast_precision_loss,
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss
        )]
        for pac_int in 0..=((200.0 / 0.25) as usize) {
            let pac = pac_int as f64 * 0.25;

            // Polynomial vs interpolation start to diverge a lot after PAC ~180
            let epsilon = if pac <= 180.0 { 0.35 } else { 0.85 };

            let fpd_poly = get_fpd_from_pac_poly(pac).unwrap();
            let fpd_inter = get_fpd_from_pac_inter(pac).unwrap();

            assert_eq_flt!(fpd_poly, fpd_inter, epsilon = epsilon);
        }
    }

    #[test]
    fn get_fpd_from_pac_interpolation_combine_pac_vs_fpd() {
        let whole_fpd = get_fpd_from_pac_inter(200.0).unwrap();
        let half_fpd = get_fpd_from_pac_inter(100.0).unwrap();
        let diff = (whole_fpd - half_fpd * 2.0).abs();
        assert_eq_6dp!(diff, 0.746_667);
    }

    #[test]
    fn get_fpd_from_pac_polynomial_combine_pac_vs_fpd() {
        let whole_fpd = get_fpd_from_pac_poly(200.0).unwrap();
        let half_fpd = get_fpd_from_pac_poly(100.0).unwrap();
        let diff = (whole_fpd - half_fpd * 2.0).abs();

        // Significant divergence at higher PAC values, see docs for [`get_fpd_from_pac_polynomial`]
        assert_eq_8dp!(diff, 1.8);
    }

    /// [`get_fpd_from_pac_polynomial`] above verifies the sanity of [`get_fpd_from_pac_polynomial`]
    /// With that verified, we can generate a reference table for testing other related functions.
    static PAC_TO_FPD_TABLE_POLY: LazyLock<Vec<(f64, f64)>> = LazyLock::new(|| {
        #[expect(
            clippy::cast_precision_loss,
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss
        )]
        (0..=((200.0 / 0.25) as usize))
            .map(|pac_int| pac_int as f64 * 0.25)
            .map(|pac| (pac, super::get_fpd_from_pac_polynomial(pac, None).unwrap()))
            .collect()
    });

    #[test]
    fn get_pac_from_fpd_polynomial() {
        for (expected_pac, fpd) in PAC_TO_FPD_TABLE_POLY.as_slice() {
            assert_eq_8dp!(super::get_pac_from_fpd_polynomial(*fpd, None).unwrap(), *expected_pac);
        }
    }

    #[test]
    fn get_pac_from_fpd_interpolation() {
        #[expect(
            clippy::cast_precision_loss,
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss
        )]
        // The grid extends past the last table row (PAC 180) to cover the extrapolated segment.
        for pac_int in 0..=((200.0 / 0.25) as usize) {
            let expected_pac = pac_int as f64 * 0.25;
            let fpd = get_fpd_from_pac_inter(expected_pac).unwrap();
            assert_eq_flt!(super::get_pac_from_fpd_interpolation(fpd).unwrap(), expected_pac);
        }
    }

    #[test]
    fn get_pac_from_fpd_interpolation_positive_fpd() {
        assert_true!(matches!(
            super::get_pac_from_fpd_interpolation(0.1),
            Err(Error::PositiveFpdValue(fpd)) if fpd == 0.1
        ));
    }

    /// The methods with curves, under each [`PacToFpdMethod`]
    const CURVE_METHODS: [FpdMethod; 4] = [
        FpdMethod::GoffHartel(PacToFpdMethod::Interpolation),
        FpdMethod::GoffHartel(PacToFpdMethod::Polynomial),
        FpdMethod::SciCream(PacToFpdMethod::Interpolation),
        FpdMethod::SciCream(PacToFpdMethod::Polynomial),
    ];

    /// [`compute_pac_from_fpd_curve_point`] with the default `method`.
    ///
    /// The default method is the same used in [`FPD::compute_from_composition`].
    fn pac_from_curve_point_default(frozen_water: f64, fpd: f64) -> Result<f64> {
        compute_pac_from_fpd_curve_point(frozen_water, fpd, DEFAULT_FPD_METHOD)
    }

    /// The mix's `(total, total - hardness_factor)` PAC per 100 g of water.
    ///
    /// These are the concentrations driving its frozen-water and hardness curves respectively.
    fn pac_per_water(comp: &Composition) -> (f64, f64) {
        let water = comp.get(CompKey::Water);
        let total = comp.get(CompKey::TotalPAC) / water * 100.0;
        (total, total - comp.get(CompKey::HF) / water * 100.0)
    }

    /// A 30% sucrose solution (70 g water) with its sugar PAC overridden so that the composition's
    /// PAC per 100 g of water is exactly `pac_per_water` (no hardness factor, so net = total).
    fn comp_with_sugars_pac(pac_per_water: f64) -> Composition {
        let comp =
            Composition::new()
                .solids(Solids::new().other(
                    SolidsBreakdown::new().carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(30.0))),
                ))
                .pac(PAC::new().sugars(pac_per_water * 70.0 / 100.0));

        assert_eq_flt!(comp.get(CompKey::TotalPAC) / comp.get(CompKey::Water) * 100.0, pac_per_water);
        comp
    }

    #[test]
    fn compute_fpd_curve_point_matches_curves() {
        for method in CURVE_METHODS {
            let curves = compute_fpd_curves(*GOFF_HARTEL_REF_COMP_WITH_HF, method).unwrap();

            for x in [0_usize, 50, 75, 99] {
                let frozen_water = curves.frozen_water[x].x_axis;
                let (fpd_fw, fpd_hardness) =
                    compute_fpd_curve_point(*GOFF_HARTEL_REF_COMP_WITH_HF, frozen_water, method).unwrap();

                assert_eq_flt!(fpd_fw, curves.frozen_water[x].temp);
                assert_eq_flt!(fpd_hardness, curves.hardness[x].temp);
            }
        }
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_inverts_forward_points() {
        for pac_to_fpd in [PacToFpdMethod::Interpolation, PacToFpdMethod::Polynomial] {
            for comp in [
                *GOFF_HARTEL_REF_COMP,
                *GOFF_HARTEL_REF_COMP_WITH_ALCOHOL,
                *GOFF_HARTEL_REF_COMP_WITH_HF,
            ] {
                let (total, net) = pac_per_water(&comp);

                // 100 is excluded: the forward point divides by the unfrozen water, which is 0.
                for frozen_water in [0.0, 25.0, 75.0, 99.0] {
                    let method = FpdMethod::SciCream(pac_to_fpd);
                    let (fpd_fw, fpd_hardness) = compute_fpd_curve_point(comp, frozen_water, method).unwrap();

                    let pac_total = compute_pac_from_fpd_curve_point(frozen_water, fpd_fw, method).unwrap();
                    let pac_net = compute_pac_from_fpd_curve_point(frozen_water, fpd_hardness, method).unwrap();

                    assert_eq_flt!(pac_total, total);
                    assert_eq_8dp!(pac_net, net);
                }
            }
        }
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_inverts_fpd_reading() {
        for comp in [
            *GOFF_HARTEL_REF_COMP,
            *GOFF_HARTEL_REF_COMP_WITH_ALCOHOL,
            *GOFF_HARTEL_REF_COMP_WITH_HF,
        ] {
            let fpd = FPD::compute_from_composition(comp).unwrap().get(FpdKey::FPD);
            assert_eq_flt!(pac_from_curve_point_default(0.0, fpd).unwrap(), pac_per_water(&comp).0);
        }
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_inverts_serving_temp_reading() {
        for comp in [
            *GOFF_HARTEL_REF_COMP,
            *GOFF_HARTEL_REF_COMP_WITH_ALCOHOL,
            *GOFF_HARTEL_REF_COMP_WITH_HF,
        ] {
            let serving_temp = FPD::compute_from_composition(comp).unwrap().get(FpdKey::ServingTemp);
            assert_eq_flt!(
                pac_from_curve_point_default(SERVING_TEMP_X_AXIS, serving_temp).unwrap(),
                pac_per_water(&comp).1
            );
        }
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_inverts_draw_temp_reading() {
        for comp in [
            *GOFF_HARTEL_REF_COMP,
            *GOFF_HARTEL_REF_COMP_WITH_ALCOHOL,
            *GOFF_HARTEL_REF_COMP_WITH_HF,
        ] {
            let draw_temp = FPD::compute_from_composition(comp).unwrap().get(FpdKey::DrawTemp);
            assert_eq_flt!(pac_from_curve_point_default(DRAW_TEMP_X_AXIS, draw_temp).unwrap(), pac_per_water(&comp).1);
        }
    }

    /// Draw temperature targets round-trip: the curve is read at its integer-`x` node, where no
    /// linearization enters
    #[test]
    fn compute_pac_from_fpd_curve_point_draw_temp_round_trip() {
        for draw_temp in (1..=20).map(|halves| -f64::from(halves) / 2.0) {
            let pac = pac_from_curve_point_default(DRAW_TEMP_X_AXIS, draw_temp).unwrap();
            let comp = comp_with_sugars_pac(pac);
            assert_eq_8dp!(FPD::compute_from_composition(comp).unwrap().get(FpdKey::DrawTemp), draw_temp);
        }
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_domain() {
        for frozen_water in [-0.1, 100.1, f64::NAN] {
            assert_true!(matches!(
                pac_from_curve_point_default(frozen_water, -1.0),
                Err(Error::FrozenWaterNotWithin100Percent(value)) if value == frozen_water || value.is_nan()
            ));
        }

        for pac_to_fpd in [PacToFpdMethod::Interpolation, PacToFpdMethod::Polynomial] {
            assert_true!(matches!(
                compute_pac_from_fpd_curve_point(50.0, 0.1, FpdMethod::SciCream(pac_to_fpd)),
                Err(Error::PositiveFpdValue(fpd)) if fpd == 0.1
            ));
        }

        // All water frozen validly degenerates: any FPD is reached with no PAC at all.
        assert_eq!(pac_from_curve_point_default(100.0, -14.0).unwrap(), 0.0);
    }

    #[test]
    fn compute_pac_from_fpd_curve_point_goff_hartel_unsupported() {
        assert_true!(matches!(
            compute_pac_from_fpd_curve_point(0.0, -2.5, FpdMethod::GoffHartel(PacToFpdMethod::Interpolation)),
            Err(Error::UnsupportedFpdMethod(FpdMethod::GoffHartel(PacToFpdMethod::Interpolation)))
        ));
    }

    #[test]
    fn pac_msnf_ws_salts() {
        assert_eq_flt!(
            super::get_pac_from_fpd_polynomial(FPD_CONST_FOR_MSNF_WS_SALTS, None).unwrap(),
            pac::MSNF_WS_SALTS
        );
    }

    /// Ref. composition for [`GOFF_HARTEL_REF_COMP_FREEZING_CURVE`]
    /// (Goff & Hartel, 2025, Table 5.2, p. 160)[^20]
    ///
    /// _10% MSNF, 2% whey solids, 12% sucrose, 4% 42DE CSS, and 60% water (40% total solids)_
    #[doc = include_str!("../docs/references/index/20.md")]
    static GOFF_HARTEL_REF_COMP: LazyLock<Composition> = LazyLock::new(|| {
        let (msnf, ws, sucrose, css_42de, total_solids) = (10.0, 2.0, 12.0, 4.0, 40.0);

        let lactose = (msnf * STD_LACTOSE_IN_MSNF) + (ws * STD_LACTOSE_IN_WS);
        let milk_snfs = msnf + ws - (lactose);
        let milk_fats = total_solids - sucrose - css_42de - lactose - milk_snfs;

        let milk_solids = SolidsBreakdown::new()
            .fats(Fats::new().total(milk_fats))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(lactose)))
            .others(milk_snfs);

        let other_solids = SolidsBreakdown::new()
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(sucrose + css_42de)));

        Composition::new()
            .solids(Solids::new().milk(milk_solids).other(other_solids))
            .pac(
                PAC::new()
                    .sugars(22.18)
                    .msnf_ws_salts((10.0 + 2.0) * pac::MSNF_WS_SALTS / 100.0),
            )
    });

    /// Same as [`GOFF_HARTEL_REF_COMP`], but with 2 g of alcohol at the crate's PAC, which
    /// [`FpdMethod::GoffHartel`] ignores, taking the book's 7.4 per gram
    static GOFF_HARTEL_REF_COMP_WITH_ALCOHOL: LazyLock<Composition> = LazyLock::new(|| {
        let alcohol = 2.0;
        let mut ref_comp = *GOFF_HARTEL_REF_COMP;
        ref_comp.alcohol.by_weight = alcohol;
        ref_comp.pac.alcohol = alcohol * pac::ALCOHOL / 100.0;
        ref_comp
    });

    /// Same as [`GOFF_HARTEL_REF_COMP`], but with a hardness factor of 10, which
    /// [`FpdMethod::GoffHartel`] ignores, as the book has no hardness factors
    static GOFF_HARTEL_REF_COMP_WITH_HF: LazyLock<Composition> = LazyLock::new(|| {
        let mut ref_comp = *GOFF_HARTEL_REF_COMP;
        ref_comp.pac.hardness_factor = 10.0;
        ref_comp
    });

    #[test]
    fn validate_reference_compositions() {
        let comp = *GOFF_HARTEL_REF_COMP;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 24.0),
            (CompKey::MilkFat, 12.0),
            (CompKey::MSNF, 12.0),
            (CompKey::MilkSugars, 6.98),
            (CompKey::MilkSNFS, 5.02),
            (CompKey::TotalSolids, 40.0),
            (CompKey::TotalFats, 12.0),
            (CompKey::TotalSNF, 28.0),
            (CompKey::TotalSNFS, 5.02),
            (CompKey::Water, 60.0),
            (CompKey::TotalCarbohydrates, 22.98),
            (CompKey::TotalSugars, 22.98),
            (CompKey::Sucrose, 16.0),
            (CompKey::Lactose, 6.98),
            (CompKey::TotalSweeteners, 22.98),
            (CompKey::NetPAC, 26.588_849),
            (CompKey::TotalPAC, 26.588_849),
            (CompKey::PACsgr, 22.18),
            (CompKey::PACmlk, 4.408_849),
        ]);

        let comp = *GOFF_HARTEL_REF_COMP_WITH_ALCOHOL;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 24.0),
            (CompKey::MilkFat, 12.0),
            (CompKey::MSNF, 12.0),
            (CompKey::MilkSugars, 6.98),
            (CompKey::MilkSNFS, 5.02),
            (CompKey::TotalSolids, 40.0),
            (CompKey::TotalFats, 12.0),
            (CompKey::TotalSNF, 28.0),
            (CompKey::TotalSNFS, 5.02),
            (CompKey::Water, 58.0),
            (CompKey::TotalCarbohydrates, 22.98),
            (CompKey::TotalSugars, 22.98),
            (CompKey::Sucrose, 16.0),
            (CompKey::Lactose, 6.98),
            (CompKey::TotalSweeteners, 22.98),
            (CompKey::Alcohol, 2.0),
            (CompKey::ABV, 2.519_903),
            (CompKey::NetPAC, 41.448_849),
            (CompKey::TotalPAC, 41.448_849),
            (CompKey::PACsgr, 22.18),
            (CompKey::PACmlk, 4.408_849),
            (CompKey::PACalc, 14.86),
        ]);

        let comp = *GOFF_HARTEL_REF_COMP_WITH_HF;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 24.0),
            (CompKey::MilkFat, 12.0),
            (CompKey::MSNF, 12.0),
            (CompKey::MilkSugars, 6.98),
            (CompKey::MilkSNFS, 5.02),
            (CompKey::TotalSolids, 40.0),
            (CompKey::TotalFats, 12.0),
            (CompKey::TotalSNF, 28.0),
            (CompKey::TotalSNFS, 5.02),
            (CompKey::Water, 60.0),
            (CompKey::TotalCarbohydrates, 22.98),
            (CompKey::TotalSugars, 22.98),
            (CompKey::Sucrose, 16.0),
            (CompKey::Lactose, 6.98),
            (CompKey::TotalSweeteners, 22.98),
            (CompKey::NetPAC, 16.588_849),
            (CompKey::TotalPAC, 26.588_849),
            (CompKey::PACsgr, 22.18),
            (CompKey::PACmlk, 4.408_849),
            (CompKey::HF, 10.0),
        ]);
        assert_eq_6dp!(comp.get(CompKey::TotalPAC) - comp.get(CompKey::HF), 16.588_849);
    }

    /// Reference freezing curve for [`GOFF_HARTEL_REF_COMP`]
    /// (Goff & Hartel, 2025, Table 5.2, p. 160)[^20]
    #[doc = include_str!("../docs/references/index/20.md")]
    static GOFF_HARTEL_REF_COMP_FREEZING_CURVE: LazyLock<Vec<GoffHartelFpdCurveStep>> = LazyLock::new(|| {
        [
            // (fw, w,    se,  fpd_se, fpd_sa, fpd_t)
            (0.0, 60.0, 36.97, -2.27, -0.47, -2.74),
            (10.0, 54.0, 41.07, -2.53, -0.53, -3.06),
            (20.0, 48.0, 46.21, -2.86, -0.59, -3.45),
            (30.0, 42.0, 52.81, -3.33, -0.68, -4.01),
            (40.0, 36.0, 61.61, -3.97, -0.79, -4.76),
            (50.0, 30.0, 73.93, -4.92, -0.95, -5.87),
            (60.0, 24.0, 92.42, -6.45, -1.18, -7.63),
            (70.0, 18.0, 123.22, -9.21, -1.58, -10.79),
            (75.0, 15.0, 147.87, -11.26, -1.90, -13.16),
            (80.0, 12.0, 184.83, -14.27, -2.37, -16.61),
        ]
        .into_iter()
        .map(|(fw, w, se, fpd_se, fpd_sa, fpd_t)| GoffHartelFpdCurveStep {
            frozen_water: fw,
            water: w,
            se,
            fpd_se,
            fpd_sa,
            fpd_total: fpd_t,
        })
        .collect()
    });

    /// [`GOFF_HARTEL_REF_COMP_WITH_ALCOHOL`]'s first steps, computed with the polynomial, its 2 g
    /// of alcohol in SE at the book's 7.4 per gram (Goff & Hartel, 2025, p. 158)[^20]
    #[doc = include_str!("../docs/references/index/20.md")]
    static GOFF_HARTEL_REF_COMP_WITH_ALCOHOL_FREEZING_CURVE: LazyLock<Vec<GoffHartelFpdCurveStep>> =
        LazyLock::new(|| {
            [
                // (fw, w,    se,        fpd_se,     fpd_sa,     fpd_t)
                (0.0, 58.0, 63.758_621, -4.267_892, -0.490_345, -4.758_237),
                (10.0, 52.2, 70.842_912, -4.787_271, -0.544_828, -5.332_098),
            ]
            .into_iter()
            .map(|(fw, w, se, fpd_se, fpd_sa, fpd_t)| GoffHartelFpdCurveStep {
                frozen_water: fw,
                water: w,
                se,
                fpd_se,
                fpd_sa,
                fpd_total: fpd_t,
            })
            .collect()
        });

    #[test]
    fn compute_fpd_curve_goff_hartel_interpolation() {
        for ref_step in GOFF_HARTEL_REF_COMP_FREEZING_CURVE.iter() {
            let step = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP),
                ref_step.frozen_water,
                &get_fpd_from_pac_inter,
            )
            .unwrap();

            // The book's two-decimal rows, up to 0.014 off its own Table 5.1: 3.97 at 40%, where
            // the table interpolates to 3.98. Its 80% row, at 184.83 g, is past the table's 180 g,
            // and its 14.27 follows no rule; extending the table's last segment gives 14.00.
            let epsilon = if ref_step.frozen_water <= 75.0 { 0.015 } else { 0.27 };
            assert_eq_flt!(step, ref_step, epsilon = epsilon);
        }
    }

    #[test]
    fn fpd_draw_temp_goff_hartel_ref_comp() {
        let method = FpdMethod::GoffHartel(PacToFpdMethod::Interpolation);
        let fpd = FPD::compute_with(*GOFF_HARTEL_REF_COMP, method).unwrap();

        // The book's 50% row, inside its -5 to -6°C draw (p. 281), within the bound for its rows
        assert_eq_flt!(fpd.draw_temp, -5.87, epsilon = 0.015);
    }

    #[test]
    fn compute_fpd_curve_goff_hartel_polynomial() {
        for ref_step in GOFF_HARTEL_REF_COMP_FREEZING_CURVE.iter() {
            let step = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            // Up to 0.30 off the book's rows, which interpolate Table 5.1: 9.51 against 9.21 at 70%
            assert_eq_flt!(step, ref_step, epsilon = 0.31);
        }
    }

    #[test]
    fn compute_fpd_curve_goff_hartel_polynomial_with_alcohol() {
        for ref_step in GOFF_HARTEL_REF_COMP_WITH_ALCOHOL_FREEZING_CURVE.iter() {
            let step = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP_WITH_ALCOHOL),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            assert_eq_6dp!(step, ref_step);
        }
    }

    /// SE takes salt and alcohol at the book's factors (Goff & Hartel, 2025, p. 158)[^20], not at
    /// the crate's PACs
    #[doc = include_str!("../docs/references/index/20.md")]
    #[test]
    fn compute_fpd_curve_goff_hartel_se_includes_salt_and_alcohol() {
        let (salt, alcohol) = (0.5, 2.0);
        let mut comp = *GOFF_HARTEL_REF_COMP;
        comp.micro.salt = salt;
        comp.alcohol.by_weight = alcohol;
        comp.pac.salt = salt * pac::SALT / 100.0;
        comp.pac.alcohol = alcohol * pac::ALCOHOL / 100.0;

        // The book's SE for its mix (p. 159), with salt and ethanol at its factors (p. 158)
        let se = 22.18 + 5.9 * salt + 7.4 * alcohol;

        for frozen_water in [0.0, 50.0] {
            let step = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&comp),
                frozen_water,
                &get_fpd_from_pac_inter,
            )
            .unwrap();
            assert_eq_flt!(step.se, se / step.water * 100.0);
            assert_eq_flt!(step.fpd_se, get_fpd_from_pac_inter(step.se).unwrap());
        }
    }

    /// Hardness factors, which the book doesn't have, leave the curves as they are, and the
    /// hardness curve copies the frozen-water curve
    #[test]
    fn compute_fpd_curves_goff_hartel_hardness() {
        for pac_to_fpd in [PacToFpdMethod::Interpolation, PacToFpdMethod::Polynomial] {
            let method = FpdMethod::GoffHartel(pac_to_fpd);
            let curves = compute_fpd_curves(*GOFF_HARTEL_REF_COMP_WITH_HF, method).unwrap();

            assert_eq!(curves, compute_fpd_curves(*GOFF_HARTEL_REF_COMP, method).unwrap());
            assert_eq!(curves.hardness, curves.frozen_water);
        }
    }

    /// [`GOFF_HARTEL_REF_COMP`]'s mix built from the book's dairy ingredients
    /// (Goff & Hartel, 2025, Table 3.2, p. 48)[^20] and the crate's sugars
    #[doc = include_str!("../docs/references/index/20.md")]
    static GOFF_HARTEL_REF_COMP_FROM_INGREDIENTS: LazyLock<Composition> = LazyLock::new(|| {
        Composition::from_combination(&[
            (get_comp_by_name("Goff & Hartel 40% Cream"), 29.85),
            (get_comp_by_name("Goff & Hartel Skim Milk Powder"), 8.73),
            (get_comp_by_name("Goff & Hartel Dry Whey"), 2.06),
            (get_comp_by_name("Sucrose"), 12.0),
            (get_comp_by_name("Glucose Powder 42 DE"), 4.21),
            (get_comp_by_name("Water"), 43.15),
        ])
        .unwrap()
    });

    #[test]
    fn compute_fpd_curve_goff_hartel_from_ingredients() {
        let comp = *GOFF_HARTEL_REF_COMP_FROM_INGREDIENTS;

        // Rounded to 0.01 g, the amounts land within 0.005 of the book's mix, its SE included
        let book_comp = [
            (CompKey::TotalFats, 12.0),
            (CompKey::MSNF, 12.0),
            (CompKey::Water, 60.0),
            (CompKey::PACsgr, 22.18),
        ];
        for (key, book) in book_comp {
            assert_eq_flt!(comp.get(key), book, epsilon = 0.005);
        }

        for ref_step in GOFF_HARTEL_REF_COMP_FREEZING_CURVE.iter() {
            let step = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&comp),
                ref_step.frozen_water,
                &get_fpd_from_pac_inter,
            )
            .unwrap();

            // The bounds for the book's own composition, in the interpolation test above
            let epsilon = if ref_step.frozen_water <= 75.0 { 0.015 } else { 0.27 };
            assert_eq_flt!(step.fpd_se, ref_step.fpd_se, epsilon = epsilon);
            assert_eq_flt!(step.fpd_sa, ref_step.fpd_sa, epsilon = epsilon);
            assert_eq_flt!(step.fpd_total, ref_step.fpd_total, epsilon = epsilon);
        }
    }

    static PAC_SALT_LOOKUP: LazyLock<Vec<(f64, f64)>> = LazyLock::new(|| {
        vec![
            // pac.salt == 4.4088
            // (water, pac_slt)
            (60.0, 7.348),
            (54.0, 8.164),
            (48.0, 9.185),
            (42.0, 10.497),
            (36.0, 12.247),
            (30.0, 14.696),
            (24.0, 18.37),
            (18.0, 24.493),
            (15.0, 29.392),
            (12.0, 36.74),
        ]
    });

    fn map_goff_hartel_to_sci_cream(step: &GoffHartelFpdCurveStep) -> (SciCreamFpdCurveStep, f64) {
        let pac_slt = PAC_SALT_LOOKUP
            .iter()
            .find(|(water, _)| *water == step.water)
            .unwrap()
            .1;

        (
            SciCreamFpdCurveStep {
                frozen_water: step.frozen_water,
                water: step.water,
                pac_exc_hf: step.se + pac_slt,
                hf: 0.0,
                fpd_exc_hf: step.fpd_total,
                fpd_inc_hf: step.fpd_total,
            },
            pac_slt,
        )
    }

    /// The same as [`GOFF_HARTEL_REF_COMP_FREEZING_CURVE`], but with a `pac_slt` component added
    static GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM: LazyLock<Vec<(SciCreamFpdCurveStep, f64)>> =
        LazyLock::new(|| {
            GOFF_HARTEL_REF_COMP_FREEZING_CURVE
                .iter()
                .map(map_goff_hartel_to_sci_cream)
                .collect()
        });

    /// [`GOFF_HARTEL_REF_COMP_WITH_ALCOHOL`]'s first steps, each FPD the sum of the polynomial's
    /// separate readings of its sugars' and alcohol's PAC, and the linear term for its milk salts
    static GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM_WITH_ALCOHOL: LazyLock<Vec<SciCreamFpdCurveStep>> =
        LazyLock::new(|| {
            [
                // (fw, w, pac_exc_hf, fpd)
                (0.0, 58.0, 71.464, -4.59),
                (10.0, 52.2, 79.404, -5.12),
            ]
            .into_iter()
            .map(|(fw, w, pac_exc_hf, fpd)| SciCreamFpdCurveStep {
                frozen_water: fw,
                water: w,
                pac_exc_hf,
                hf: 0.0,
                fpd_exc_hf: fpd,
                fpd_inc_hf: fpd,
            })
            .collect()
        });

    #[test]
    fn get_fpd_from_pac_sci_cream_polynomial() {
        for (ref_step, (_, pac_slt)) in GOFF_HARTEL_REF_COMP_FREEZING_CURVE
            .iter()
            .zip(GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM.iter())
        {
            assert_eq_flt!(get_fpd_from_pac_poly(*pac_slt).unwrap(), ref_step.fpd_sa, epsilon = 0.05);
        }
    }

    #[test]
    fn compute_fpd_curve_sci_cream_polynomial() {
        for (ref_step, _) in GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM.iter() {
            let step = compute_fpd_curve_step_sci_cream(
                SciCreamFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            // This divergence at higher PAC values is expected due to the different way of summing
            // PAC before calculating FPD, as explained in the docs [`get_fpd_from_pac_polynomial`]
            let epsilon = if ref_step.pac_exc_hf <= 177.0 { 0.31 } else { 1.4 };

            assert_eq_flt!(&step, ref_step, epsilon = epsilon);
        }
    }

    #[test]
    fn compute_fpd_curve_sci_cream_polynomial_with_alcohol() {
        for ref_step in GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM_WITH_ALCOHOL.iter() {
            let step = compute_fpd_curve_step_sci_cream(
                SciCreamFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP_WITH_ALCOHOL),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            // One reading of the summed PAC, against the sum of separate readings: 0.307 at 10%
            assert_eq_flt!(&step, ref_step, epsilon = 0.31);
        }
    }

    #[test]
    fn compute_fpd_curve_sci_cream_polynomial_with_hf() {
        let comp_pac_less_hf = {
            let mut comp = *GOFF_HARTEL_REF_COMP;
            comp.pac.sugars -= 10.0;
            comp
        };

        for (ref_step, _) in GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM.iter() {
            let step_with_hf = compute_fpd_curve_step_sci_cream(
                SciCreamFpdCurveInputs::from(&*GOFF_HARTEL_REF_COMP_WITH_HF),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            let step_pac_less_hf = compute_fpd_curve_step_sci_cream(
                SciCreamFpdCurveInputs::from(&comp_pac_less_hf),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            assert_eq_flt!(step_with_hf.hf, (10.0 / ref_step.water) * 100.0);
            assert_eq_flt!(step_with_hf.pac_exc_hf, ref_step.pac_exc_hf, epsilon = 0.01);
            assert_eq_flt!(step_with_hf.fpd_inc_hf, step_pac_less_hf.fpd_exc_hf);
        }
    }

    #[test]
    fn compute_fpd_curve_sci_cream_polynomial_with_neg_pac_due_to_hf() {
        let mut comp = *GOFF_HARTEL_REF_COMP;
        assert_eq!(comp.get(CompKey::PACsgr), 22.18);
        assert_eq!(comp.get(CompKey::HF), 0.0);
        assert_eq_6dp!(comp.get(CompKey::TotalPAC) - comp.get(CompKey::HF), 26.588_849);

        comp.pac.hardness_factor = 30.0;
        assert_eq!(comp.get(CompKey::PACsgr), 22.18);
        assert_eq!(comp.get(CompKey::HF), 30.0);
        assert_eq_6dp!(comp.get(CompKey::TotalPAC) - comp.get(CompKey::HF), -3.411_151);

        for (ref_step, _) in GOFF_HARTEL_REF_COMP_FREEZING_CURVE_SCI_CREAM.iter() {
            let step_with_hf = compute_fpd_curve_step_sci_cream(
                SciCreamFpdCurveInputs::from(&comp),
                ref_step.frozen_water,
                &get_fpd_from_pac_poly,
            )
            .unwrap();

            assert_eq_flt!(step_with_hf.hf, (30.0 / ref_step.water) * 100.0);
            assert_eq_flt!(step_with_hf.pac_exc_hf, ref_step.pac_exc_hf, epsilon = 0.01);
            assert_true!(step_with_hf.fpd_inc_hf.is_nan());
        }
    }

    /// Reference composition for Corvitto FPD tests (Corvitto, 2005, p. 150)[^3]
    /// _Fat 8%, POD 18, MSNF 10%, Total Solids 36.1%, PAC 26.7, Serving Temperature -11°C_
    #[doc = include_str!("../docs/references/index/3.md")]
    static CORVITTO_REF_COMP_11ST: LazyLock<Composition> = LazyLock::new(|| {
        let milk_solids = SolidsBreakdown::new()
            .fats(Fats::new().total(8.0))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(5.45)))
            .others_from_total(18.0)
            .unwrap();

        let other_solids =
            SolidsBreakdown::new().carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(18.1)));

        Composition::new()
            .solids(Solids::new().milk(milk_solids).other(other_solids))
            .pod(18.0)
            .pac(PAC::new().sugars(26.7))
    });

    /// Reference composition for Corvitto FPD tests (Corvitto, 2005, p. 151)[^3]
    /// _Fat 8%, POD 18, MSNF 10%, Total Solids 39.3%, PAC 40.9, Serving Temperature -18°C_
    #[doc = include_str!("../docs/references/index/3.md")]
    static CORVITTO_REF_COMP_18ST: LazyLock<Composition> = LazyLock::new(|| {
        let milk_solids = SolidsBreakdown::new()
            .fats(Fats::new().total(8.0))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(5.45)))
            .others_from_total(18.0)
            .unwrap();

        let other_solids =
            SolidsBreakdown::new().carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(21.3)));

        Composition::new()
            .solids(Solids::new().milk(milk_solids).other(other_solids))
            .pod(18.0)
            .pac(PAC::new().sugars(40.9))
    });

    /// Reference composition for Corvitto FPD with HF tests (Corvitto, 2005, p. 251)[^3]
    /// _Fat 8%, POD 24.9, MSNF 8%, Cocoa SNF: 4.7%, Total Solids 38.2%, PAC 37.3,
    /// Hardness Factor: 9.7, Serving Temperature -11°C_
    #[doc = include_str!("../docs/references/index/3.md")]
    static CORVITTO_REF_COMP_WITH_HF_11ST: LazyLock<Composition> = LazyLock::new(|| {
        let milk_solids = SolidsBreakdown::new()
            .fats(Fats::new().total(6.1))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(4.36)))
            .others_from_total(14.1)
            .unwrap();

        let egg_solids = EggSolids::new().yolk(SolidsBreakdown::new().fats(Fats::new().total(0.6)).others(0.5));

        let cocoa_solids = SolidsBreakdown::new().fats(Fats::new().total(1.3)).others(4.7);

        let other_solids =
            SolidsBreakdown::new().carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(17.0)));

        Composition::new()
            .solids(
                Solids::new()
                    .milk(milk_solids)
                    .egg(egg_solids)
                    .cocoa(cocoa_solids)
                    .other(other_solids),
            )
            .pod(24.9)
            .pac(PAC::new().sugars(37.3).hardness_factor(9.7))
    });

    /// Reference composition for Corvitto FPD with HF tests (Corvitto, 2005, p. 252)[^3]
    /// _Fat 8%, POD 33.6, MSNF 8%, Cocoa SNF: 4.7%, Total Solids 43.2%, PAC 50.9,
    /// Hardness Factor: 9.7, Serving Temperature -18°C_
    #[doc = include_str!("../docs/references/index/3.md")]
    static CORVITTO_REF_COMP_WITH_HF_18ST: LazyLock<Composition> = LazyLock::new(|| {
        let milk_solids = SolidsBreakdown::new()
            .fats(Fats::new().total(6.1))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(4.36)))
            .others_from_total(14.1)
            .unwrap();

        let egg_solids = EggSolids::new().yolk(SolidsBreakdown::new().fats(Fats::new().total(0.6)).others(0.5));

        let cocoa_solids = SolidsBreakdown::new().fats(Fats::new().total(1.3)).others(4.7);

        let other_solids =
            SolidsBreakdown::new().carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(22.0)));

        Composition::new()
            .solids(
                Solids::new()
                    .milk(milk_solids)
                    .egg(egg_solids)
                    .cocoa(cocoa_solids)
                    .other(other_solids),
            )
            .pod(33.6)
            .pac(PAC::new().sugars(50.9).hardness_factor(9.7))
    });

    #[allow(clippy::too_many_lines)] // A full key table for each of the four fixtures
    #[test]
    fn validate_corvitto_reference_compositions() {
        // Fat 8%, POD 18, MSNF 10%, Total Solids 36.1%, PAC 26.7
        let comp = *CORVITTO_REF_COMP_11ST;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 18.0),
            (CompKey::MilkFat, 8.0),
            (CompKey::MSNF, 10.0),
            (CompKey::MilkSugars, 5.45),
            (CompKey::MilkSNFS, 4.55),
            (CompKey::TotalSolids, 36.1),
            (CompKey::TotalFats, 8.0),
            (CompKey::TotalSNF, 28.1),
            (CompKey::TotalSNFS, 4.55),
            (CompKey::Water, 63.9),
            (CompKey::TotalCarbohydrates, 23.55),
            (CompKey::TotalSugars, 23.55),
            (CompKey::Sucrose, 18.1),
            (CompKey::Lactose, 5.45),
            (CompKey::TotalSweeteners, 23.55),
            (CompKey::POD, 18.0),
            (CompKey::NetPAC, 26.7),
            (CompKey::TotalPAC, 26.7),
            (CompKey::PACsgr, 26.7),
        ]);
        assert_eq_flt!(
            super::get_serving_temp_from_afp_corvitto(comp.get(CompKey::TotalPAC) * 10.0).unwrap(),
            -11.0,
            epsilon = 0.25
        );

        // Fat 8%, POD 18, MSNF 10%, Total Solids 39.3%, PAC 40.9
        let comp = *CORVITTO_REF_COMP_18ST;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 18.0),
            (CompKey::MilkFat, 8.0),
            (CompKey::MSNF, 10.0),
            (CompKey::MilkSugars, 5.45),
            (CompKey::MilkSNFS, 4.55),
            (CompKey::TotalSolids, 39.3),
            (CompKey::TotalFats, 8.0),
            (CompKey::TotalSNF, 31.3),
            (CompKey::TotalSNFS, 4.55),
            (CompKey::Water, 60.7),
            (CompKey::TotalCarbohydrates, 26.75),
            (CompKey::TotalSugars, 26.75),
            (CompKey::Sucrose, 21.3),
            (CompKey::Lactose, 5.45),
            (CompKey::TotalSweeteners, 26.75),
            (CompKey::POD, 18.0),
            (CompKey::NetPAC, 40.9),
            (CompKey::TotalPAC, 40.9),
            (CompKey::PACsgr, 40.9),
        ]);
        assert_eq_flt!(
            super::get_serving_temp_from_afp_corvitto(comp.get(CompKey::TotalPAC) * 10.0).unwrap(),
            -18.0,
            epsilon = 0.25
        );

        // Fat 8%, POD 24.9, MSNF 8%, Cocoa SNF 4.7%, Total Solids 38.2%, PAC 37.3, HF 9.7
        let comp = *CORVITTO_REF_COMP_WITH_HF_11ST;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 14.1),
            (CompKey::MilkFat, 6.1),
            (CompKey::MSNF, 8.0),
            (CompKey::MilkSugars, 4.36),
            (CompKey::MilkSNFS, 3.64),
            (CompKey::CocoaSolids, 6.0),
            (CompKey::CocoaButter, 1.3),
            (CompKey::CocoaSNF, 4.7),
            (CompKey::EggSolids, 1.1),
            (CompKey::EggFat, 0.6),
            (CompKey::EggSNF, 0.5),
            (CompKey::YolkSolids, 1.1),
            (CompKey::TotalSolids, 38.2),
            (CompKey::TotalFats, 8.0),
            (CompKey::TotalSNF, 30.2),
            (CompKey::TotalSNFS, 8.84),
            (CompKey::Water, 61.8),
            (CompKey::TotalCarbohydrates, 21.36),
            (CompKey::TotalSugars, 21.36),
            (CompKey::Sucrose, 17.0),
            (CompKey::Lactose, 4.36),
            (CompKey::TotalSweeteners, 4.36 + 17.0),
            (CompKey::POD, 24.9),
            (CompKey::NetPAC, 27.6),
            (CompKey::TotalPAC, 37.3),
            (CompKey::PACsgr, 37.3),
            (CompKey::HF, 9.7),
        ]);
        assert_eq_flt!(
            super::get_serving_temp_from_afp_corvitto((comp.get(CompKey::TotalPAC) - comp.get(CompKey::HF)) * 10.0)
                .unwrap(),
            -11.0,
            epsilon = 0.3
        );

        // Fat 8%, POD 33.6, MSNF 8%, Cocoa SNF 4.7%, Total Solids 43.2%, PAC 50.9, HF 9.7
        let comp = *CORVITTO_REF_COMP_WITH_HF_18ST;
        comp.assert_all_keys(&[
            (CompKey::MilkSolids, 14.1),
            (CompKey::MilkFat, 6.1),
            (CompKey::MSNF, 8.0),
            (CompKey::MilkSugars, 4.36),
            (CompKey::MilkSNFS, 3.64),
            (CompKey::CocoaSolids, 6.0),
            (CompKey::CocoaButter, 1.3),
            (CompKey::CocoaSNF, 4.7),
            (CompKey::EggSolids, 1.1),
            (CompKey::EggFat, 0.6),
            (CompKey::EggSNF, 0.5),
            (CompKey::YolkSolids, 1.1),
            (CompKey::TotalSolids, 43.2),
            (CompKey::TotalFats, 8.0),
            (CompKey::TotalSNF, 35.2),
            (CompKey::TotalSNFS, 8.84),
            (CompKey::Water, 56.8),
            (CompKey::TotalCarbohydrates, 26.36),
            (CompKey::TotalSugars, 26.36),
            (CompKey::Sucrose, 22.0),
            (CompKey::Lactose, 4.36),
            (CompKey::TotalSweeteners, 4.36 + 22.0),
            (CompKey::POD, 33.6),
            (CompKey::NetPAC, 41.2),
            (CompKey::TotalPAC, 50.9),
            (CompKey::PACsgr, 50.9),
            (CompKey::HF, 9.7),
        ]);
        assert_eq_flt!(
            super::get_serving_temp_from_afp_corvitto((comp.get(CompKey::TotalPAC) - comp.get(CompKey::HF)) * 10.0)
                .unwrap(),
            -18.0,
            epsilon = 0.3
        );
    }

    #[test]
    fn get_serving_temp_from_afp_corvitto() {
        for table in [
            &CORVITTO_AFP_TO_SERVING_TEMP_TABLE[..],
            &[(230.0, -8.975), (240.0, -9.475), (420.0, -18.475), (430.0, -18.975)],
        ] {
            for (afp, serving_temp) in table {
                let computed_serving_temp = super::get_serving_temp_from_afp_corvitto(*afp).unwrap();
                assert_eq_flt!(computed_serving_temp, *serving_temp);
            }
        }

        let afp = CORVITTO_REF_COMP_11ST.pac.sugars * 10.0;
        let computed_serving_temp = super::get_serving_temp_from_afp_corvitto(afp).unwrap();
        assert_eq_flt!(computed_serving_temp, -11.0, epsilon = 0.2);

        let afp = CORVITTO_REF_COMP_18ST.pac.sugars * 10.0;
        let computed_serving_temp = super::get_serving_temp_from_afp_corvitto(afp).unwrap();
        assert_eq_flt!(computed_serving_temp, -18.0, epsilon = 0.2);
    }

    /// Rounded, the serving temperature of every whole total in the book's 20-point ranges, from
    /// 241–260 points at -10°C to 401–420 at -18°C (Corvitto, 2005, p. 78)[^3]
    #[doc = include_str!("../docs/references/index/3.md")]
    #[test]
    fn get_serving_temp_from_afp_corvitto_ranges() {
        for afp in 241..=420 {
            let serving_temp = super::get_serving_temp_from_afp_corvitto(f64::from(afp)).unwrap();
            assert_eq!(serving_temp.round(), f64::from(-10 - (afp - 241) / 20), "{afp} points");
        }
    }

    /// Corvitto's hardening in points per kg of mix, from grams per kg of pure cocoa, cocoa butter,
    /// and nut fat (Corvitto, 2005, pp. 243, 274)[^3]
    #[doc = include_str!("../docs/references/index/3.md")]
    const fn corvitto_hardening(cocoa_snf: f64, cocoa_butter: f64, nut_fat: f64) -> f64 {
        cocoa_snf * hf::COCOA_SNF + cocoa_butter * hf::COCOA_BUTTER + nut_fat * hf::NUT_FAT
    }

    /// One of Corvitto's recipe tables, per kg of mix (Corvitto, 2005)[^3]
    #[doc = include_str!("../docs/references/index/3.md")]
    struct CorvittoRecipe {
        /// The table's page
        page: u16,
        /// The recipe's name, as the book gives it in English
        name: &'static str,
        /// The sugars' AFP, lactose included
        sugars: f64,
        /// Grams of salt
        salt: f64,
        /// Grams of alcohol
        alcohol: f64,
        /// The hardening, in points
        hardening: f64,
        /// The book's total AFP
        total: f64,
        /// The book's serving temperature, °C
        serving_temp: f64,
        /// The book's total less the rules', where it departs from them beyond rounding
        departure: f64,
    }

    impl CorvittoRecipe {
        /// Zero in every field, for the ones a recipe leaves out
        const ZERO: Self = Self {
            page: 0,
            name: "",
            sugars: 0.0,
            salt: 0.0,
            alcohol: 0.0,
            hardening: 0.0,
            total: 0.0,
            serving_temp: 0.0,
            departure: 0.0,
        };

        /// The recipe's AFP, from a composition of its sugars, salt, alcohol, and hardening
        fn afp(&self) -> CorvittoAfp {
            let mut comp = Composition::new();
            comp.pac.sugars = self.sugars / 10.0;
            comp.micro.salt = self.salt / 10.0;
            comp.alcohol.by_weight = self.alcohol / 10.0;
            comp.pac.hardness_factor = self.hardening / 10.0;

            compute_afp_corvitto(comp).unwrap()
        }
    }

    /// Recipes in which the book follows Corvitto's rules, but for its rounding
    const CORVITTO_BOOK_RECIPES: [CorvittoRecipe; 19] = [
        CorvittoRecipe {
            page: 150,
            name: "White cream",
            sugars: 267.0,
            total: 267.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 151,
            name: "White cream",
            sugars: 409.0,
            total: 409.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // The book's own basis: 0.9 for each of the coating's 74 g of fat, dairy fat included
        CorvittoRecipe {
            page: 260,
            name: "Chocolate cream with milk coating",
            sugars: 340.0,
            hardening: corvitto_hardening(0.0, 74.0, 0.0),
            total: 273.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 261,
            name: "Chocolate cream with milk coating",
            sugars: 478.0,
            hardening: corvitto_hardening(0.0, 74.0, 0.0),
            total: 411.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // 200 g of white chocolate at 30% cocoa butter (p. 264)
        CorvittoRecipe {
            page: 266,
            name: "White chocolate cream",
            sugars: 323.0,
            hardening: corvitto_hardening(0.0, 60.0, 0.0),
            total: 269.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 267,
            name: "White chocolate cream",
            sugars: 461.0,
            hardening: corvitto_hardening(0.0, 60.0, 0.0),
            total: 407.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // 100 g of hazelnut paste with 65 g of fat
        CorvittoRecipe {
            page: 278,
            name: "Hazelnut cream",
            sugars: 368.0,
            hardening: corvitto_hardening(0.0, 0.0, 65.0),
            total: 277.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 279,
            name: "Hazelnut cream",
            sugars: 502.0,
            hardening: corvitto_hardening(0.0, 0.0, 65.0),
            total: 411.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // The Roquefort's 9 points among the sugars'
        CorvittoRecipe {
            page: 333,
            name: "Roquefort cheese cream",
            sugars: 406.0,
            salt: 4.0,
            total: 410.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // In place of p. 334's foie gras, whose 6 g of salt the book gives 8 points
        CorvittoRecipe {
            page: 336,
            name: "Prawn cream",
            sugars: 265.0,
            salt: 6.0,
            total: 271.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        // 27 g of 40% whisky, 40 g of alcohol per 100 g (p. 358)
        CorvittoRecipe {
            page: 370,
            name: "White whisky cream",
            sugars: 181.0,
            alcohol: 27.0 * 0.4,
            total: 278.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        // 27 g and 66 g of 40% armagnac, on one page
        CorvittoRecipe {
            page: 373,
            name: "Yolk cream with armagnac and macerated prunes",
            sugars: 181.0,
            alcohol: 27.0 * 0.4,
            total: 278.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 373,
            name: "Yolk cream with armagnac and macerated prunes",
            sugars: 181.0,
            alcohol: 66.0 * 0.4,
            total: 419.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // 65 g and 155 g of 16% wine with 20% sugar. P. 375's sweetness column gives the wine 17 g
        // of sugar, but its AFP counts 31
        CorvittoRecipe {
            page: 374,
            name: "Sweet wine with mixed cream",
            sugars: 168.0 + 65.0 * 0.2,
            alcohol: 65.0 * 0.16,
            total: 275.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 375,
            name: "Sweet wine with mixed cream",
            sugars: 164.0 + 155.0 * 0.2,
            alcohol: 155.0 * 0.16,
            total: 418.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // 125 g and 250 g of 12% ice wine, whose sugar the book leaves out
        CorvittoRecipe {
            page: 380,
            name: "Ice wine sherbet",
            sugars: 140.0,
            alcohol: 125.0 * 0.12,
            total: 275.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 381,
            name: "Ice wine sherbet",
            sugars: 140.0,
            alcohol: 250.0 * 0.12,
            total: 410.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
        // 60 g and 120 g of 25% liquor with 30% sugar
        CorvittoRecipe {
            page: 382,
            name: "Fruit sherbet with liquor",
            sugars: 122.0 + 60.0 * 0.3,
            alcohol: 60.0 * 0.25,
            total: 275.0,
            serving_temp: -11.0,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 383,
            name: "Fruit sherbet with liquor",
            sugars: 104.0 + 120.0 * 0.3,
            alcohol: 120.0 * 0.25,
            total: 410.0,
            serving_temp: -18.0,
            ..CorvittoRecipe::ZERO
        },
    ];

    /// Recipes in which the book departs from Corvitto's rules beyond its rounding
    const CORVITTO_BOOK_RECIPE_EXCEPTIONS: [CorvittoRecipe; 7] = [
        // 47 g of pure cocoa and 13 g of fat, the hardening of 96.3 rounded up to 97
        CorvittoRecipe {
            page: 251,
            name: "Chocolate cream with dry cocoa powder",
            sugars: 373.0,
            hardening: corvitto_hardening(47.0, 13.0, 0.0),
            total: 276.0,
            serving_temp: -11.0,
            departure: -0.7,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 252,
            name: "Chocolate cream with dry cocoa powder",
            sugars: 509.0,
            hardening: corvitto_hardening(47.0, 13.0, 0.0),
            total: 412.0,
            serving_temp: -18.0,
            departure: -0.7,
            ..CorvittoRecipe::ZERO
        },
        // 47 g of pure cocoa and 72 g of fat, the hardening of 149.4 rounded up to 150
        CorvittoRecipe {
            page: 256,
            name: "Chocolate cream with 70% dark chocolate coating",
            sugars: 421.0,
            hardening: corvitto_hardening(47.0, 72.0, 0.0),
            total: 271.0,
            serving_temp: -11.0,
            departure: -0.6,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 257,
            name: "Chocolate cream with 70% dark chocolate coating",
            sugars: 565.0,
            hardening: corvitto_hardening(47.0, 72.0, 0.0),
            total: 415.0,
            serving_temp: -18.0,
            departure: -0.6,
            ..CorvittoRecipe::ZERO
        },
        // 65 g of 40% whisky, its 26 g of alcohol given 235 points, not 234
        CorvittoRecipe {
            page: 371,
            name: "White whisky cream",
            sugars: 181.0,
            alcohol: 65.0 * 0.4,
            total: 416.0,
            serving_temp: -18.0,
            departure: 1.0,
            ..CorvittoRecipe::ZERO
        },
        // 120 g of nougat paste, left out: its 40% sugar taken to offset its fat's hardening
        // (p. 274), 48 points against 50.4 for its 36 g
        CorvittoRecipe {
            page: 280,
            name: "Nougat cream",
            sugars: 276.0 + 120.0 * 0.4,
            hardening: corvitto_hardening(0.0, 0.0, 36.0),
            total: 276.0,
            serving_temp: -11.0,
            departure: 2.4,
            ..CorvittoRecipe::ZERO
        },
        CorvittoRecipe {
            page: 281,
            name: "Nougat cream",
            sugars: 411.0 + 120.0 * 0.4,
            hardening: corvitto_hardening(0.0, 0.0, 36.0),
            total: 411.0,
            serving_temp: -18.0,
            departure: 2.4,
            ..CorvittoRecipe::ZERO
        },
    ];

    #[test]
    fn compute_afp_corvitto_book_recipes() {
        for recipe in &CORVITTO_BOOK_RECIPES {
            let afp = recipe.afp();

            // The book gives each ingredient whole points, and these have one inexact term at most
            assert_eq_flt!(afp.total, recipe.total, epsilon = 0.5);
            assert_eq!(afp.serving_temp.round(), recipe.serving_temp, "p. {}, {}", recipe.page, recipe.name);
        }
    }

    #[test]
    fn compute_afp_corvitto_book_recipe_exceptions() {
        for recipe in &CORVITTO_BOOK_RECIPE_EXCEPTIONS {
            let afp = recipe.afp();

            assert_eq_6dp!(recipe.total - afp.total, recipe.departure);
            assert_eq!(afp.serving_temp.round(), recipe.serving_temp, "p. {}, {}", recipe.page, recipe.name);
        }
    }

    /// AFP per kg of mix is 10 times the crate's PAC per 100 g, with salt and alcohol at the book's
    /// values rather than the crate's PACs, and milk salts left out
    #[test]
    fn compute_afp_corvitto_from_composition() {
        let (salt, alcohol) = (0.5, 2.0);
        let mut comp = *GOFF_HARTEL_REF_COMP_WITH_HF;
        comp.micro.salt = salt;
        comp.alcohol.by_weight = alcohol;
        comp.pac.salt = salt * pac::SALT / 100.0;
        comp.pac.alcohol = alcohol * pac::ALCOHOL / 100.0;
        assert_eq_6dp!(comp.get(CompKey::PACmlk), 4.408_849);

        let afp = compute_afp_corvitto(comp).unwrap();
        assert_eq_flt!(afp.sugars, 221.8);
        assert_eq_flt!(afp.alcohol, 180.0);
        assert_eq_flt!(afp.salt, 5.0);
        assert_eq_flt!(afp.hardening, -100.0);
        assert_eq_flt!(afp.total, 306.8);
        assert_eq_flt!(afp.serving_temp, -12.815);
    }

    #[test]
    fn compute_afp_corvitto_negative_total() {
        let mut comp = *GOFF_HARTEL_REF_COMP;
        comp.pac.hardness_factor = 30.0;
        assert_true!(matches!(compute_afp_corvitto(comp), Err(Error::NegativePacValue(afp)) if afp < 0.0));
    }

    /// Corvitto's method gives only a serving temperature; the rest is NaN
    #[test]
    fn fpd_compute_with_corvitto() {
        let comp = *CORVITTO_REF_COMP_WITH_HF_11ST;

        let fpd = FPD::compute_with(comp, FpdMethod::Corvitto).unwrap();

        assert_eq!(fpd.serving_temp, compute_afp_corvitto(comp).unwrap().serving_temp);
        assert_true!(fpd.fpd.is_nan());
        assert_true!(fpd.draw_temp.is_nan());

        for key in CurveKey::iter() {
            let x_axes: Vec<f64> = fpd.curves.get(key).iter().map(|point| point.x_axis).collect();
            assert_eq!(x_axes, (0..100).map(f64::from).collect::<Vec<_>>(), "{key:?}");
            assert_true!(fpd.curves.get(key).iter().all(|point| point.temp.is_nan()));
        }
    }

    #[test]
    fn compute_fpd_curves_corvitto_unsupported() {
        let comp = *CORVITTO_REF_COMP_11ST;

        assert_true!(matches!(
            compute_fpd_curves(comp, FpdMethod::Corvitto),
            Err(Error::UnsupportedFpdMethod(FpdMethod::Corvitto))
        ));
        assert_true!(matches!(
            compute_fpd_curve_point(comp, 50.0, FpdMethod::Corvitto),
            Err(Error::UnsupportedFpdMethod(FpdMethod::Corvitto))
        ));
        assert_true!(matches!(
            compute_pac_from_fpd_curve_point(50.0, -10.0, FpdMethod::Corvitto),
            Err(Error::UnsupportedFpdMethod(FpdMethod::Corvitto))
        ));
    }

    #[test]
    fn corvitto_afp_to_serving_temp_vs_goff_hartel_fpd_at_70_frozen_water() {
        for (afp, expected_serving_temp) in CORVITTO_AFP_TO_SERVING_TEMP_TABLE {
            let mut comp =
                Composition::from_combination(&[(*CORVITTO_REF_COMP_11ST, 50.0), (*CORVITTO_REF_COMP_18ST, 50.0)])
                    .unwrap();
            comp.pac.sugars = afp / 10.0;

            let fpd_curve_step_at_xx_fw = compute_fpd_curve_step_goff_hartel(
                GoffHartelFpdCurveInputs::from(&comp),
                68.25,
                &get_fpd_from_pac_poly,
            )
            .unwrap();
            assert_eq_flt!(fpd_curve_step_at_xx_fw.fpd_total, expected_serving_temp, epsilon = 0.4);
        }
    }

    #[test]
    fn corvitto_afp_to_serving_temp_vs_sci_cream_fpd_at_70_frozen_water() {
        for (afp, expected_serving_temp) in CORVITTO_AFP_TO_SERVING_TEMP_TABLE {
            let mut comp =
                Composition::from_combination(&[(*CORVITTO_REF_COMP_11ST, 50.0), (*CORVITTO_REF_COMP_18ST, 50.0)])
                    .unwrap();
            comp.pac.sugars = afp / 10.0;

            let fpd_curve_step_at_xx_fw =
                compute_fpd_curve_step_sci_cream(SciCreamFpdCurveInputs::from(&comp), 70.0, &get_fpd_from_pac_poly)
                    .unwrap();
            assert_eq_flt!(fpd_curve_step_at_xx_fw.fpd_exc_hf, expected_serving_temp, epsilon = 0.4);
        }
    }

    #[test]
    fn compute_fpd_curve_sci_cream_polynomial_corvitto_ref() {
        for ref_comp in &[
            *CORVITTO_REF_COMP_11ST,
            *CORVITTO_REF_COMP_18ST,
            *CORVITTO_REF_COMP_WITH_HF_11ST,
            *CORVITTO_REF_COMP_WITH_HF_18ST,
        ] {
            let expected_serving_temp = super::get_serving_temp_from_afp_corvitto(
                (ref_comp.get(CompKey::TotalPAC) - ref_comp.get(CompKey::HF)) * 10.0,
            )
            .unwrap();
            let fpd_curve_step_at_xx_fw =
                compute_fpd_curve_step_sci_cream(SciCreamFpdCurveInputs::from(ref_comp), 70.0, &get_fpd_from_pac_poly)
                    .unwrap();

            // @todo The composition with HF and -18C expected serving temp shows a large deviation.
            let is_hf_18st = ref_comp.get(CompKey::HF) > 0.0 && expected_serving_temp < -12.0;
            let epsilon = if is_hf_18st { 2.0 } else { 0.6 };

            assert_eq_flt!(fpd_curve_step_at_xx_fw.fpd_inc_hf, expected_serving_temp, epsilon = epsilon);
        }
    }

    /// [`GOFF_HARTEL_REF_COMP_FREEZING_CURVE`] as both curves
    static GOFF_HARTEL_REF_COMP_CURVES: LazyLock<Curves> = LazyLock::new(|| {
        let curve: Vec<CurvePoint> = GOFF_HARTEL_REF_COMP_FREEZING_CURVE
            .iter()
            .map(|step| CurvePoint::new(step.frozen_water, step.fpd_total))
            .collect();

        Curves {
            frozen_water: curve.clone(),
            hardness: curve,
        }
    });

    /// `(x_axis, temp)` between the points of [`GOFF_HARTEL_REF_COMP_CURVES`]
    const GOFF_HARTEL_REF_COMP_CURVES_BETWEEN_POINTS: [(f64, f64); 3] = [(5.0, -2.9), (7.5, -2.98), (77.5, -14.885)];

    #[test]
    fn curves_get() {
        let curves = FPD::compute_from_composition(*GOFF_HARTEL_REF_COMP_WITH_HF)
            .unwrap()
            .curves;
        assert_true!(curves.frozen_water != curves.hardness);

        assert_eq!(curves.get(CurveKey::FrozenWater), curves.frozen_water.as_slice());
        assert_eq!(curves.get(CurveKey::Hardness), curves.hardness.as_slice());
    }

    #[test]
    fn computed_curves_points_sit_at_the_x_value_of_their_index() {
        for method in CURVE_METHODS {
            let curves = compute_fpd_curves(*GOFF_HARTEL_REF_COMP_WITH_HF, method).unwrap();
            for key in CurveKey::iter() {
                let x_axes: Vec<f64> = curves.get(key).iter().map(|point| point.x_axis).collect();
                assert_eq!(x_axes, (0..100).map(f64::from).collect::<Vec<_>>(), "{method:?} {key:?}");
            }
        }
    }

    #[test]
    fn curves_x_axis_at_temp() {
        for key in CurveKey::iter() {
            for point in GOFF_HARTEL_REF_COMP_CURVES.get(key) {
                assert_eq_flt!(GOFF_HARTEL_REF_COMP_CURVES.x_axis_at_temp(key, point.temp), point.x_axis);
            }

            for (x_axis, temp) in GOFF_HARTEL_REF_COMP_CURVES_BETWEEN_POINTS {
                assert_eq_8dp!(GOFF_HARTEL_REF_COMP_CURVES.x_axis_at_temp(key, temp), x_axis);
            }

            // Warmer than the first point, the mix is unfrozen; colder than the last, unknown
            for temp in [-1.0, 85.0] {
                assert_eq!(GOFF_HARTEL_REF_COMP_CURVES.x_axis_at_temp(key, temp), 0.0);
            }
            assert_true!(GOFF_HARTEL_REF_COMP_CURVES.x_axis_at_temp(key, -20.0).is_nan());
        }
    }

    #[test]
    fn curves_temp_at_x_axis() {
        for key in CurveKey::iter() {
            for point in GOFF_HARTEL_REF_COMP_CURVES.get(key) {
                assert_eq!(GOFF_HARTEL_REF_COMP_CURVES.temp_at_x_axis(key, point.x_axis), point.temp);
            }

            for (x_axis, temp) in GOFF_HARTEL_REF_COMP_CURVES_BETWEEN_POINTS {
                assert_eq_8dp!(GOFF_HARTEL_REF_COMP_CURVES.temp_at_x_axis(key, x_axis), temp);
            }

            // Before the first point, then past the last
            for x_axis in [-1.0, 85.0] {
                assert_true!(GOFF_HARTEL_REF_COMP_CURVES.temp_at_x_axis(key, x_axis).is_nan());
            }
        }
    }

    /// Under the curve methods, the values are the curves' readings, and the default method gives
    /// [`FPD::compute_from_composition`]'s
    #[test]
    fn fpd_compute_with_curve_methods() {
        let comp = *GOFF_HARTEL_REF_COMP_WITH_HF;

        for method in CURVE_METHODS {
            let fpd = FPD::compute_with(comp, method).unwrap();
            let curves = compute_fpd_curves(comp, method).unwrap();

            assert_eq!(fpd.fpd, curves.frozen_water[0].temp);
            assert_eq!(fpd.draw_temp, curves.temp_at_x_axis(CurveKey::Hardness, DRAW_TEMP_X_AXIS));
            assert_eq!(fpd.serving_temp, curves.temp_at_x_axis(CurveKey::Hardness, SERVING_TEMP_X_AXIS));
            assert_eq!(fpd.curves, curves);
        }

        let fpd = FPD::compute_with(comp, DEFAULT_FPD_METHOD).unwrap();
        assert_eq!(FPD::compute_from_composition(comp).unwrap(), fpd);
    }

    #[test]
    fn fpd_compute_from_empty_composition() {
        let validate_empty_fpd = |fpd: &FPD| {
            assert_eq!(fpd.fpd, 0.0);
            assert_eq!(fpd.draw_temp, 0.0);
            assert_eq!(fpd.serving_temp, 0.0);

            for x_axis in 0..100 {
                #[expect(clippy::cast_precision_loss)]
                let x_axis_f = x_axis as f64;

                for curve in [&fpd.curves.frozen_water, &fpd.curves.hardness] {
                    let curve_point = &curve[x_axis];
                    assert_eq!(curve_point.x_axis, x_axis_f);
                    assert_eq!(curve_point.temp, 0.0);
                }
            }
        };

        let comp = Composition::new();
        assert_eq!(comp.get(CompKey::Water), 100.0);
        assert_eq!(comp.get(CompKey::TotalSolids), 0.0);

        validate_empty_fpd(&FPD::empty());
        validate_empty_fpd(&FPD::compute_from_composition(comp).unwrap());
    }
}
