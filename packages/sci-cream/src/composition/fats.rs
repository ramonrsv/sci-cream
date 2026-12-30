//! [`Fats`] and associated functionality to represent the fat composition of an ingredient or mix,
//! reflecting the breakdown in nutrition facts labels

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::util::f64_fields,
    constants,
    error::Result,
    validate::{Validate, verify_are_positive, verify_is_subset, verify_is_within_100_percent},
};

/// Breakdown of fat components, reflecting the standard nutrition facts labelling
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Fats {
    /// Total fat content
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Total fat")))]
    pub total: f64,
    /// Saturated fat content, a subset of total fat content; should be <= [`field@Fats::total`]
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Saturated fat")))]
    pub saturated: f64,
    /// Trans fat content, a subset of total fat content; should be <= [`field@Fats::total`]
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Trans fat")))]
    pub trans: f64,
}

f64_fields! {
    Fats {
        total,
        saturated,
        trans,
    }
}

impl Fats {
    /// Calculates the total energy contributed by the fats, in kcal per 100g of mix
    #[must_use]
    pub fn energy(&self) -> f64 {
        self.total * constants::energy::FATS
    }
}

impl Validate for Fats {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&self.to_array())?;
        verify_is_within_100_percent(self.total)?;
        verify_is_subset(self.saturated, self.total, "saturated <= total")?;
        verify_is_subset(self.trans, self.total, "trans <= total")?;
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
    fn fats_field_count() {
        assert_eq!(Fats::FIELD_COUNT, 3);
    }

    #[test]
    fn fats_no_fields_missed() {
        assert_eq!(field_modifiers(Fats::to_array, Fats::from_array).count(), Fats::FIELD_COUNT);
    }

    #[test]
    fn fats_empty() {
        let fats = Fats::empty();
        assert_eq!(fats, Fats::new());
        assert_eq!(fats, Fats::default());

        assert_eq!(fats.total, 0.0);
        assert_eq!(fats.saturated, 0.0);
        assert_eq!(fats.trans, 0.0);

        assert_eq!(fats.energy(), 0.0);
    }

    #[test]
    fn fats_field_update_methods() {
        let fats = Fats::new().total(10.0).saturated(5.0).trans(1.0);

        assert_eq!(fats.total, 10.0);
        assert_eq!(fats.saturated, 5.0);
        assert_eq!(fats.trans, 1.0);
    }

    #[test]
    fn fats_energy() {
        let fats = Fats::new().total(100.0).saturated(30.0).trans(2.0);
        assert_ne!(fats.energy(), 0.0);
        assert_eq!(fats.energy(), 100.0 * 9.0);
    }

    #[test]
    fn fats_scale() {
        let fats = Fats::new().total(10.0).saturated(5.0).trans(1.0);

        let scaled = fats.scale(0.5);
        assert_eq!(scaled.total, 5.0);
        assert_eq!(scaled.saturated, 2.5);
        assert_eq!(scaled.trans, 0.5);
    }

    #[test]
    fn fats_add() {
        let a = Fats::new().total(10.0).saturated(5.0).trans(1.0);
        let b = Fats::new().total(4.0).saturated(2.0).trans(0.5);

        let sum = a.add(&b);
        assert_eq!(sum.total, 14.0);
        assert_eq!(sum.saturated, 7.0);
        assert_eq!(sum.trans, 1.5);
    }

    #[test]
    fn fats_abs_diff_eq() {
        let a = Fats::new().total(10.0).saturated(5.0).trans(1.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_ne!(v.total, 0.0);
            assert_ne!(v.saturated, 0.0);
            assert_ne!(v.trans, 0.0);
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(Fats::to_array, Fats::from_array) {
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
        assert!(Fats::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(Fats::new().total(10.0).saturated(4.0).trans(1.0).validate().is_ok());
    }

    #[test]
    fn validate_ok_when_total_is_exactly_100() {
        assert!(Fats::new().total(100.0).saturated(50.0).trans(10.0).validate().is_ok());
    }

    #[test]
    fn validate_ok_when_subsets_equal_total() {
        // saturated == total and trans == total are both valid boundary cases
        assert!(Fats::new().total(10.0).saturated(10.0).trans(0.0).validate().is_ok());
        assert!(Fats::new().total(10.0).saturated(0.0).trans(10.0).validate().is_ok());
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(Fats::to_array, Fats::from_array) {
            let mut fats = Fats::empty();
            field_modifier(&mut fats, -1.0);
            assert!(matches!(fats.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_err_when_total_exceeds_100() {
        assert!(matches!(Fats::new().total(101.0).validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_when_saturated_exceeds_total() {
        assert!(matches!(Fats::new().total(10.0).saturated(11.0).validate(), Err(Error::InvalidComposition(_))));
    }

    #[test]
    fn validate_err_when_trans_exceeds_total() {
        assert!(matches!(Fats::new().total(10.0).trans(11.0).validate(), Err(Error::InvalidComposition(_))));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let fats = Fats::new().total(10.0).saturated(4.0).trans(1.0);
        let result = fats.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().total, 10.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Fats::new().total(-1.0).validate_into().is_err());
    }
}
