//! [`Stabilizers`] struct and related functionality, independently tracking stabilizer components
//! of an ingredient or mix, which have an important effect on ice cream properties

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::{Texture, util::f64_breakdown},
    constants::stabilization::{
        STABILIZER_STRENGTH_CARBOXYMETHYL_CELLULOSE, STABILIZER_STRENGTH_CARRAGEENANS, STABILIZER_STRENGTH_CORNSTARCH,
        STABILIZER_STRENGTH_GELATIN, STABILIZER_STRENGTH_GUAR_GUM, STABILIZER_STRENGTH_LOCUST_BEAN_GUM,
        STABILIZER_STRENGTH_PECTIN, STABILIZER_STRENGTH_PROPYLENE_GLYCOL_ESTERS, STABILIZER_STRENGTH_SODIUM_ALGINATE,
        STABILIZER_STRENGTH_TAPIOCA_STARCH, STABILIZER_STRENGTH_TARA_GUM, STABILIZER_STRENGTH_XANTHAN_GUM,
    },
    error::{Error, Result},
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

#[cfg(doc)]
use crate::composition::Solids;

/// Stabilizer components breakdown of an ingredient or mix
///
/// Stabilizer components are already accounted for in [`Solids`], but they are also tracked here
/// with a more detailed breakdown, as they have a significant effect on ice cream properties, even
/// in miniscule amounts. These components do not meaningfully contribute to the other macro
/// properties of a mix, e.g. energy, [POD](crate::docs#pod), [PAC](crate::docs#pac-afp-fpdf-se),
/// etc. Any such minor contributions are accounted for in the solids breakdown.
///
/// **Note**: This struct only tracks added stabilizers, i.e. it does not attempt to track the
/// stabilizing contributions of other components such as sugars, milk proteins, egg proteins, etc.
/// Their respective [`specs`](crate::specs) are responsible for correctly populating [`Texture`].
///
/// See the [stabilizers documentation](crate::docs#stabilizers) for more information on the role of
/// stabilizers in ice cream, and the different types and their effects on ice cream properties.
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct Stabilizers {
    /// Cornstarch, a polysaccharide derived from corn, is a common and widely available stabilizer
    ///
    /// See the [cornstarch documentation](crate::docs#cornstarch) for more information.
    pub cornstarch: f64,
    /// Tapioca starch, a polysaccharide derived from cassava root, is a common stabilizer
    ///
    /// See the [tapioca starch documentation](crate::docs#tapioca-starch) for more information.
    pub tapioca_starch: f64,
    /// Pectin is a polysaccharide derived from the cell wall of plants, particularly citrus fruits
    ///
    /// See the [pectin documentation](crate::docs#pectin) for more information.
    pub pectin: f64,
    /// Gelatin, a protein derived from collagen, is one of the oldest non-egg stabilizers
    ///
    /// See the [gelatin documentation](crate::docs#gelatin) for more information.
    pub gelatin: f64,
    /// Locust Bean Gum (LBG), also known as Carob Bean Gum, is a very common gum stabilizer
    ///
    /// See the [locust bean gum documentation](crate::docs#locust-bean-gum) for more information.
    pub locust_bean_gum: f64,
    /// Guar Gum is a common gum stabilizer, often used in combination with Locust Bean Gum
    ///
    /// See the [guar gum documentation](crate::docs#guar-gum) for more information.
    pub guar_gum: f64,
    /// Carrageenans are a family of polysaccharides commonly used as stabilizers
    ///
    /// See the [carrageenans documentation](crate::docs#carrageenans) for more information.
    pub carrageenans: f64,
    /// Carboxymethyl Cellulose (CMC) is a stabilizer derived from purified cellulose
    ///
    /// See the [carboxymethyl cellulose documentation](crate::docs#carboxymethyl-cellulose) for
    /// more information.
    pub carboxymethyl_cellulose: f64,
    /// Xanthan Gum is a polysaccharide produced by bacterial action, and is a common stabilizer
    ///
    /// See the [xanthan gum documentation](crate::docs#xanthan-gum) for more information.
    pub xanthan_gum: f64,
    /// Sodium Alginate is a polysaccharide derived from brown algae, and is a common stabilizer
    ///
    /// See the [sodium alginate documentation](crate::docs#sodium-alginate) for more information.
    pub sodium_alginate: f64,
    /// Tara Gum is a polysaccharide that has recently become available as an ice cream stabilizer
    ///
    /// See the [tara gum documentation](crate::docs#tara-gum) for more information.
    pub tara_gum: f64,
    /// Propylene glycol esters, whose monostearate (PGMS) inhibits ice recrystallization
    ///
    /// See the [propylene glycol esters
    /// documentation](crate::docs#propylene-glycol-esters) for more information.
    pub propylene_glycol_esters: f64,
    /// Other unspecified stabilizers, which require the `strength` parameter to be provided in
    /// order to calculate the contribution to texture; see [`to_texture`](Self::to_texture).
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Other stabilizers")))]
    pub other: f64,
}

f64_breakdown! {
    Stabilizers {
        cornstarch,
        tapioca_starch,
        pectin,
        gelatin,
        locust_bean_gum,
        guar_gum,
        carrageenans,
        carboxymethyl_cellulose,
        xanthan_gum,
        sodium_alginate,
        tara_gum,
        propylene_glycol_esters,
        other,
    }
}

impl Stabilizers {
    /// Relative strength of each stabilizer component, for [`to_texture`](Self::to_texture)
    ///
    /// [`other`](field@Self::other) has none: `to_texture` takes its strength as a parameter.
    const STRENGTHS: Self = Self {
        cornstarch: STABILIZER_STRENGTH_CORNSTARCH,
        tapioca_starch: STABILIZER_STRENGTH_TAPIOCA_STARCH,
        pectin: STABILIZER_STRENGTH_PECTIN,
        gelatin: STABILIZER_STRENGTH_GELATIN,
        locust_bean_gum: STABILIZER_STRENGTH_LOCUST_BEAN_GUM,
        guar_gum: STABILIZER_STRENGTH_GUAR_GUM,
        carrageenans: STABILIZER_STRENGTH_CARRAGEENANS,
        carboxymethyl_cellulose: STABILIZER_STRENGTH_CARBOXYMETHYL_CELLULOSE,
        xanthan_gum: STABILIZER_STRENGTH_XANTHAN_GUM,
        sodium_alginate: STABILIZER_STRENGTH_SODIUM_ALGINATE,
        tara_gum: STABILIZER_STRENGTH_TARA_GUM,
        propylene_glycol_esters: STABILIZER_STRENGTH_PROPYLENE_GLYCOL_ESTERS,
        other: 0.0,
    };

    /// Converts the stabilizer breakdown into a contribution to the [`Texture`] of the composition,
    /// based on the relative strength of the constituent stabilizer components.
    ///
    /// # Errors
    ///
    /// Returns an [`Error::InvalidSpec`] if the strength of the stabilizer cannot be determined,
    /// which can happen if there are unspecified stabilizer components (i.e. if field
    /// [`other`](field@Self::other) is populated but the `strength` parameter is not provided).
    pub fn to_texture(&self, strength: Option<f64>) -> Result<Texture> {
        if self.other > 0.0 && strength.is_none() {
            return Err(Error::InvalidSpec("Strength must be provided if 'other' stabilizers are specified".into()));
        }

        Ok(Texture::new().stabilization(strength.unwrap_or_else(|| self.dot(&Self::STRENGTHS) / 100.0)))
    }
}

impl Validate for Stabilizers {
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
    fn stabilizers_field_count() {
        assert_eq!(Stabilizers::FIELD_COUNT, 13);
    }

    #[test]
    fn stabilizers_no_fields_missed() {
        assert_eq!(field_modifiers(Stabilizers::to_array, Stabilizers::from_array).count(), Stabilizers::FIELD_COUNT);
    }

    #[test]
    fn stabilizers_empty() {
        let m = Stabilizers::empty();
        assert_eq!(m, Stabilizers::new());
        assert_eq!(m, Stabilizers::default());

        assert_f64_fields_eq_zero(&m.to_array());

        assert_eq!(m.cornstarch, 0.0);
        assert_eq!(m.tapioca_starch, 0.0);
        assert_eq!(m.pectin, 0.0);
        assert_eq!(m.gelatin, 0.0);
        assert_eq!(m.locust_bean_gum, 0.0);
        assert_eq!(m.guar_gum, 0.0);
        assert_eq!(m.carrageenans, 0.0);
        assert_eq!(m.carboxymethyl_cellulose, 0.0);
        assert_eq!(m.xanthan_gum, 0.0);
        assert_eq!(m.sodium_alginate, 0.0);
        assert_eq!(m.tara_gum, 0.0);
        assert_eq!(m.propylene_glycol_esters, 0.0);
        assert_eq!(m.other, 0.0);
    }

    #[test]
    fn stabilizers_field_update_methods() {
        let m = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        assert_f64_fields_ne_zero(&m.to_array());

        assert_eq!(m.cornstarch, 3.0);
        assert_eq!(m.tapioca_starch, 4.0);
        assert_eq!(m.pectin, 5.0);
        assert_eq!(m.gelatin, 6.0);
        assert_eq!(m.locust_bean_gum, 7.0);
        assert_eq!(m.guar_gum, 8.0);
        assert_eq!(m.carrageenans, 9.0);
        assert_eq!(m.carboxymethyl_cellulose, 10.0);
        assert_eq!(m.xanthan_gum, 11.0);
        assert_eq!(m.sodium_alginate, 12.0);
        assert_eq!(m.tara_gum, 13.0);
        assert_eq!(m.propylene_glycol_esters, 14.0);
        assert_eq!(m.other, 15.0);
    }

    #[test]
    fn stabilizers_scale() {
        let m = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        assert_f64_fields_ne_zero(&m.to_array());

        let scaled = m.scale(0.5);
        assert_eq!(scaled.cornstarch, 1.5);
        assert_eq!(scaled.tapioca_starch, 2.0);
        assert_eq!(scaled.pectin, 2.5);
        assert_eq!(scaled.gelatin, 3.0);
        assert_eq!(scaled.locust_bean_gum, 3.5);
        assert_eq!(scaled.guar_gum, 4.0);
        assert_eq!(scaled.carrageenans, 4.5);
        assert_eq!(scaled.carboxymethyl_cellulose, 5.0);
        assert_eq!(scaled.xanthan_gum, 5.5);
        assert_eq!(scaled.sodium_alginate, 6.0);
        assert_eq!(scaled.tara_gum, 6.5);
        assert_eq!(scaled.propylene_glycol_esters, 7.0);
        assert_eq!(scaled.other, 7.5);
    }

    #[test]
    fn stabilizers_add() {
        let a = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        let b = Stabilizers::new()
            .cornstarch(3.5)
            .tapioca_starch(4.5)
            .pectin(5.5)
            .gelatin(6.5)
            .locust_bean_gum(7.5)
            .guar_gum(8.5)
            .carrageenans(9.5)
            .carboxymethyl_cellulose(10.5)
            .xanthan_gum(11.5)
            .sodium_alginate(12.5)
            .tara_gum(13.5)
            .propylene_glycol_esters(14.5)
            .other(15.5);

        assert_f64_fields_ne_zero(&a.to_array());
        assert_f64_fields_ne_zero(&b.to_array());

        let sum = a.add(&b);
        assert_eq!(sum.cornstarch, 6.5);
        assert_eq!(sum.tapioca_starch, 8.5);
        assert_eq!(sum.pectin, 10.5);
        assert_eq!(sum.gelatin, 12.5);
        assert_eq!(sum.locust_bean_gum, 14.5);
        assert_eq!(sum.guar_gum, 16.5);
        assert_eq!(sum.carrageenans, 18.5);
        assert_eq!(sum.carboxymethyl_cellulose, 20.5);
        assert_eq!(sum.xanthan_gum, 22.5);
        assert_eq!(sum.sodium_alginate, 24.5);
        assert_eq!(sum.tara_gum, 26.5);
        assert_eq!(sum.propylene_glycol_esters, 28.5);
        assert_eq!(sum.other, 30.5);
        assert_f64_fields_ne_zero(&sum.to_array());
    }

    #[test]
    fn stabilizers_abs_diff_eq() {
        let a = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_f64_fields_ne_zero(&v.to_array());
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in field_modifiers(Stabilizers::to_array, Stabilizers::from_array) {
            assert_abs_diff_eq!(a, c);
            field_modifier(&mut c, 1e-10);
            assert_abs_diff_ne!(a, c);
            field_modifier(&mut c, -1e-10);
            assert_abs_diff_eq!(a, c);
        }
    }

    #[test]
    fn stabilizers_to_array() {
        assert_eq!(Stabilizers::FIELD_COUNT, 13);
        assert_eq!(Stabilizers::empty().to_array(), [0.0; 13]);

        let m = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        assert_f64_fields_ne_zero(&m.to_array());

        assert_eq!(m.to_array(), [3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0]);
        assert_eq!(Stabilizers::from_array(m.to_array()), m);
    }

    #[test]
    fn stabilizers_dot() {
        let a = Stabilizers::new()
            .cornstarch(3.0)
            .tapioca_starch(4.0)
            .pectin(5.0)
            .gelatin(6.0)
            .locust_bean_gum(7.0)
            .guar_gum(8.0)
            .carrageenans(9.0)
            .carboxymethyl_cellulose(10.0)
            .xanthan_gum(11.0)
            .sodium_alginate(12.0)
            .tara_gum(13.0)
            .propylene_glycol_esters(14.0)
            .other(15.0);
        assert_f64_fields_ne_zero(&a.to_array());

        // `a`'s values in field order, each weighted alone
        let values = [3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0];
        for (field_modifier, value) in field_modifiers(Stabilizers::to_array, Stabilizers::from_array).zip(values) {
            let mut weights = Stabilizers::empty();
            field_modifier(&mut weights, 2.0);
            assert_eq!(a.dot(&weights), 2.0 * value);
            assert_eq!(weights.dot(&a), 2.0 * value);
        }

        let mut ones = Stabilizers::empty();
        for field_modifier in field_modifiers(Stabilizers::to_array, Stabilizers::from_array) {
            field_modifier(&mut ones, 1.0);
        }
        assert_eq_flt!(a.dot(&ones), a.total());
    }

    #[test]
    fn stabilizers_to_texture() {
        let strengths = [
            STABILIZER_STRENGTH_CORNSTARCH,
            STABILIZER_STRENGTH_TAPIOCA_STARCH,
            STABILIZER_STRENGTH_PECTIN,
            STABILIZER_STRENGTH_GELATIN,
            STABILIZER_STRENGTH_LOCUST_BEAN_GUM,
            STABILIZER_STRENGTH_GUAR_GUM,
            STABILIZER_STRENGTH_CARRAGEENANS,
            STABILIZER_STRENGTH_CARBOXYMETHYL_CELLULOSE,
            STABILIZER_STRENGTH_XANTHAN_GUM,
            STABILIZER_STRENGTH_SODIUM_ALGINATE,
            STABILIZER_STRENGTH_TARA_GUM,
            STABILIZER_STRENGTH_PROPYLENE_GLYCOL_ESTERS,
        ];

        // Every field but `other`, which takes its strength as a parameter
        assert_eq!(strengths.len(), Stabilizers::FIELD_COUNT - 1);

        let modifiers = field_modifiers(Stabilizers::to_array, Stabilizers::from_array);
        for (field_modifier, strength) in modifiers.zip(strengths) {
            let mut stabilizers = Stabilizers::empty();
            field_modifier(&mut stabilizers, 0.5);
            assert_eq_flt!(stabilizers.to_texture(None).unwrap().stabilization, 0.5 * strength / 100.0);
        }
    }

    #[test]
    fn stabilizers_to_texture_other() {
        let stabilizers = Stabilizers::new().cornstarch(0.5).other(0.2);
        assert!(matches!(stabilizers.to_texture(None), Err(Error::InvalidSpec(_))));
        assert_eq!(stabilizers.to_texture(Some(1.5)).unwrap().stabilization, 1.5);
    }

    // --- Validate ---

    #[test]
    fn validate_ok_for_empty() {
        assert!(Stabilizers::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        assert!(
            Stabilizers::new()
                .cornstarch(0.5)
                .gelatin(0.3)
                .locust_bean_gum(0.2)
                .validate()
                .is_ok()
        );
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in field_modifiers(Stabilizers::to_array, Stabilizers::from_array) {
            let mut stabilizers = Stabilizers::empty();
            field_modifier(&mut stabilizers, -1.0);
            assert!(matches!(stabilizers.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let stabilizers = Stabilizers::new().cornstarch(1.0).gelatin(0.5);
        let result = stabilizers.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().cornstarch, 1.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Stabilizers::new().cornstarch(-1.0).validate_into().is_err());
    }
}
