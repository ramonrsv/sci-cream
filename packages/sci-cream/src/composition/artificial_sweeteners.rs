//! [`ArtificialSweeteners`] struct and related functionality, to track non-saccharide artificial
//! sweeteners in an ingredient or mix's composition, e.g. aspartame, sucralose, etc.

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
use crate::composition::Polyols;

/// Non-saccharide artificial sweeteners, commonly used as sugar substitutes, e.g. aspartame
///
/// This struct tracks a detailed breakdown of all the different non-saccharide artificial
/// sweeteners commonly found in ice cream, which allows accurate calculations of energy, PAC, and
/// most importantly POD contributions.
///
/// **Note**: These are distinct from sugar alcohols (e.g. erythritol, maltitol, etc.) which have
/// different functional properties and are used in different quantities. See [`Polyols`].
///
/// See the [artificial sweeteners documentation](crate::docs#artificial-sweeteners) for more
/// information on the different types of sweeteners, their physical and sensory properties, their
/// effects in ice cream formulations, and their regulatory status and safety profiles.
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct ArtificialSweeteners {
    /// Aspartame is a common non-saccharide high-intensity artificial sweetener
    ///
    /// See the [aspartame documentation](crate::docs#aspartame) for more information.
    pub aspartame: f64,
    /// Cyclamate is a zero-calorie artificial sweetener
    ///
    /// See the [cyclamate documentation](crate::docs#cyclamate) for more information.
    pub cyclamate: f64,
    /// Saccharin is a non-nutritive artificial sweetener
    ///
    /// See the [saccharin documentation](crate::docs#saccharin) for more information.
    pub saccharin: f64,
    /// Sucralose is a common non-nutritive artificial sweetener
    ///
    /// See the [sucralose documentation](crate::docs#sucralose) for more information.
    pub sucralose: f64,
    /// Steviol glycosides are the main active sweetening compounds in stevia extract
    ///
    /// See the [steviosides documentation](crate::docs#steviosides) for more information.
    pub steviosides: f64,
    /// Mogrosides are the main active sweetening compounds in monk fruit extract
    ///
    /// See the [mogrosides documentation](crate::docs#mogrosides) for more information.
    pub mogrosides: f64,
    /// Any other artificial sweeteners not explicitly tracked by the other fields
    ///
    /// **Note**: If this field is used, energy, POD, and PAC calculations will not be possible,
    /// since the specific compounds being used and their properties are unknown.
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Other artificial sweeteners")))]
    pub other: f64,
}

f64_breakdown! {
    ArtificialSweeteners {
        aspartame,
        cyclamate,
        saccharin,
        sucralose,
        steviosides,
        mogrosides,
        other,
    }
}

impl ArtificialSweeteners {
    /// Energy of each sweetener, in kcal/g, for [`energy`](Self::energy)
    ///
    /// `other` is unknown, so `energy` returns an error for it
    const ENERGY_WEIGHTS: Self = Self {
        aspartame: constants::energy::ASPARTAME,
        cyclamate: constants::energy::CYCLAMATE,
        saccharin: constants::energy::SACCHARIN,
        sucralose: constants::energy::SUCRALOSE,
        steviosides: constants::energy::STEVIOSIDES,
        mogrosides: constants::energy::MOGROSIDES,
        other: 0.0,
    };

    /// [POD](crate::docs#pod) of each sweetener, for [`to_pod`](Self::to_pod)
    ///
    /// `other` is unknown, so `to_pod` returns an error for it
    const POD_WEIGHTS: Self = Self {
        aspartame: constants::pod::ASPARTAME,
        cyclamate: constants::pod::CYCLAMATE,
        saccharin: constants::pod::SACCHARIN,
        sucralose: constants::pod::SUCRALOSE,
        steviosides: constants::pod::STEVIOSIDES,
        mogrosides: constants::pod::MOGROSIDES,
        other: 0.0,
    };

    /// [PAC](crate::docs#pac-afp-fpdf-se) of each sweetener, for [`to_pac`](Self::to_pac)
    ///
    /// `other` is unknown, so `to_pac` returns an error for it
    /// Steviosides and mogrosides, large molecules, count as 0
    const PAC_WEIGHTS: Self = Self {
        aspartame: constants::pac::ASPARTAME,
        cyclamate: constants::pac::CYCLAMATE,
        saccharin: constants::pac::SACCHARIN,
        sucralose: constants::pac::SUCRALOSE,
        steviosides: 0.0,
        mogrosides: 0.0,
        other: 0.0,
    };

    /// Calculates the total energy contribution of the artificial sweeteners, in kcal per 100g
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputeEnergy`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their energy contributions are unknown.
    pub fn energy(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputeEnergy(
                "Cannot compute energy with other artificial sweeteners".to_string(),
            ));
        }

        Ok(self.dot(&Self::ENERGY_WEIGHTS))
    }

    /// Calculates the [POD](crate::docs#pod) contributions of the artificial sweeteners, in terms
    /// of sucrose equivalence
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputePOD`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their POD contributions are unknown.
    pub fn to_pod(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputePOD("Cannot compute POD with other artificial sweeteners".to_string()));
        }

        Ok(self.dot(&Self::POD_WEIGHTS) / 100.0)
    }

    /// Calculates the [PAC](crate::docs#pac-afp-fpdf-se) contributions of the artificial
    /// sweeteners, in terms of sucrose equivalence
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CannotComputePAC`] if the [`other`](field@Self::other) field is
    /// non-zero; that would prevent this calculation from being performed since the specific
    /// compounds being used and their PAC contributions are unknown.
    pub fn to_pac(&self) -> Result<f64> {
        if self.other != 0.0 {
            return Err(Error::CannotComputePAC("Cannot compute PAC with other artificial sweeteners".to_string()));
        }

        Ok(self.dot(&Self::PAC_WEIGHTS) / 100.0)
    }
}

impl Validate for ArtificialSweeteners {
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
    use crate::composition::ScaleComponents;

    #[test]
    fn artificial_sweetener_field_count() {
        assert_eq!(ArtificialSweeteners::FIELD_COUNT, 7);
    }

    #[test]
    fn artificial_sweetener_no_fields_missed() {
        assert_eq!(
            field_modifiers(ArtificialSweeteners::to_array, ArtificialSweeteners::from_array).count(),
            ArtificialSweeteners::FIELD_COUNT
        );
    }

    #[test]
    fn artificial_sweeteners_empty() {
        let sweeteners = ArtificialSweeteners::empty();
        assert_eq!(sweeteners, ArtificialSweeteners::new());
        assert_eq!(sweeteners, ArtificialSweeteners::default());

        assert_f64_fields_eq_zero(&sweeteners.to_array());

        assert_eq!(sweeteners.total(), 0.0);
        assert_eq!(sweeteners.energy().unwrap(), 0.0);
        assert_eq!(sweeteners.to_pod().unwrap(), 0.0);
        assert_eq!(sweeteners.to_pac().unwrap(), 0.0);
    }

    #[test]
    fn artificial_sweeteners_field_update_methods() {
        let sweeteners = ArtificialSweeteners::new()
            .aspartame(1.0)
            .cyclamate(2.0)
            .saccharin(3.0)
            .sucralose(4.0)
            .steviosides(5.0)
            .mogrosides(6.0)
            .other(7.0);

        assert_f64_fields_ne_zero(&sweeteners.to_array());

        assert_eq!(sweeteners.aspartame, 1.0);
        assert_eq!(sweeteners.cyclamate, 2.0);
        assert_eq!(sweeteners.saccharin, 3.0);
        assert_eq!(sweeteners.sucralose, 4.0);
        assert_eq!(sweeteners.steviosides, 5.0);
        assert_eq!(sweeteners.mogrosides, 6.0);
        assert_eq!(sweeteners.other, 7.0);
    }

    #[test]
    fn artificial_sweeteners_total() {
        let sweeteners = ArtificialSweeteners::new()
            .aspartame(1.0)
            .cyclamate(2.0)
            .saccharin(3.0)
            .sucralose(4.0)
            .steviosides(5.0)
            .mogrosides(6.0)
            .other(7.0);

        assert_f64_fields_ne_zero(&sweeteners.to_array());
        assert_eq!(sweeteners.total(), 28.0);
    }

    #[test]
    fn artificial_sweeteners_energy() {
        let new = || ArtificialSweeteners::new();
        assert_eq!(new().aspartame(1.0).energy().unwrap(), 4.0);
        assert_eq!(new().cyclamate(1.0).energy().unwrap(), 0.0);
        assert_eq!(new().saccharin(1.0).energy().unwrap(), 0.0);
        assert_eq!(new().sucralose(1.0).energy().unwrap(), 0.0);
        assert_eq!(new().steviosides(1.0).energy().unwrap(), 0.0);
        assert_eq!(new().mogrosides(1.0).energy().unwrap(), 0.0);
    }

    #[test]
    fn artificial_sweeteners_energy_error() {
        assert!(matches!(ArtificialSweeteners::new().other(100.0).energy(), Err(Error::CannotComputeEnergy(_))));
    }

    #[test]
    fn artificial_sweeteners_to_pod() {
        let new = || ArtificialSweeteners::new();
        assert_eq!(new().aspartame(1.0).to_pod().unwrap(), 200.0);
        assert_eq!(new().cyclamate(1.0).to_pod().unwrap(), 30.0);
        assert_eq!(new().saccharin(1.0).to_pod().unwrap(), 400.0);
        assert_eq!(new().sucralose(1.0).to_pod().unwrap(), 600.0);
        assert_eq!(new().steviosides(1.0).to_pod().unwrap(), 225.0);
        assert_eq!(new().mogrosides(1.0).to_pod().unwrap(), 340.0);
    }

    #[test]
    fn artificial_sweeteners_to_pod_error() {
        assert!(matches!(ArtificialSweeteners::new().other(1.0).to_pod(), Err(Error::CannotComputePOD(_))));
    }

    #[test]
    fn artificial_sweeteners_to_pac() {
        let new = || ArtificialSweeteners::new();
        assert_eq!(new().aspartame(100.0).to_pac().unwrap(), 116.0);
        assert_eq!(new().cyclamate(100.0).to_pac().unwrap(), 170.0);
        assert_eq!(new().saccharin(100.0).to_pac().unwrap(), 186.0);
        assert_eq!(new().sucralose(100.0).to_pac().unwrap(), 86.0);
        assert_eq!(new().steviosides(100.0).to_pac().unwrap(), 0.0);
        assert_eq!(new().mogrosides(100.0).to_pac().unwrap(), 0.0);
    }

    #[test]
    fn artificial_sweeteners_to_pac_error() {
        assert!(matches!(ArtificialSweeteners::new().other(100.0).to_pac(), Err(Error::CannotComputePAC(_))));
    }

    #[test]
    fn artificial_sweeteners_scale() {
        let sweeteners = ArtificialSweeteners::new()
            .aspartame(1.0)
            .cyclamate(2.0)
            .saccharin(3.0)
            .sucralose(4.0)
            .steviosides(5.0)
            .mogrosides(6.0)
            .other(7.0);
        assert_eq!(sweeteners.total(), 28.0);

        let scaled = sweeteners.scale(0.5);

        assert_f64_fields_ne_zero(&sweeteners.to_array());
        assert_f64_fields_ne_zero(&scaled.to_array());

        assert_eq!(scaled.aspartame, 0.5);
        assert_eq!(scaled.cyclamate, 1.0);
        assert_eq!(scaled.saccharin, 1.5);
        assert_eq!(scaled.sucralose, 2.0);
        assert_eq!(scaled.steviosides, 2.5);
        assert_eq!(scaled.mogrosides, 3.0);
        assert_eq!(scaled.other, 3.5);
        assert_eq!(scaled.total(), 14.0);
    }

    #[test]
    fn artificial_sweeteners_add() {
        let a = ArtificialSweeteners::new()
            .aspartame(1.0)
            .cyclamate(2.0)
            .saccharin(3.0)
            .sucralose(4.0)
            .steviosides(5.0)
            .mogrosides(6.0)
            .other(7.0);

        let b = ArtificialSweeteners::new()
            .aspartame(0.5)
            .cyclamate(1.0)
            .saccharin(1.5)
            .sucralose(2.0)
            .steviosides(2.5)
            .mogrosides(3.0)
            .other(3.5);

        assert_eq!(a.total(), 28.0);
        assert_eq!(b.total(), 14.0);

        let added = a.add(&b);

        for v in [a, b, added] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_eq!(added.aspartame, 1.5);
        assert_eq!(added.cyclamate, 3.0);
        assert_eq!(added.saccharin, 4.5);
        assert_eq!(added.sucralose, 6.0);
        assert_eq!(added.steviosides, 7.5);
        assert_eq!(added.mogrosides, 9.0);
        assert_eq!(added.other, 10.5);
        assert_eq!(added.total(), 42.0);
    }

    #[test]
    fn artificial_sweeteners_abs_diff_eq() {
        let a = ArtificialSweeteners::new()
            .aspartame(1.0)
            .cyclamate(2.0)
            .saccharin(3.0)
            .sucralose(4.0)
            .steviosides(5.0)
            .mogrosides(6.0)
            .other(7.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(ArtificialSweeteners::to_array, ArtificialSweeteners::from_array) {
            assert_abs_diff_eq!(a, c);
            field_modifier(&mut c, 1e-10);
            assert_abs_diff_ne!(a, c);
            field_modifier(&mut c, -1e-10);
            assert_abs_diff_eq!(a, c);
        }
    }

    // --- Validate ---

    #[test]
    fn validate_ok() {
        assert_true!(ArtificialSweeteners::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        let sweeteners = ArtificialSweeteners::new().aspartame(10.0).sucralose(20.0);
        assert_true!(sweeteners.validate().is_ok());
    }

    #[test]
    fn validate_ok_when_total_is_exactly_100() {
        // Spread 100g across all 7 fields
        let sweeteners = ArtificialSweeteners::new()
            .aspartame(20.0)
            .cyclamate(20.0)
            .saccharin(20.0)
            .sucralose(20.0)
            .steviosides(10.0)
            .mogrosides(5.0)
            .other(5.0);
        assert_eq!(sweeteners.total(), 100.0);
        assert_true!(sweeteners.validate().is_ok());
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(ArtificialSweeteners::to_array, ArtificialSweeteners::from_array) {
            let mut sweeteners = ArtificialSweeteners::empty();
            field_modifier(&mut sweeteners, -1.0);
            assert!(matches!(sweeteners.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_err_when_total_exceeds_100() {
        // Single field that alone exceeds 100
        let sweeteners = ArtificialSweeteners::new().aspartame(101.0);
        assert!(matches!(sweeteners.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_when_multiple_fields_sum_exceeds_100() {
        let sweeteners = ArtificialSweeteners::new().aspartame(60.0).sucralose(60.0);
        assert!(matches!(sweeteners.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let sweeteners = ArtificialSweeteners::new().aspartame(5.0).sucralose(3.0);
        let result = sweeteners.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().aspartame, 5.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(ArtificialSweeteners::new().aspartame(-1.0).validate_into().is_err());
    }
}
