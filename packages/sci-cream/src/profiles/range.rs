//! [`PropRange`], a key's acceptable range, the [`RangeOp`]s that compose it, and the
//! [`RangeRule`]s an entry applies them through.

use std::ops::RangeInclusive;

use serde::{Deserialize, Serialize};

use crate::{
    error::{Error, Result},
    properties::PropKey,
    validate::Validate,
};

#[cfg(doc)]
use crate::profiles::compose_ranges;

/// A property's acceptable range, with an optional ideal band within it
///
/// [`Validate::validate`] checks that it's sound: neither empty, and the band within the range.
#[derive(PartialEq, Serialize, Deserialize, Clone, Debug)]
pub struct PropRange {
    /// The acceptable values
    pub acceptable: RangeInclusive<f64>,
    /// Typical or ideal band within `acceptable`, where the source gives one
    pub ideal: Option<RangeInclusive<f64>>,
}

impl PropRange {
    /// A range of `acceptable` values, with no ideal band
    #[must_use]
    pub const fn new(acceptable: RangeInclusive<f64>) -> Self {
        Self {
            acceptable,
            ideal: None,
        }
    }

    /// Sets the ideal band, consuming `self`
    #[must_use]
    pub const fn with_ideal(mut self, ideal: RangeInclusive<f64>) -> Self {
        self.ideal = Some(ideal);
        self
    }

    /// Narrows the acceptable range to `domain`, and the ideal band to the result, dropping a band
    /// that falls outside it entirely
    ///
    /// Returns whether a band was dropped.
    pub(crate) fn clip(&mut self, domain: &RangeInclusive<f64>) -> bool {
        self.acceptable = intersect(&self.acceptable, domain);

        let Some(ideal) = &self.ideal else { return false };
        let ideal = intersect(ideal, &self.acceptable);
        let dropped = ideal.is_empty();
        self.ideal = (!dropped).then_some(ideal);
        dropped
    }

    /// This range with `f` applied to the bounds of its acceptable range and of its ideal band
    fn map_bounds(&self, f: impl Fn(f64, f64) -> RangeInclusive<f64>) -> Self {
        let map = |range: &RangeInclusive<f64>| f(*range.start(), *range.end());
        Self {
            acceptable: map(&self.acceptable),
            ideal: self.ideal.as_ref().map(map),
        }
    }
}

impl Validate for PropRange {
    fn validate(&self) -> Result<()> {
        let acceptable = &self.acceptable;
        if acceptable.is_empty() {
            return Err(Error::InvalidPropRange(format!("acceptable range {acceptable:?} out of order")));
        }
        let within = |ideal: &RangeInclusive<f64>| {
            !ideal.is_empty() && acceptable.contains(ideal.start()) && acceptable.contains(ideal.end())
        };
        match &self.ideal {
            Some(ideal) if !within(ideal) => {
                Err(Error::InvalidPropRange(format!("ideal band {ideal:?} out of order or outside {acceptable:?}")))
            }
            Some(_) | None => Ok(()),
        }
    }
}

/// The values in both `a` and `b`
const fn intersect(a: &RangeInclusive<f64>, b: &RangeInclusive<f64>) -> RangeInclusive<f64> {
    a.start().max(*b.start())..=a.end().min(*b.end())
}

/// An operation an entry applies to a key's range, through a [`RangeRule`]
///
/// Within a layer, a key's operations apply as `Set`, `Scale`, `Shift`, then `Clamp`, and each
/// but `Set` applies to the ideal band as well; see [`compose_ranges`].
#[derive(PartialEq, Serialize, Deserialize, Clone, Debug)]
pub enum RangeOp {
    /// Replaces the range, ideal band included
    Set(PropRange),
    /// Multiplies each bound, the minimum by the first factor and the maximum by the second
    Scale(f64, f64),
    /// Adds to each bound, the first offset to the minimum and the second to the maximum
    Shift(f64, f64),
    /// Intersects the range with `[min, max]`, either side optional
    Clamp(Option<f64>, Option<f64>),
}

impl RangeOp {
    /// Where this operation falls in a layer: `Set` first, then `Scale`, `Shift`, and `Clamp`
    pub(crate) const fn rank(&self) -> u8 {
        match self {
            Self::Set(_) => 0,
            Self::Scale(..) => 1,
            Self::Shift(..) => 2,
            Self::Clamp(..) => 3,
        }
    }

    /// Applies this operation: a `Set` replaces `range`, and the others adjust its bounds and band
    #[must_use]
    pub(crate) fn apply(&self, range: &PropRange) -> PropRange {
        match *self {
            Self::Set(ref set) => set.clone(),
            Self::Scale(min_factor, max_factor) => range.map_bounds(|min, max| min * min_factor..=max * max_factor),
            Self::Shift(min_offset, max_offset) => range.map_bounds(|min, max| min + min_offset..=max + max_offset),
            Self::Clamp(lower, upper) => range.map_bounds(|min, max| {
                lower.map_or(min, |lower| min.max(lower))..=upper.map_or(max, |upper| max.min(upper))
            }),
        }
    }
}

/// One operation of an entry on one key
#[derive(PartialEq, Serialize, Clone, Debug)]
pub struct RangeRule {
    /// The key whose range the operation applies to
    pub key: PropKey,
    /// The operation
    pub op: RangeOp,
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use super::*;

    const RANGE: PropRange = PropRange::new(10.0..=20.0).with_ideal(12.0..=16.0);

    #[test]
    fn validate_accepts_ordered_bounds_with_an_ideal_band_within_them() {
        for range in [
            RANGE,
            PropRange::new(1.0..=1.0),
            PropRange::new(1.0..=1.0).with_ideal(1.0..=1.0),
            PropRange::new(f64::NEG_INFINITY..=0.0),
            RANGE.with_ideal(10.0..=20.0),
        ] {
            assert!(range.validate().is_ok(), "{range:?}");
        }
    }

    #[test]
    fn validate_rejects_bounds_out_of_order_or_nan_and_an_ideal_band_outside_them() {
        for range in [
            PropRange::new(2.0..=1.0),
            PropRange::new(f64::NAN..=1.0),
            PropRange::new(1.0..=f64::NAN),
            RANGE.with_ideal(14.0..=13.0),
            RANGE.with_ideal(9.0..=12.0),
            RANGE.with_ideal(12.0..=21.0),
            RANGE.with_ideal(f64::NAN..=12.0),
        ] {
            assert!(matches!(range.validate(), Err(Error::InvalidPropRange(_))), "{range:?}");
        }
    }

    #[test]
    fn set_replaces_the_range_and_its_ideal_band() {
        let set = PropRange::new(1.0..=2.0);
        assert_eq!(RangeOp::Set(set.clone()).apply(&RANGE), set);
    }

    #[test]
    fn adjustments_apply_to_the_bounds_and_the_ideal_band() {
        assert_eq!(RangeOp::Scale(0.5, 2.0).apply(&RANGE), PropRange::new(5.0..=40.0).with_ideal(6.0..=32.0));
        assert_eq!(RangeOp::Shift(-1.0, 3.0).apply(&RANGE), PropRange::new(9.0..=23.0).with_ideal(11.0..=19.0));
        assert_eq!(RangeOp::Clamp(Some(13.0), None).apply(&RANGE), PropRange::new(13.0..=20.0).with_ideal(13.0..=16.0));
        assert_eq!(RangeOp::Clamp(None, Some(14.0)).apply(&RANGE), PropRange::new(10.0..=14.0).with_ideal(12.0..=14.0));
    }

    #[test]
    fn ops_rank_set_scale_shift_clamp() {
        let ranks = [
            RangeOp::Set(RANGE),
            RangeOp::Scale(1.0, 1.0),
            RangeOp::Shift(0.0, 0.0),
            RangeOp::Clamp(None, None),
        ]
        .each_ref()
        .map(RangeOp::rank);
        assert_eq!(ranks, [0, 1, 2, 3]);
    }

    #[test]
    fn clip_narrows_to_the_domain_and_drops_an_ideal_band_outside_it() {
        let mut range = PropRange::new(-2.0..=120.0).with_ideal(-2.0..=50.0);
        assert!(!range.clip(&(0.0..=100.0)));
        assert_eq!(range, PropRange::new(0.0..=100.0).with_ideal(0.0..=50.0));

        let mut range = PropRange::new(10.0..=20.0).with_ideal(21.0..=25.0);
        assert!(range.clip(&(0.0..=100.0)));
        assert_eq!(range, PropRange::new(10.0..=20.0));

        let mut range = PropRange::new(10.0..=20.0);
        assert!(!range.clip(&(0.0..=100.0)));
        assert_eq!(range, PropRange::new(10.0..=20.0));
    }
}
