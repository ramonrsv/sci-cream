//! [`Polyols`] struct and related functionality, representing the breakdown of sugar alcohol
//! (polyol) sweeteners in an ingredient or mix

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::util::f64_breakdown,
    constants,
    error::{Error, Result},
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

#[cfg(doc)]
use crate::composition::ArtificialSweeteners;

/// Sugar alcohols, commonly used as sugar substitutes, e.g. erythritol, maltitol, etc.
///
/// This struct tracks a detailed breakdown of all the different sugar alcohols commonly found in
/// ice cream, which allows accurate calculations of energy, PAC, and POD contributions.
///
/// **Note**: These are distinct from artificial sweeteners (e.g. aspartame, sucralose, etc.) which
/// typically have no functional properties other than sweetness. See [`ArtificialSweeteners`].
///
/// See the [polyols documentation](crate::docs#polyols) for more information on the different types
/// of polyols, their physical and sensory properties, their effects in ice cream formulations, and
/// their regulatory status and safety profiles.
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Polyols {
    /// Erythritol is a sugar alcohol that occurs naturally in some fruits and fermented foods
    ///
    /// See the [erythritol documentation](crate::docs#erythritol) for more information.
    pub erythritol: f64,
    /// Maltitol is a sugar alcohol derived from maltose obtained from starch
    ///
    /// See the [maltitol documentation](crate::docs#maltitol) for more information.
    pub maltitol: f64,
    /// Sorbitol is a sugar alcohol that occurs naturally in some fruits
    ///
    /// See the [sorbitol documentation](crate::docs#sorbitol) for more information.
    pub sorbitol: f64,
    /// Xylitol is a sugar alcohol that occurs naturally in some fruits
    ///
    /// See the [xylitol documentation](crate::docs#xylitol) for more information.
    pub xylitol: f64,
    /// Glycerin, or glycerol, is a three-carbon sugar alcohol, a syrupy liquid
    ///
    /// Although a liquid, it's tracked as solids, like the other polyols, since it's non-volatile:
    /// unlike water and alcohol, it doesn't evaporate out of a mix during normal processing.
    ///
    /// See the [glycerin documentation](crate::docs#glycerin) for more information.
    pub glycerin: f64,
    /// Any other polyols not explicitly tracked by the other fields
    ///
    /// **Note**: If this field is used, energy, POD, and PAC calculations will not be possible,
    /// since the specific compounds being used and their properties are unknown.
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Other polyols")))]
    pub other: f64,
}

f64_breakdown! {
    Polyols {
        erythritol,
        maltitol,
        sorbitol,
        xylitol,
        glycerin,
        other,
    }
}

impl Polyols {
    /// Energy of each polyol, in kcal/g, for [`energy`](Self::energy)
    ///
    /// `other` is unknown, so `energy` returns an error for it
    const ENERGY_WEIGHTS: Self = Self {
        erythritol: constants::energy::ERYTHRITOL,
        maltitol: constants::energy::MALTITOL,
        sorbitol: constants::energy::SORBITOL,
        xylitol: constants::energy::XYLITOL,
        glycerin: constants::energy::GLYCERIN,
        other: 0.0,
    };

    /// [POD](crate::docs#pod) of each polyol, for [`to_pod`](Self::to_pod)
    ///
    /// `other` is unknown, so `to_pod` returns an error for it
    const POD_WEIGHTS: Self = Self {
        erythritol: constants::pod::ERYTHRITOL,
        maltitol: constants::pod::MALTITOL,
        sorbitol: constants::pod::SORBITOL,
        xylitol: constants::pod::XYLITOL,
        glycerin: constants::pod::GLYCERIN,
        other: 0.0,
    };

    /// [PAC](crate::docs#pac-afp-fpdf-se) of each polyol, for [`to_pac`](Self::to_pac)
    ///
    /// `other` is unknown, so `to_pac` returns an error for it
    const PAC_WEIGHTS: Self = Self {
        erythritol: constants::pac::ERYTHRITOL,
        maltitol: constants::pac::MALTITOL,
        sorbitol: constants::pac::SORBITOL,
        xylitol: constants::pac::XYLITOL,
        glycerin: constants::pac::GLYCERIN,
        other: 0.0,
    };

    /// Calculates the total energy contributed by the polyols, in kcal per 100g of mix
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputeEnergy`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their energy contributions are unknown.
    pub fn energy(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputeEnergy("Cannot compute energy with other polyols".to_string()));
        }

        Ok(self.dot(&Self::ENERGY_WEIGHTS))
    }

    /// Calculates the [POD](crate::docs#pod) contributions of the polyols, in terms of sucrose
    /// equivalence
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputePOD`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their POD contributions are unknown.
    pub fn to_pod(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputePOD("Cannot compute POD with other polyols".to_string()));
        }

        Ok(self.dot(&Self::POD_WEIGHTS) / 100.0)
    }

    /// Calculates the [PAC](crate::docs#pac-afp-fpdf-se) contributions of the polyols, in terms of
    /// sucrose equivalence
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputePAC`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their PAC contributions are unknown.
    pub fn to_pac(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputePAC("Cannot compute PAC with other polyols".to_string()));
        }

        Ok(self.dot(&Self::PAC_WEIGHTS) / 100.0)
    }
}

impl Validate for Polyols {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&self.to_array())?;
        verify_is_within_100_percent(self.total())?;
        Ok(())
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::util::{assert_f64_fields_eq_zero, assert_f64_fields_ne_zero, field_modifiers};

    use super::*;
    use crate::{composition::ScaleComponents, error::Error};

    #[test]
    fn polyols_field_count() {
        assert_eq!(Polyols::FIELD_COUNT, 6);
    }

    #[test]
    fn polyols_no_fields_missed() {
        assert_eq!(field_modifiers(Polyols::to_array, Polyols::from_array).count(), Polyols::FIELD_COUNT);
    }

    #[test]
    fn polyols_empty() {
        let polyols = Polyols::empty();
        assert_eq!(polyols, Polyols::new());
        assert_eq!(polyols, Polyols::default());

        assert_f64_fields_eq_zero(&polyols.to_array());

        assert_eq!(polyols.total(), 0.0);
        assert_eq!(polyols.energy().unwrap(), 0.0);
        assert_eq!(polyols.to_pod().unwrap(), 0.0);
        assert_eq!(polyols.to_pac().unwrap(), 0.0);
    }

    #[test]
    fn polyols_field_update_methods() {
        let polyols = Polyols::new()
            .erythritol(1.0)
            .maltitol(2.0)
            .sorbitol(3.0)
            .xylitol(4.0)
            .glycerin(5.0)
            .other(6.0);

        assert_f64_fields_ne_zero(&polyols.to_array());

        assert_eq!(polyols.erythritol, 1.0);
        assert_eq!(polyols.maltitol, 2.0);
        assert_eq!(polyols.sorbitol, 3.0);
        assert_eq!(polyols.xylitol, 4.0);
        assert_eq!(polyols.glycerin, 5.0);
        assert_eq!(polyols.other, 6.0);
    }

    #[test]
    fn polyols_total() {
        let polyols = Polyols::new()
            .erythritol(1.0)
            .maltitol(2.0)
            .sorbitol(3.0)
            .xylitol(4.0)
            .glycerin(5.0)
            .other(6.0);
        assert_eq!(polyols.total(), 21.0);
    }

    #[test]
    fn polyols_energy() {
        let new = || Polyols::new();
        assert_eq!(new().erythritol(1.0).energy().unwrap(), 0.2);
        assert_eq!(new().maltitol(1.0).energy().unwrap(), 2.5);
        assert_eq!(new().sorbitol(1.0).energy().unwrap(), 2.8);
        assert_eq!(new().xylitol(1.0).energy().unwrap(), 2.7);
        assert_eq!(new().glycerin(1.0).energy().unwrap(), 4.32);
    }

    #[test]
    fn polyols_energy_error() {
        assert!(matches!(Polyols::new().other(1.0).energy(), Err(Error::CannotComputeEnergy(_))));
    }

    #[test]
    fn polyols_to_pod() {
        let new = || Polyols::new();
        assert_eq!(new().erythritol(100.0).to_pod().unwrap(), 70.0);
        assert_eq!(new().maltitol(100.0).to_pod().unwrap(), 90.0);
        assert_eq!(new().sorbitol(100.0).to_pod().unwrap(), 55.0);
        assert_eq!(new().xylitol(100.0).to_pod().unwrap(), 95.0);
        assert_eq!(new().glycerin(100.0).to_pod().unwrap(), 65.0);
    }

    #[test]
    fn polyols_to_pod_error() {
        assert!(matches!(Polyols::new().other(1.0).to_pod(), Err(Error::CannotComputePOD(_))));
    }

    #[test]
    fn polyols_to_pac() {
        let new = || Polyols::new();
        assert_eq!(new().erythritol(100.0).to_pac().unwrap(), 280.0);
        assert_eq!(new().maltitol(100.0).to_pac().unwrap(), 99.0);
        assert_eq!(new().sorbitol(100.0).to_pac().unwrap(), 187.0);
        assert_eq!(new().xylitol(100.0).to_pac().unwrap(), 224.0);
        assert_eq!(new().glycerin(100.0).to_pac().unwrap(), 371.0);
    }

    #[test]
    fn polyols_to_pac_error() {
        assert!(matches!(Polyols::new().other(1.0).to_pac(), Err(Error::CannotComputePAC(_))));
    }

    #[test]
    fn polyols_scale() {
        let polyols = Polyols::new()
            .erythritol(2.0)
            .maltitol(4.0)
            .sorbitol(6.0)
            .xylitol(8.0)
            .glycerin(10.0)
            .other(12.0);
        assert_eq!(polyols.total(), 42.0);

        let scaled = polyols.scale(0.5);

        assert_f64_fields_ne_zero(&polyols.to_array());
        assert_f64_fields_ne_zero(&scaled.to_array());

        assert_eq!(scaled.erythritol, 1.0);
        assert_eq!(scaled.maltitol, 2.0);
        assert_eq!(scaled.sorbitol, 3.0);
        assert_eq!(scaled.xylitol, 4.0);
        assert_eq!(scaled.glycerin, 5.0);
        assert_eq!(scaled.other, 6.0);
        assert_eq!(scaled.total(), 21.0);
    }

    #[test]
    fn polyols_add() {
        let a = Polyols::new()
            .erythritol(1.0)
            .maltitol(2.0)
            .sorbitol(3.0)
            .xylitol(4.0)
            .glycerin(5.0)
            .other(6.0);
        let b = Polyols::new()
            .erythritol(0.5)
            .maltitol(1.0)
            .sorbitol(1.5)
            .xylitol(2.0)
            .glycerin(2.5)
            .other(3.0);

        let sum = a.add(&b);

        assert_f64_fields_ne_zero(&a.to_array());
        assert_f64_fields_ne_zero(&b.to_array());
        assert_f64_fields_ne_zero(&sum.to_array());

        assert_eq!(sum.erythritol, 1.5);
        assert_eq!(sum.maltitol, 3.0);
        assert_eq!(sum.sorbitol, 4.5);
        assert_eq!(sum.xylitol, 6.0);
        assert_eq!(sum.glycerin, 7.5);
        assert_eq!(sum.other, 9.0);
        assert_eq!(sum.total(), a.total() + b.total());
    }

    #[test]
    fn polyols_abs_diff_eq() {
        let a = Polyols::new()
            .erythritol(1.0)
            .maltitol(2.0)
            .sorbitol(3.0)
            .xylitol(4.0)
            .glycerin(5.0)
            .other(6.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(Polyols::to_array, Polyols::from_array) {
            assert_abs_diff_eq!(a, c);
            field_modifier(&mut c, 1e-10);
            assert_abs_diff_ne!(a, c);
            field_modifier(&mut c, -1e-10);
            assert_abs_diff_eq!(a, c);
        }
    }

    // --- Validate ---

    #[test]
    fn validate_ok_for_empty() {
        assert!(Polyols::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(
            Polyols::new()
                .erythritol(20.0)
                .maltitol(20.0)
                .sorbitol(20.0)
                .xylitol(20.0)
                .glycerin(10.0)
                .other(10.0)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_ok_when_total_is_exactly_100() {
        assert!(
            Polyols::new()
                .erythritol(20.0)
                .maltitol(20.0)
                .sorbitol(20.0)
                .xylitol(20.0)
                .glycerin(10.0)
                .other(10.0)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(Polyols::to_array, Polyols::from_array) {
            let mut polyols = Polyols::empty();
            field_modifier(&mut polyols, -1.0);
            assert!(matches!(polyols.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_err_when_total_exceeds_100() {
        let polyols = Polyols::new().erythritol(50.0).maltitol(51.0);
        assert!(matches!(polyols.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_when_multiple_fields_sum_exceeds_100() {
        let polyols = Polyols::new().sorbitol(60.0).xylitol(60.0);
        assert!(matches!(polyols.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let polyols = Polyols::new().sorbitol(10.0);
        let result = polyols.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().sorbitol, 10.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Polyols::new().sorbitol(-1.0).validate_into().is_err());
    }
}
