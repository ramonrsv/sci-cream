//! [`EggSolids`], the breakdown of egg solids by the part of the egg they come from.

use approx::AbsDiffEq;
use serde::{Deserialize, Serialize};
use struct_iterable::Iterable;

use crate::{
    composition::{ScaleComponents, SimpleSolids, SolidsBreakdown, field_update::field_update_methods},
    error::Result,
    validate::{Validate, verify_is_within_100_percent},
};

#[cfg(doc)]
use crate::composition::{CompKey, Solids};

/// Breakdown of egg solids by egg part, egg white (albumen) and egg yolk, each a [`SimpleSolids`]
///
/// The parts differ markedly: the yolk holds all the fat and the emulsifying lecithin, and the
/// white is mostly protein, with functional properties that significantly differ from those of yolk
/// proteins. So each part carries its own breakdown; [`all`](Self::all) sums them. Note `EggSolids`
/// shadows [`CompKey::EggSolids`] under a `use CompKey::*` plus `use composition::*` dual glob;
/// qualify the key (`CompKey::EggSolids`) to disambiguate.
#[derive(Iterable, PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct EggSolids {
    /// Solids from egg whites (albumen), read as [`CompKey::WhiteSolids`]
    pub white: SimpleSolids,
    /// Solids from egg yolks, read as [`CompKey::YolkSolids`]
    pub yolk: SimpleSolids,
}

impl EggSolids {
    /// Creates an empty [`EggSolids`] with both parts set to [`SolidsBreakdown::empty()`]
    #[must_use]
    pub const fn empty() -> Self {
        Self {
            white: SolidsBreakdown::empty(),
            yolk: SolidsBreakdown::empty(),
        }
    }

    /// Creates a new empty `EggSolids`, forwards to [`empty`](Self::empty)
    #[must_use]
    pub const fn new() -> Self {
        Self::empty()
    }

    field_update_methods! {
        white: SimpleSolids,
        yolk: SimpleSolids,
    }

    /// Total egg solids, white plus yolk
    #[must_use]
    pub fn total(&self) -> f64 {
        self.white.total() + self.yolk.total()
    }

    /// Overall breakdown of the egg solids, the sum of both parts, as used by [`Solids::all`]
    #[must_use]
    pub fn all(&self) -> SimpleSolids {
        self.white.add(&self.yolk)
    }
}

impl Validate for EggSolids {
    fn validate(&self) -> Result<()> {
        self.white.validate()?;
        self.yolk.validate()?;
        verify_is_within_100_percent(self.total())?;
        Ok(())
    }
}

impl ScaleComponents for EggSolids {
    fn scale(&self, factor: f64) -> Self {
        Self {
            white: self.white.scale(factor),
            yolk: self.yolk.scale(factor),
        }
    }

    fn add(&self, other: &Self) -> Self {
        Self {
            white: self.white.add(&other.white),
            yolk: self.yolk.add(&other.yolk),
        }
    }
}

impl AbsDiffEq for EggSolids {
    type Epsilon = f64;

    fn default_epsilon() -> Self::Epsilon {
        f64::default_epsilon()
    }

    fn abs_diff_eq(&self, other: &Self, epsilon: Self::Epsilon) -> bool {
        self.white.abs_diff_eq(&other.white, epsilon) && self.yolk.abs_diff_eq(&other.yolk, epsilon)
    }
}

impl Default for EggSolids {
    fn default() -> Self {
        Self::empty()
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use super::*;
    use crate::{
        composition::{Fats, SimpleProteins},
        error::Error,
    };

    const FIELD_MODIFIERS: [fn(&mut EggSolids, f64); 2] = [|e, v| e.white.others += v, |e, v| e.yolk.fats.total += v];

    fn white(protein: f64) -> SimpleSolids {
        SimpleSolids::new().proteins(SimpleProteins::from_total(protein))
    }

    fn yolk(fat: f64) -> SimpleSolids {
        SimpleSolids::new().fats(Fats::new().total(fat))
    }

    #[test]
    fn egg_solids_field_count() {
        assert_eq!(EggSolids::new().iter().count(), 2);
    }

    #[test]
    fn egg_solids_no_fields_missed() {
        assert_eq!(EggSolids::new().iter().count(), FIELD_MODIFIERS.len());
    }

    #[test]
    fn egg_solids_empty_and_default() {
        let e = EggSolids::empty();
        assert_eq!(e, EggSolids::new());
        assert_eq!(e, EggSolids::default());
        assert_eq!(e.total(), 0.0);
        assert_eq!(e.all(), SolidsBreakdown::empty());
    }

    #[test]
    fn egg_solids_field_update_total_and_all() {
        let e = EggSolids::new().white(white(1.0)).yolk(yolk(2.0));
        assert_eq!(e.white, white(1.0));
        assert_eq!(e.yolk, yolk(2.0));
        assert_eq!(e.total(), 3.0);

        let all = e.all();
        assert_eq!(all.proteins.total, 1.0);
        assert_eq!(all.fats.total, 2.0);
        assert_eq!(all.total(), e.total());
    }

    #[test]
    fn egg_solids_scale_and_add() {
        let e = EggSolids::new().white(white(1.0)).yolk(yolk(2.0));
        assert_eq!(e.scale(0.5), EggSolids::new().white(white(0.5)).yolk(yolk(1.0)));
        let sum = e.add(&EggSolids::new().white(white(1.0)).yolk(yolk(1.0)));
        assert_eq!(sum, EggSolids::new().white(white(2.0)).yolk(yolk(3.0)));
    }

    #[test]
    fn egg_solids_abs_diff_eq() {
        let a = EggSolids::new().white(white(1.0).others(1.0)).yolk(yolk(2.0));
        let mut c = a;
        assert_abs_diff_eq!(a, c);

        for field_modifier in FIELD_MODIFIERS {
            field_modifier(&mut c, 1e-10);
            assert_abs_diff_ne!(a, c);
            field_modifier(&mut c, -1e-10);
            assert_abs_diff_eq!(a, c);
        }
    }

    #[test]
    fn egg_solids_validate() {
        assert!(EggSolids::new().white(white(1.0)).yolk(yolk(2.0)).validate().is_ok());

        for field_modifier in FIELD_MODIFIERS {
            let mut e = EggSolids::empty();
            field_modifier(&mut e, -1.0);
            assert!(matches!(e.validate(), Err(Error::CompositionNotPositive(_))));
        }

        assert!(matches!(
            EggSolids::new().white(white(60.0)).yolk(yolk(41.0)).validate(),
            Err(Error::CompositionNotWithin100Percent(_))
        ));
    }
}
