//! [`Fibers`] struct and related functionality to represent the dietary fiber composition of an
//! ingredient or mix, including specific tracking of specific subgroups

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::util::f64_breakdown,
    constants,
    error::Result,
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

/// Represents the dietary fiber composition of a mix or ingredient, including tracking of specific
/// subgroups of fibers such as inulin and oligofructose
///
/// See the [fibers documentation](crate::docs#fibers) for more information on the different types
/// of fibers, their physical and sensory properties, and their effects in ice cream formulations.
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Fibers {
    /// Inulin is a type of soluble fiber found in many plants, with useful functional properties
    ///
    /// See the [inulin documentation](crate::docs#inulin) for more information.
    pub inulin: f64,
    /// Oligofructose is a type of soluble fiber that is chemically similar to inulin, but with a
    /// shorter chain length
    ///
    /// See the [oligofructose documentation](crate::docs#oligofructose) for more information.
    pub oligofructose: f64,
    /// Any other types of dietary fiber not explicitly tracked by the other fields
    ///
    /// **Note*: This field is intentionally ignored in [`energy`](Self::energy) and
    /// [`to_pod`](Self::to_pod), as most types of fiber do not contribute to energy or POD.
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Other fibers")))]
    pub other: f64,
}

f64_breakdown! {
    Fibers {
        inulin,
        oligofructose,
        other,
    }
}

impl Fibers {
    /// Energy of each fiber, in kcal/g, for [`energy`](Self::energy)
    ///
    /// `other` is omitted, as most types of fiber are indigestible
    const ENERGY_WEIGHTS: Self = Self {
        inulin: constants::energy::INULIN_AND_OLIGOFRUCTOSE,
        oligofructose: constants::energy::INULIN_AND_OLIGOFRUCTOSE,
        other: 0.0,
    };

    /// [POD](crate::docs#pod) of each fiber, for [`to_pod`](Self::to_pod)
    ///
    /// `other` is omitted, as most types of fiber do not contribute to POD
    const POD_WEIGHTS: Self = Self {
        inulin: constants::pod::INULIN,
        oligofructose: constants::pod::OLIGOFRUCTOSE,
        other: 0.0,
    };

    /// Calculates the total energy contributed by the fibers, in kcal per 100g of mix
    ///
    /// **Note**: This method intentionally omits the [`other`](field@Fibers::other) field, as most
    /// types of fiber are indigestible and therefore do not contribute to energy.
    #[must_use]
    pub fn energy(&self) -> f64 {
        self.dot(&Self::ENERGY_WEIGHTS)
    }

    /// Calculates the [POD](crate::docs#pod) contributions of the fibers, in terms of sucrose
    /// equivalence
    ///
    /// **Note**: This method intentionally omits the [`other`](field@Fibers::other) field, as most
    /// types of fiber do not contribute to POD.
    #[must_use]
    pub fn to_pod(&self) -> f64 {
        self.dot(&Self::POD_WEIGHTS) / 100.0
    }
}

impl Validate for Fibers {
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
    use crate::tests::asserts::shadow_asserts::{assert_eq, assert_ne};
    use crate::tests::asserts::*;

    use crate::tests::util::field_modifiers;

    use super::*;
    use crate::{composition::ScaleComponents, error::Error};

    #[test]
    fn fibers_field_count() {
        assert_eq!(Fibers::FIELD_COUNT, 3);
    }

    #[test]
    fn fibers_no_fields_missed() {
        assert_eq!(field_modifiers(Fibers::to_array, Fibers::from_array).count(), Fibers::FIELD_COUNT);
    }

    #[test]
    fn fibers_empty() {
        let fibers = Fibers::empty();
        assert_eq!(fibers, Fibers::new());
        assert_eq!(fibers, Fibers::default());

        assert_eq!(fibers.inulin, 0.0);
        assert_eq!(fibers.oligofructose, 0.0);
        assert_eq!(fibers.other, 0.0);

        assert_eq!(fibers.total(), 0.0);
        assert_eq!(fibers.energy(), 0.0);
        assert_eq!(fibers.to_pod(), 0.0);
    }

    #[test]
    fn fibers_field_update_methods() {
        let fibers = Fibers::new().inulin(5.0).oligofructose(3.0).other(2.0);

        assert_eq!(fibers.inulin, 5.0);
        assert_eq!(fibers.oligofructose, 3.0);
        assert_eq!(fibers.other, 2.0);
    }

    #[test]
    fn fibers_total() {
        assert_eq!(Fibers::new().inulin(5.0).oligofructose(3.0).other(2.0).total(), 10.0);
    }

    #[test]
    fn fibers_energy() {
        let fibers = Fibers::new().inulin(10.0).oligofructose(5.0).other(100.0);
        assert_ne!(fibers.energy(), 0.0);
        assert_eq!(fibers.energy(), /* `other` intentionally omitted */ (10.0 + 5.0) * 1.5);
    }

    #[test]
    fn fibers_to_pod() {
        assert_eq!(Fibers::new().inulin(10.0).other(100.0).to_pod(), 0.0);
        assert_eq!(
            Fibers::new().inulin(10.0).oligofructose(10.0).other(100.0).to_pod(),
            /* `other` and `inulin` intentionally omitted */
            10.0 * 40.0 / 100.0
        );
    }

    #[test]
    fn fibers_scale() {
        let fibers = Fibers::new().inulin(6.0).oligofructose(4.0).other(2.0);
        assert_eq!(fibers.total(), 12.0);

        let scaled = fibers.scale(0.5);
        assert_eq!(scaled.inulin, 3.0);
        assert_eq!(scaled.oligofructose, 2.0);
        assert_eq!(scaled.other, 1.0);
        assert_eq!(scaled.total(), 6.0);
    }

    #[test]
    fn fibers_add() {
        let a = Fibers::new().inulin(6.0).oligofructose(4.0).other(2.0);
        let b = Fibers::new().inulin(1.0).oligofructose(2.0).other(3.0);

        let sum = a.add(&b);
        assert_eq!(sum.inulin, 7.0);
        assert_eq!(sum.oligofructose, 6.0);
        assert_eq!(sum.other, 5.0);
        assert_eq!(sum.total(), 18.0);
    }

    #[test]
    fn fibers_abs_diff_eq() {
        let a = Fibers::new().inulin(6.0).oligofructose(4.0).other(2.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_ne!(v.inulin, 0.0);
            assert_ne!(v.oligofructose, 0.0);
            assert_ne!(v.other, 0.0);
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(Fibers::to_array, Fibers::from_array) {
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
        assert!(Fibers::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(
            Fibers::new()
                .inulin(5.0)
                .oligofructose(3.0)
                .other(2.0)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_ok_when_total_is_exactly_100() {
        assert!(
            Fibers::new()
                .inulin(50.0)
                .oligofructose(30.0)
                .other(20.0)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(Fibers::to_array, Fibers::from_array) {
            let mut fibers = Fibers::empty();
            field_modifier(&mut fibers, -1.0);
            assert!(matches!(fibers.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_err_when_total_exceeds_100() {
        assert!(matches!(Fibers::new().inulin(101.0).validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_when_multiple_fields_sum_exceeds_100() {
        assert!(matches!(
            Fibers::new().inulin(60.0).oligofructose(60.0).validate(),
            Err(Error::CompositionNotWithin100Percent(_))
        ));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let fibers = Fibers::new().inulin(5.0).oligofructose(3.0);
        let result = fibers.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().inulin, 5.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Fibers::new().inulin(-1.0).validate_into().is_err());
    }
}
