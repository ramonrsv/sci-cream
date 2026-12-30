//! Per-source protein breakdowns and the [`ProteinComponents`] trait that unifies them.
//!
//! Each solid source carries the protein subcomponents that can only originate from it, milk into
//! casein and whey, while the others track only a total; egg protein is split by egg part with the
//! rest of the [egg solids](EggSolids). Unlike [`Sugars`], where one shared type is correct because
//! any sugar can come from any source, these subcomponents are source-bound, so each source gets
//! its own protein type and [`SolidsBreakdown`] is generic over it.

use approx::AbsDiffEq;
use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::{
        ScaleComponents,
        util::{f64_breakdown, impl_scale_components},
    },
    error::Result,
    util::impl_abs_diff_eq,
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

#[cfg(doc)]
use crate::{
    composition::{EggSolids, Fats, Solids, SolidsBreakdown, Sugars},
    constants::composition::dairy::milk::{STD_CASEIN_PROTEIN_IN_MSNF_PROTEIN, STD_WHEY_PROTEIN_IN_MSNF_PROTEIN},
};

/// Protein breakdown for a single solid source, e.g. [`MilkProteins`], [`SimpleProteins`].
///
/// Each source's protein type is fixed by [`Solids`] rather than shared, because the subcomponents
/// are source-bound: casein and whey only come from dairy. This trait unifies the per-source types
/// so [`SolidsBreakdown`] can be generic over the protein breakdown while still scaling, adding,
/// validating, and reporting a total uniformly.
///
/// Subcomponents are additive (disjoint, unlike the overlapping subsets of [`Fats`]), so
/// [`total`](Self::total) is simply their sum.
pub trait ProteinComponents: ScaleComponents + Validate + AbsDiffEq<Epsilon = f64> + Copy + Default {
    /// The empty (all-zero) breakdown; the additive identity used when scaling and combining mixes.
    const EMPTY: Self;

    /// Total protein content, as grams of protein per 100g of ingredient/mix.
    fn total(&self) -> f64;
}

/// Protein breakdown of dairy/milk solids, split into casein and whey
///
/// Milk protein is roughly 80% casein and 20% whey, although concentrates and isolates can vary;
/// see [`STD_CASEIN_PROTEIN_IN_MSNF_PROTEIN`] and [`STD_WHEY_PROTEIN_IN_MSNF_PROTEIN`].
///
/// As dairy sources list it, the total is [crude protein](crate::docs#crude-and-true-protein), so
/// casein and whey also include its non-protein nitrogen, e.g. urea (Barbano & Lynch, n.d.)[^109].
#[doc = include_str!("../../docs/references/index/109.md")]
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct MilkProteins {
    /// Casein protein content
    pub casein: f64,
    /// Whey protein content
    pub whey: f64,
}

f64_breakdown! {
    MilkProteins {
        casein,
        whey,
    }
}

impl ProteinComponents for MilkProteins {
    const EMPTY: Self = Self::empty();

    fn total(&self) -> f64 {
        // Inherent methods take precedence: this calls f64_breakdown!'s total, it doesn't recurse
        Self::total(self)
    }
}

impl Validate for MilkProteins {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&self.to_array())?;
        verify_is_within_100_percent(self.total())?;
        Ok(())
    }
}

/// Protein content of a source with no finer breakdown, e.g. cocoa, nut, and other solids
///
/// This is also the protein type produced by [`Solids::all`] when proteins from different sources
/// are aggregated, where only the combined total is meaningful.
#[cfg_attr(feature = "schema", derive(JsonSchema))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(default, deny_unknown_fields)]
pub struct SimpleProteins {
    /// Total protein content
    #[cfg_attr(feature = "schema", schemars(extend("x-label" = "Total protein")))]
    pub total: f64,
}

impl SimpleProteins {
    /// Creates an empty [`SimpleProteins`] with zero protein
    #[must_use]
    pub const fn empty() -> Self {
        Self { total: 0.0 }
    }

    /// Creates a new empty [`SimpleProteins`], forwards to [`empty`](Self::empty)
    #[must_use]
    pub const fn new() -> Self {
        Self::empty()
    }

    /// Creates a [`SimpleProteins`] with the given total protein content
    #[must_use]
    pub const fn from_total(total: f64) -> Self {
        Self { total }
    }
}

impl ProteinComponents for SimpleProteins {
    const EMPTY: Self = Self::empty();

    fn total(&self) -> f64 {
        self.total
    }
}

impl Validate for SimpleProteins {
    fn validate(&self) -> Result<()> {
        verify_are_positive(&[self.total])?;
        verify_is_within_100_percent(self.total)?;
        Ok(())
    }
}

impl_scale_components! { SimpleProteins { total } }
impl_abs_diff_eq! { SimpleProteins { total } }

impl Default for SimpleProteins {
    fn default() -> Self {
        Self::empty()
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::util::count_fields;

    use super::*;
    use crate::error::Error;

    // --- MilkProteins ---

    #[test]
    fn milk_proteins_field_count() {
        assert_eq!(MilkProteins::FIELD_COUNT, 2);
    }

    #[test]
    fn milk_proteins_empty_and_default() {
        let m = MilkProteins::empty();
        assert_eq!(m, MilkProteins::new());
        assert_eq!(m, MilkProteins::default());
        assert_eq!(m, MilkProteins::EMPTY);
        assert_eq!(m.casein, 0.0);
        assert_eq!(m.whey, 0.0);
        assert_eq!(m.total(), 0.0);
    }

    #[test]
    fn milk_proteins_field_update_and_total() {
        let m = MilkProteins::new().casein(2.4).whey(0.6);
        assert_eq!(m.casein, 2.4);
        assert_eq!(m.whey, 0.6);
        assert_eq!(m.total(), 3.0);
    }

    #[test]
    fn milk_proteins_scale_and_add() {
        let m = MilkProteins::new().casein(2.4).whey(0.6);
        let scaled = m.scale(0.5);
        assert_eq!(scaled, MilkProteins::new().casein(1.2).whey(0.3));

        let sum = m.add(&MilkProteins::new().casein(1.0).whey(1.0));
        assert_eq!(sum, MilkProteins::new().casein(3.4).whey(1.6));
    }

    #[test]
    fn milk_proteins_abs_diff_eq() {
        let a = MilkProteins::new().casein(2.4).whey(0.6);
        let mut b = a;
        assert_abs_diff_eq!(a, b);
        b.whey += 1e-10;
        assert_abs_diff_ne!(a, b);
    }

    #[test]
    fn milk_proteins_validate() {
        assert!(MilkProteins::new().casein(2.0).whey(0.5).validate().is_ok());
        assert!(matches!(MilkProteins::new().casein(-1.0).validate(), Err(Error::CompositionNotPositive(_))));
        assert!(matches!(
            MilkProteins::new().casein(80.0).whey(21.0).validate(),
            Err(Error::CompositionNotWithin100Percent(_))
        ));
    }

    // --- SimpleProteins ---

    #[test]
    fn simple_proteins_field_count() {
        assert_eq!(count_fields! { SimpleProteins { total } }, 1);
    }

    #[test]
    fn simple_proteins_empty_and_from_total() {
        let s = SimpleProteins::empty();
        assert_eq!(s, SimpleProteins::new());
        assert_eq!(s, SimpleProteins::default());
        assert_eq!(s, SimpleProteins::EMPTY);
        assert_eq!(s.total(), 0.0);

        let s = SimpleProteins::from_total(4.0);
        assert_eq!(s.total, 4.0);
        assert_eq!(s.total(), 4.0);
    }

    #[test]
    fn simple_proteins_scale_add_abs_diff_eq() {
        let s = SimpleProteins::from_total(4.0);
        assert_eq!(s.scale(0.25), SimpleProteins::from_total(1.0));
        assert_eq!(s.add(&SimpleProteins::from_total(2.0)), SimpleProteins::from_total(6.0));

        let mut t = s;
        assert_abs_diff_eq!(s, t);
        t.total += 1e-10;
        assert_abs_diff_ne!(s, t);
    }

    #[test]
    fn simple_proteins_validate() {
        assert!(SimpleProteins::from_total(5.0).validate().is_ok());
        assert!(matches!(SimpleProteins::from_total(-1.0).validate(), Err(Error::CompositionNotPositive(_))));
        assert!(matches!(
            SimpleProteins::from_total(101.0).validate(),
            Err(Error::CompositionNotWithin100Percent(_))
        ));
    }
}
