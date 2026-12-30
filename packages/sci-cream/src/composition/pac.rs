//! [`PAC`] and associated functionality to represent the overall [PAC](crate::docs#pac-afp-fpdf-se)
//! of an ingredient or mix, and the breakdown of contributions by key ingredient categories

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::util::f64_fields,
    error::Result,
    validate::{Validate, verify_are_positive},
};

/// Overall [PAC](crate::docs#pac-afp-fpdf-se) and contributions by key ingredient categories
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct PAC {
    /// Contribution of sugars to the overall PAC
    pub sugars: f64,
    /// Contribution of salt to the overall PAC
    pub salt: f64,
    /// Contribution of milk solids non-fat (MSNF) and whey solids (WS) salts to the overall PAC
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Milk salts")))]
    pub msnf_ws_salts: f64,
    /// Contribution of alcohol to the overall PAC
    pub alcohol: f64,
    /// [Hardness Factor (HF)](crate::docs#corvitto-method-hardness-factor) of the ingredient or mix
    pub hardness_factor: f64,
}

f64_fields! {
    PAC {
        sugars,
        salt,
        msnf_ws_salts,
        alcohol,
        hardness_factor,
    }
}

impl PAC {
    /// Calculates the total PAC contributions from all sources, excluding hardness factor
    #[must_use]
    pub fn total(&self) -> f64 {
        let Self {
            sugars,
            salt,
            msnf_ws_salts,
            alcohol,
            hardness_factor: _,
        } = *self;

        sugars + salt + msnf_ws_salts + alcohol
    }

    /// Calculates the total PAC contributions from all sources, subtracting hardness factor
    ///
    /// **Warning**: This value can go negative if the hardness factor exceeds the total PAC.
    #[must_use]
    pub fn net_total(&self) -> f64 {
        self.total() - self.hardness_factor
    }
}

impl Validate for PAC {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&self.to_array())?;
        Ok(())
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::{
        assets::*,
        util::{assert_f64_fields_eq_zero, assert_f64_fields_ne_zero},
    };

    use crate::tests::util::field_modifiers;

    use super::*;
    use crate::{composition::ScaleComponents, error::Error};

    #[test]
    fn pac_field_count() {
        assert_eq!(PAC::FIELD_COUNT, 5);
    }

    #[test]
    fn pac_no_fields_missed() {
        assert_eq!(field_modifiers(PAC::to_array, PAC::from_array).count(), PAC::FIELD_COUNT);
    }

    #[test]
    fn pac_empty() {
        let p = PAC::empty();
        assert_eq!(p, PAC::new());
        assert_eq!(p, PAC::default());

        assert_f64_fields_eq_zero(&p.to_array());

        assert_eq!(p.sugars, 0.0);
        assert_eq!(p.salt, 0.0);
        assert_eq!(p.msnf_ws_salts, 0.0);
        assert_eq!(p.alcohol, 0.0);
        assert_eq!(p.hardness_factor, 0.0);
        assert_eq!(p.total(), 0.0);
    }

    #[test]
    fn pac_field_update_methods() {
        let p = PAC::new()
            .sugars(1.0)
            .salt(2.0)
            .msnf_ws_salts(3.0)
            .alcohol(4.0)
            .hardness_factor(5.0);

        assert_f64_fields_ne_zero(&p.to_array());

        assert_eq!(p.sugars, 1.0);
        assert_eq!(p.salt, 2.0);
        assert_eq!(p.msnf_ws_salts, 3.0);
        assert_eq!(p.alcohol, 4.0);
        assert_eq!(p.hardness_factor, 5.0);
    }

    #[test]
    fn pac_total() {
        let p = PAC::new().sugars(1.0).salt(2.0).msnf_ws_salts(3.0).alcohol(4.0);
        assert_eq!(p.total(), 10.0);
    }

    #[test]
    fn pac_total_excludes_hardness_factor() {
        // hardness_factor is intentionally excluded from total()
        let p = PAC::new()
            .sugars(1.0)
            .salt(2.0)
            .msnf_ws_salts(3.0)
            .alcohol(4.0)
            .hardness_factor(100.0);

        assert_f64_fields_ne_zero(&p.to_array());
        assert_eq!(p.total(), 10.0);
    }

    #[test]
    fn pac_2_percent_milk() {
        let pac = COMP_2_MILK.pac;
        assert_eq!(pac.sugars, 4.8069);
        assert_eq!(pac.salt, 0.0);
        assert_eq!(pac.msnf_ws_salts, 3.2405);
        assert_eq!(pac.alcohol, 0.0);
        assert_eq!(pac.total(), 8.0474);
    }

    #[test]
    fn pac_scale() {
        let p = PAC::new()
            .sugars(4.0)
            .salt(2.0)
            .msnf_ws_salts(2.0)
            .alcohol(2.0)
            .hardness_factor(10.0);
        assert_eq!(p.total(), 10.0);

        let scaled = p.scale(0.5);
        assert_eq!(scaled.sugars, 2.0);
        assert_eq!(scaled.salt, 1.0);
        assert_eq!(scaled.msnf_ws_salts, 1.0);
        assert_eq!(scaled.alcohol, 1.0);
        assert_eq!(scaled.hardness_factor, 5.0);
        assert_eq!(scaled.total(), 5.0);
    }

    #[test]
    fn pac_add() {
        let a = PAC::new()
            .sugars(4.0)
            .salt(1.0)
            .msnf_ws_salts(2.0)
            .alcohol(1.0)
            .hardness_factor(3.0);
        let b = PAC::new()
            .sugars(2.0)
            .salt(3.0)
            .msnf_ws_salts(1.0)
            .alcohol(0.5)
            .hardness_factor(1.0);
        assert_eq!(a.total(), 8.0);
        assert_eq!(b.total(), 6.5);

        assert_f64_fields_ne_zero(&a.to_array());
        assert_f64_fields_ne_zero(&b.to_array());

        let sum = a.add(&b);
        assert_eq!(sum.sugars, 6.0);
        assert_eq!(sum.salt, 4.0);
        assert_eq!(sum.msnf_ws_salts, 3.0);
        assert_eq!(sum.alcohol, 1.5);
        assert_eq!(sum.hardness_factor, 4.0);
        assert_eq!(sum.total(), a.total() + b.total());
        assert_eq!(sum.total(), 14.5);
        assert_f64_fields_ne_zero(&sum.to_array());
    }

    #[test]
    fn pac_abs_diff_eq() {
        let a = PAC::new()
            .sugars(4.0)
            .salt(1.0)
            .msnf_ws_salts(2.0)
            .alcohol(1.0)
            .hardness_factor(3.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(PAC::to_array, PAC::from_array) {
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
        assert!(PAC::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(
            PAC::new()
                .sugars(4.0)
                .salt(1.0)
                .msnf_ws_salts(2.0)
                .alcohol(1.0)
                .hardness_factor(3.0)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(PAC::to_array, PAC::from_array) {
            let mut pac = PAC::empty();
            field_modifier(&mut pac, -1.0);
            assert!(matches!(pac.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let pac = PAC::new().sugars(4.0).salt(1.0);
        let result = pac.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().sugars, 4.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(PAC::new().sugars(-1.0).validate_into().is_err());
    }
}
