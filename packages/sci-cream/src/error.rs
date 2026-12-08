//! Error types for Sci-Cream.

use thiserror::Error;

#[cfg(feature = "wasm")]
use wasm_bindgen::JsValue;

use crate::{fpd::FpdCurvesMethod, specs::Unit};

#[cfg(doc)]
use crate::{
    composition::{Composition, ToComposition},
    database::IngredientDatabase,
    specs::CompositeSpec,
};

/// Error type for Sci-Cream.
#[derive(Error, Debug)]
pub enum Error {
    /// Cannot compute energy due to unmet preconditions.
    #[error("Preconditions for computing energy not met: {0}")]
    CannotComputeEnergy(String),
    /// Cannot compute POD due to unmet preconditions.
    #[error("Preconditions for computing POD not met: {0}")]
    CannotComputePOD(String),
    /// Cannot compute PAC due to unmet preconditions.
    #[error("Preconditions for computing PAC not met: {0}")]
    CannotComputePAC(String),
    /// Composition value is not within [0, 100]%.
    #[error("Composition is not within [0, 100]%: {0}")]
    CompositionNotWithin100Percent(f64),
    /// Composition does not sum to 100%.
    #[error("Composition does not sum to 100%: {0}")]
    CompositionNot100Percent(f64),
    /// Composition value is not positive.
    #[error("Composition value is not positive: {0}")]
    CompositionNotPositive(f64),
    /// Composition value is not above zero.
    #[error("Composition value is not above zero: {0}")]
    CompositionNotAboveZero(f64),
    /// General invalid composition error.
    #[error("Invalid composition: {0}")]
    InvalidComposition(String),
    /// [PAC](crate::docs#pac-afp-fpdf-se) value is negative.
    #[error("PAC value cannot be negative: {0}")]
    NegativePacValue(f64),
    /// [FPD](crate::docs#pac-afp-fpdf-se) value is positive.
    #[error("FPD value cannot be positive: {0}")]
    PositiveFpdValue(f64),
    /// Frozen water (or hardness) percentage is not within [0, 100]%.
    #[error("Frozen water percentage is not within [0, 100]%: {0}")]
    FrozenWaterNotWithin100Percent(f64),
    /// FPD curves method is not supported for this operation.
    #[error("FPD curves method is not supported for this operation: {0:?}")]
    UnsupportedFpdCurvesMethod(FpdCurvesMethod),
    /// Composition unit is not supported for this operation.
    #[error("Composition unit is not supported for this operation: {0}")]
    UnsupportedCompositionUnit(Unit),
    /// Composition is not supported in a certain context.
    #[error("Unsupported composition: {0}")]
    UnsupportedComposition(String),
    /// Ingredient not found in database or embedded list.
    #[error("Ingredient not found: {0}")]
    IngredientNotFound(String),
    /// A spec entry or ingredient spec is not supported in a certain context, e.g. converting a
    /// [`CompositeSpec`] directly into a [`Composition`] via [`ToComposition::to_composition`].
    #[error("Unsupported spec: {0}")]
    UnsupportedSpec(String),
    /// Ingredient name is not unique in a collection where uniqueness is required, e.g. when
    /// seeding an [`IngredientDatabase`] with a list of ingredients or ingredient specs.
    #[error("Ingredient name is not unique: {0}")]
    IngredientNameNotUnique(String),
    /// Invalid ingredient spec, e.g. due to missing required fields, invalid values, etc.
    #[error("Invalid ingredient spec: {0}")]
    InvalidSpec(String),
    /// Balancing targets are invalid, e.g. ratio keys, non-finite values, or duplicate keys.
    #[error("Invalid balancing targets: {0}")]
    InvalidBalancingTargets(String),
    /// Failed to balance compositions to target values.
    #[error("Failed to balance compositions: {0}")]
    FailedToBalanceCompositions(String),
    /// Evaporation amount is invalid, e.g. negative, non-finite, or exceeding available water.
    #[error("Invalid evaporation: {0}")]
    InvalidEvaporation(String),
    /// A profile is invalid, e.g. a tier its style doesn't take, or its rules can't compose.
    #[error("Invalid profile: {0}")]
    InvalidProfile(String),
    /// A property range is invalid, e.g. its bounds out of order, or its ideal band outside them.
    #[error("Invalid property range: {0}")]
    InvalidPropRange(String),
}

#[cfg_attr(coverage, coverage(off))]
#[cfg(feature = "wasm")]
impl From<Error> for JsValue {
    fn from(error: Error) -> Self {
        Self::from_str(&error.to_string())
    }
}

/// Convenience type alias for [`Result<T, sci_cream::error::Error>`].
pub type Result<T> = std::result::Result<T, Error>;
