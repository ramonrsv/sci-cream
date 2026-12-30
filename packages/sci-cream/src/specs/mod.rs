//! This module contains the various specifications that are used to define ingredient compositions.
//!
//! An [`Ingredient`] is defined chiefly by its [`Composition`], which is used to calculate its
//! contributions to the overall properties of a mix. The [`Composition`] struct is very complex and
//! subject to change as more tracking and properties are added, which makes directly defining it
//! for each ingredient very cumbersome and error-prone, to the point of being impractical.
//!
//! Instead, we define various "specs" that provide greatly simplified interfaces for defining
//! ingredients of different common categories, such as dairy, sweeteners, fruits, etc. These specs
//! are then internally converted into the full [`Composition`] struct using a multitude of
//! researched calculation and typical composition data. This allows for much easier and more
//! intuitive ingredient definitions, while still providing accurate and detailed composition data
//! for calculations. This approach also allows for more flexibility and extensibility, as new specs
//! can be added as needed for new ingredient types, and internal tracking can be expanded without
//! affecting the user-facing interfaces. [`FullSpec`] is also provided as a fallback for cases
//! where the user wants to directly specify the full composition.
//!
//! Dependent specs like [`AliasSpec`] and [`CompositeSpec`] are also provided, which allow for
//! defining ingredients that reference other ingredients, e.g. [Whole
//! Milk](crate::docs::ingredients#whole-milk) can be an alias of [3.25%
//! Milk](crate::docs::ingredients#325-milk), etc. These specs require resolution of their
//! dependencies to obtain the full composition, which is done via the [`ResolveComposition`] and
//! [`ResolveIntoIngredient`] traits, and the [`IngredientGetter`] trait for looking up ingredients
//! by name during resolution.

#[cfg(doc)]
use crate::{
    composition::{Composition, ResolveComposition},
    ingredient::{Ingredient, ResolveIntoIngredient},
    resolution::IngredientGetter,
};

pub mod alcohol;
pub mod alias;
pub mod cocoa;
pub mod composite;
pub mod dairy;
pub mod egg;
pub mod emulsifier;
pub mod entry;
pub mod fruit;
pub mod full;
pub mod ingredient;
pub mod micro;
pub mod nut;
#[cfg(feature = "schema")]
pub mod schema;
pub mod stabilizer;
pub mod sweetener;
pub mod units;

// `cocoa` and `dairy` are globbed by submodule, as their `label` modules would clash
pub use alcohol::*;
pub use alias::*;
pub use cocoa::{chocolate::*, cocoa_powder::*, label::*, util::*};
pub use composite::*;
pub use dairy::{label::*, sheet::*, simple::*};
pub use egg::*;
pub use emulsifier::*;
pub use entry::*;
pub use fruit::*;
pub use full::*;
pub use ingredient::*;
pub use micro::*;
pub use nut::*;
#[cfg(feature = "schema")]
pub use schema::*;
pub use stabilizer::*;
pub use sweetener::*;
pub use units::*;
