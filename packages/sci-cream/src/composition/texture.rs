//! [`Texture`] struct and related functionality, estimating and tracking the overall texture
//! properties of an ice cream based on contributions from components, e.g. stabilizer content, etc.

use serde::{Deserialize, Serialize};

use crate::{
    composition::util::f64_fields,
    error::Result,
    validate::{Validate, verify_are_positive},
};

#[cfg(doc)]
use crate::{
    composition::{Emulsifiers, Stabilizers},
    specs::{EmulsifierSpec, StabilizerSpec},
};

/// Texture properties of an ingredient or mix, representing the overall contributions from various
/// components, e.g. stabilizers, emulsifiers, fats, etc. to various aspects of ice cream texture
///
/// This struct attempts to capture estimations of various aspects of the overall texture properties
/// of an ingredient or mix, resulting from the contributions of various components. For example,
/// control of ice crystal formation and size is a key aspect of ice cream texture, and influenced
/// by various components, e.g. sugars, proteins, and stabilizer ingredients specialized for this
/// purpose, e.g. gums, gelatin, etc. Creaminess is another key aspect of ice cream texture, and
/// influenced by components such as fats, emulsifiers, some fibers like inulin, etc.
///
/// These properties are usually not directly measurable or necessarily precisely defined, but they
/// are still useful for tracking and estimating the overall texture properties of a mix, and for
/// understanding the contributions of various components to these properties.
///
/// This is an area of ongoing development and refinement, and so the specific properties tracked
/// here, as well as the methods for estimating them from components, are subject to change as more
/// research and experimentation is done in this area.
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Texture {
    /// Estimation of "stabilization" effects, e.g. ice crystal control, viscosity, etc., based on
    /// contributions from various components, e.g. stabilizer ingredients, sugars, proteins, etc.
    ///
    /// See [`StabilizerSpec`] and [`Stabilizers`] for more details on stabilizer ingredients, the
    /// strength of their stabilizing effects, and how they contribute to this property.
    //
    // @todo Need to figure out how to also account for contributions from other components, e.g.
    // sugars, proteins, etc. Look into hygroscopicity as a possible proxy for the stabilizing
    // effects of sugars and polyols.
    pub stabilization: f64,
    /// Estimation of "emulsification" effects from proteins and emulsifier ingredients, e.g.
    /// lecithin, mono- and diglycerides, etc., which contribute to creaminess and smoothness
    ///
    /// See [`EmulsifierSpec`] and [`Emulsifiers`] for more details on emulsifier ingredients, the
    /// strength of their emulsifying effects, and how they contribute to this property.
    //
    // @todo Need to figure out how to also account for contributions from other components,
    // primarily milk proteins, which are a major source of emulsification in ice cream.
    pub emulsification: f64,
}

f64_fields! {
    Texture {
        stabilization,
        emulsification,
    }
}

impl Validate for Texture {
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

    use crate::tests::util::{assert_f64_fields_eq_zero, assert_f64_fields_ne_zero, field_modifiers};

    use super::*;
    use crate::{composition::ScaleComponents, error::Error};

    #[test]
    fn texture_field_count() {
        assert_eq!(Texture::FIELD_COUNT, 2);
    }

    #[test]
    fn texture_no_fields_missed() {
        assert_eq!(field_modifiers(Texture::to_array, Texture::from_array).count(), Texture::FIELD_COUNT);
    }

    #[test]
    fn texture_empty() {
        let m = Texture::empty();
        assert_eq!(m, Texture::new());
        assert_eq!(m, Texture::default());

        assert_f64_fields_eq_zero(&m.to_array());

        assert_eq!(m.stabilization, 0.0);
        assert_eq!(m.emulsification, 0.0);
    }

    #[test]
    fn texture_field_update_methods() {
        let m = Texture::new().stabilization(1.0).emulsification(2.0);
        assert_f64_fields_ne_zero(&m.to_array());

        assert_eq!(m.stabilization, 1.0);
        assert_eq!(m.emulsification, 2.0);
    }

    #[test]
    fn texture_scale() {
        let m = Texture::new().stabilization(4.0).emulsification(2.0);
        assert_f64_fields_ne_zero(&m.to_array());

        let scaled = m.scale(0.5);
        assert_eq!(scaled.stabilization, 2.0);
        assert_eq!(scaled.emulsification, 1.0);
    }

    #[test]
    fn texture_add() {
        let a = Texture::new().stabilization(4.0).emulsification(2.0);
        let b = Texture::new().stabilization(2.0).emulsification(3.0);
        assert_f64_fields_ne_zero(&a.to_array());
        assert_f64_fields_ne_zero(&b.to_array());

        let sum = a.add(&b);
        assert_eq!(sum.stabilization, 6.0);
        assert_eq!(sum.emulsification, 5.0);
        assert_f64_fields_ne_zero(&sum.to_array());
    }

    #[test]
    fn texture_abs_diff_eq() {
        let a = Texture::new().stabilization(4.0).emulsification(1.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(Texture::to_array, Texture::from_array) {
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
        assert!(Texture::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(Texture::new().stabilization(1.0).emulsification(0.5).validate().is_ok());
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(Texture::to_array, Texture::from_array) {
            let mut texture = Texture::empty();
            field_modifier(&mut texture, -1.0);
            assert!(matches!(texture.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let texture = Texture::new().stabilization(1.0).emulsification(0.5);
        let result = texture.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap(), texture);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Texture::new().stabilization(-1.0).validate_into().is_err());
    }
}
