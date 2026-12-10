//! Acceptable property ranges for kinds of frozen dessert, composed from facets of a profile.
//!
//! Frozen desserts are classified along several axes at once, so a [`Profile`] answers each as a
//! facet of its own: a [`StyleProfile`], a [`Style`] with the [`Tier`] and [`Base`] it takes, and a
//! set of [`Flavor`]s. Each facet value has an entry of [`RangeRule`]s in [`entries`], and
//! [`compose_ranges`] folds them into one [`PropRange`] per key: a style sets defaults for the
//! shared keys, a tier narrows fat, MSNF, and total solids, and a base or flavor sets its own keys
//! and adjusts shared ones by scaling, shifting, or clamping them. Flavors aggregate commutatively,
//! so any combination of them composes with no data of its own.
//!
//! What doesn't reconcile is reported as a [`ProfileIssue`]: a range the operations leave empty,
//! or an ideal band they push outside its range.
//!
//! [`detect_profile`] reads what a mix of a style is, its base and flavors from [`detect_base`] and
//! [`detect_flavors`], at Sci-Cream's lines.
//!
//! The ranges are Sci-Cream's, informed by the sources each entry's docs cite.

pub mod compose;
pub mod detect;
pub mod entries;
pub mod facets;
pub mod range;

pub use compose::*;
pub use detect::*;
pub use facets::*;
pub use range::*;
