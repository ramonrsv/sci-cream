//! [`Alcohol`] struct and associated trait implementations, for tracking alcohol content

use serde::{Deserialize, Serialize};
use struct_iterable::Iterable;

use crate::{
    composition::util::f64_fields,
    constants,
    error::Result,
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

/// Struct representing the alcohol (ethanol) content of a mix, in terms of percentage by weight.
///
/// It also provides methods to convert between alcohol by weight (ABW) and alcohol by volume (ABV)
/// (2025)[^8], as well as to calculate the energy and PAC contributions of the alcohol content.
#[doc = include_str!("../../docs/references/index/8.md")]
#[derive(Iterable, PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Alcohol {
    /// Alcohol content by weight, in grams of alcohol per 100g of total ingredient/mix
    pub by_weight: f64,
}

f64_fields! {
    Alcohol {
        by_weight,
    }
}

impl Alcohol {
    /// Creates a new `Alcohol` struct with the specified alcohol content by volume (ABV)
    #[must_use]
    pub fn from_abv(abv: f64) -> Self {
        Self {
            by_weight: constants::density::abv_to_abw(abv),
        }
    }

    /// Calculates the total energy contribution of the alcohol content, in kcal per 100g of mix
    #[must_use]
    pub fn energy(&self) -> f64 {
        self.by_weight * constants::energy::ALCOHOL
    }

    /// Converts the alcohol content from percentage by weight to percentage by volume (ABV)
    #[must_use]
    pub fn to_abv(&self) -> f64 {
        constants::density::abw_to_abv(self.by_weight)
    }

    /// Calculates the PAC contribution of the alcohol content, in terms of sucrose equivalence
    #[must_use]
    pub fn to_pac(&self) -> f64 {
        self.by_weight * constants::pac::ALCOHOL / 100.0
    }
}

impl Validate for Alcohol {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&self.to_array())?;
        verify_is_within_100_percent(self.by_weight)?;
        Ok(())
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use super::*;
    use crate::{composition::ScaleComponents, error::Error};

    #[test]
    fn alcohol_field_count() {
        assert_eq!(Alcohol::new().iter().count(), 1);
    }

    #[test]
    fn alcohol_empty() {
        let alcohol = Alcohol::empty();
        assert_eq!(alcohol, Alcohol::new());
        assert_eq!(alcohol, Alcohol::default());

        assert_eq!(alcohol.by_weight, 0.0);
        assert_eq!(alcohol.to_abv(), 0.0);
        assert_eq!(alcohol.energy(), 0.0);
        assert_eq!(alcohol.to_pac(), 0.0);
    }

    #[test]
    fn alcohol_by_weight() {
        let alcohol = Alcohol::new().by_weight(5.0);
        assert_eq!(alcohol.by_weight, 5.0);
        assert_eq_6dp!(alcohol.to_abv(), 6.267_135);
        assert_eq!(alcohol.energy(), 34.65);
        assert_eq!(alcohol.to_pac(), 37.15);
    }

    #[test]
    fn alcohol_from_abv() {
        let alcohol = Alcohol::from_abv(5.0);
        assert_eq_6dp!(alcohol.by_weight, 3.982_330);
        assert_eq_flt!(alcohol.to_abv(), 5.0);
        assert_eq_6dp!(alcohol.energy(), 27.597_549);
        assert_eq_6dp!(alcohol.to_pac(), 29.588_714);
    }

    #[test]
    fn alcohol_scale() {
        let alcohol = Alcohol::new().by_weight(5.0);
        let scaled = alcohol.scale(0.5);
        assert_eq!(scaled.by_weight, 2.5);
    }

    #[test]
    fn alcohol_add() {
        let a = Alcohol::new().by_weight(5.0);
        let b = Alcohol::new().by_weight(3.0);
        assert_eq!(a.add(&b).by_weight, 8.0);
    }

    #[test]
    fn alcohol_abs_diff_eq() {
        let a = Alcohol::new().by_weight(5.0);
        let b = Alcohol::new().by_weight(5.0);
        let c = Alcohol::new().by_weight(5.0 + 1e-10);
        assert_abs_diff_eq!(a, b);
        assert_abs_diff_ne!(a, c);
    }

    // --- Validate ---

    #[test]
    fn validate_ok() {
        assert_true!(Alcohol::empty().validate().is_ok());
        assert_true!(Alcohol::new().by_weight(0.0).validate().is_ok());
        assert_true!(Alcohol::new().by_weight(50.0).validate().is_ok());
        assert_true!(Alcohol::new().by_weight(100.0).validate().is_ok());
    }

    #[test]
    fn validate_err_for_negative() {
        assert!(matches!(Alcohol::new().by_weight(-1.0).validate(), Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn validate_err_for_above_100() {
        assert!(matches!(Alcohol::new().by_weight(101.0).validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let alcohol = Alcohol::new().by_weight(5.0);
        let result = alcohol.validate_into();
        assert_true!(result.is_ok());
        assert_eq!(result.unwrap().by_weight, 5.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert_true!(Alcohol::new().by_weight(-1.0).validate_into().is_err());
    }
}
