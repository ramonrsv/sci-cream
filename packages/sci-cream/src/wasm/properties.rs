//! WASM compatible alternative [`MixProperties`](RustMixProperties) that uses a newtype
//! [`Composition`]
//!
//! This struct includes `wasm_bindgen` support while still allowing downstream direct access to the
//! [`total_amount`](MixProperties::total_amount), [`composition`](MixProperties::composition), and
//! [`fpd`](MixProperties::fpd) fields.

use wasm_bindgen::prelude::*;

use crate::{
    composition::{CompKey, Composition as RustComposition, RatioKey},
    fpd::{CurveKey, FPD, FpdKey},
    properties::MixProperties as RustMixProperties,
    wasm::Composition,
};

#[cfg(doc)]
use crate::fpd::Curves;

/// WASM compatible alternative [`MixProperties`](RustMixProperties) that uses a newtype
/// [`Composition`]
#[wasm_bindgen]
#[derive(Debug)]
pub struct MixProperties {
    /// Total amount of the mix in grams
    pub total_amount: f64,
    /// Composition properties of the mix
    ///
    /// Its JS getter copies the whole `Composition` on every `.composition` access: prefer
    /// `get_comp` and `get_ratio`, unless the whole `Composition` is needed.
    pub composition: Composition,
    /// [Freezing Point Depression (FPD)](crate::docs#freezing-point-depression)
    ///
    /// Its JS getter clones the whole FPD, both curves included, on every `.fpd` access.
    ///
    /// @deprecated From JS, read it through `get_fpd` and the `get_fpd_curve*` methods instead.
    #[wasm_bindgen(getter_with_clone)]
    pub fpd: FPD,
}

#[wasm_bindgen]
impl MixProperties {
    /// Creates a new empty [`MixProperties`] from [`new`](RustMixProperties::new), replacing the
    /// internal [`Composition`](RustComposition) with the WASM compatible newtype [`Composition`]
    // Can't use Default with wasm_bindgen, and it does not support const
    #[allow(clippy::new_without_default, clippy::missing_const_for_fn)]
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new() -> Self {
        Self::from(RustMixProperties::new())
    }

    /// Reads a [`CompKey`] value of [`composition`](Self::composition), without its getter's copy
    #[must_use]
    pub fn get_comp(&self, key: CompKey) -> f64 {
        self.composition.get(key)
    }

    /// Reads a [`RatioKey`] value of [`composition`](Self::composition), without its getter's copy
    #[must_use]
    pub fn get_ratio(&self, key: RatioKey) -> f64 {
        self.composition.get_ratio(key)
    }

    /// Reads an [`FpdKey`] value of [`fpd`](Self::fpd), without its getter's clone
    #[must_use]
    pub fn get_fpd(&self, key: FpdKey) -> f64 {
        self.fpd.get(key)
    }

    /// Reads the `key` curve's temperatures in °C, without the getters' clones
    ///
    /// The temperature at index `i` is the curve's at x value `i`.
    #[must_use]
    pub fn get_fpd_curve(&self, key: CurveKey) -> Vec<f64> {
        self.fpd.curves.get(key).iter().map(|point| point.temp).collect()
    }

    /// Reads the `key` curve's x value in % at `temp` in °C, without the getters' clones
    ///
    /// From [`Curves::x_axis_at_temp`], interpolated between points: 0 warmer than the curve's
    /// first point, as the mix is unfrozen, and NaN colder than its last.
    #[must_use]
    pub fn get_fpd_curve_x_axis_at_temp(&self, key: CurveKey, temp: f64) -> f64 {
        self.fpd.curves.x_axis_at_temp(key, temp)
    }

    /// Reads the `key` curve's temperature in °C at `x_axis` in %, without the getters' clones
    ///
    /// From [`Curves::temp_at_x_axis`], interpolated between points, and NaN outside the curve's
    /// x range.
    #[must_use]
    pub fn get_fpd_curve_temp_at_x_axis(&self, key: CurveKey, x_axis: f64) -> f64 {
        self.fpd.curves.temp_at_x_axis(key, x_axis)
    }
}

impl From<RustMixProperties> for MixProperties {
    fn from(rust_mix: RustMixProperties) -> Self {
        Self {
            total_amount: rust_mix.total_amount,
            composition: Composition::from(rust_mix.composition),
            fpd: rust_mix.fpd,
        }
    }
}

impl From<MixProperties> for RustMixProperties {
    fn from(mix: MixProperties) -> Self {
        Self {
            total_amount: mix.total_amount,
            composition: RustComposition::from(mix.composition),
            fpd: mix.fpd,
        }
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
mod tests {
    use std::sync::LazyLock;

    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::{assert_eq, assert_ne};
    use crate::tests::asserts::*;

    use crate::tests::assets::reference_recipe_properties;

    use super::*;

    static RUST_MIX_PROPS: LazyLock<RustMixProperties> = LazyLock::new(|| RustMixProperties {
        total_amount: 500.0,
        composition: RustComposition::new().energy(42.0),
        fpd: FPD {
            // Equality assertions fail if FPD::hardness_at_14c is NaN
            hardness_at_14c: 75.0,
            ..FPD::empty()
        },
    });

    #[test]
    fn new_returns_default_mix_properties() {
        let mix = MixProperties::new();
        assert_eq_flt!(mix.total_amount, 0.0);
        assert_eq_flt!(mix.composition.get(CompKey::Energy), 0.0);
        assert_eq_flt!(mix.fpd.fpd, 0.0);
    }

    #[test]
    fn get_methods_read_composition_and_fpd() {
        let mix = MixProperties::from(RUST_MIX_PROPS.clone());
        assert_eq_flt!(mix.get_comp(CompKey::Energy), 42.0);
        assert_eq_flt!(mix.get_comp(CompKey::Water), 100.0);
        assert_eq_flt!(mix.get_ratio(RatioKey::StabilizersPerWater), 0.0);
        assert_true!(mix.get_ratio(RatioKey::EmulsifiersPerFat).is_nan());
        assert_eq_flt!(mix.get_fpd(FpdKey::FPD), 0.0);
        assert_eq_flt!(mix.get_fpd(FpdKey::HardnessAt14C), 75.0);
    }

    #[test]
    fn get_fpd_curve_reads_each_curves_temperatures() {
        let mix = MixProperties::from(reference_recipe_properties("Ice Cream Science", "Chocolate Ice Cream"));
        for key in CurveKey::iter() {
            let temps: Vec<f64> = mix.fpd.curves.get(key).iter().map(|point| point.temp).collect();
            assert_eq!(mix.get_fpd_curve(key), temps, "{key:?}");
        }
        assert_ne!(mix.get_fpd_curve(CurveKey::FrozenWater), mix.get_fpd_curve(CurveKey::Hardness));
    }

    #[test]
    fn get_fpd_curve_readings_are_the_curves_own() {
        let mix = MixProperties::from(reference_recipe_properties("Ice Cream Science", "Chocolate Ice Cream"));
        let curves = &mix.fpd.curves;
        for key in CurveKey::iter() {
            for temp in [-5.0, -14.0] {
                assert_eq_flt!(mix.get_fpd_curve_x_axis_at_temp(key, temp), curves.x_axis_at_temp(key, temp));
            }
            for x_axis in [0.0, 37.5, 75.0] {
                assert_eq_flt!(mix.get_fpd_curve_temp_at_x_axis(key, x_axis), curves.temp_at_x_axis(key, x_axis));
            }
        }
        assert_eq_flt!(mix.get_fpd_curve_x_axis_at_temp(CurveKey::Hardness, -14.0), mix.get_fpd(FpdKey::HardnessAt14C));
        assert_eq_flt!(mix.get_fpd_curve_temp_at_x_axis(CurveKey::Hardness, 75.0), mix.get_fpd(FpdKey::ServingTemp));
    }

    #[test]
    fn from_rust_mix_properties_preserves_fields() {
        let wasm_mix = MixProperties::from(RUST_MIX_PROPS.clone());
        assert_eq_flt!(wasm_mix.total_amount, 500.0);
        assert_eq_flt!(wasm_mix.composition.get(CompKey::Energy), 42.0);
        assert_eq_flt!(wasm_mix.fpd.fpd, 0.0);
    }

    #[test]
    fn from_mix_properties_into_rust_mix_properties_round_trips() {
        let back = RustMixProperties::from(MixProperties::from(RUST_MIX_PROPS.clone()));
        assert_eq!(back, *RUST_MIX_PROPS);
    }
}
