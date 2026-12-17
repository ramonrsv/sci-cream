//! Internal macros shared by the composition structs, generating their common methods and impls

/// Generates a by-value, chainable field-update method per listed `field: Type`.
///
/// Each entry expands to a `const fn` named after the field, returning `Self` with that field
/// replaced. Stamp the invocation inside an `impl` block (write the `impl` header by hand so
/// generic structs work); omit a field to skip generating its method.
macro_rules! field_update_methods {
    ( $( $field:ident : $ty:ty ),+ $(,)? ) => {
        $(
            #[doc = concat!(
                "Field-update method for [`", stringify!($field),
                "`](field@Self::", stringify!($field), ")"
            )]
            #[must_use]
            pub const fn $field(mut self, $field: $ty) -> Self {
                self.$field = $field;
                self
            }
        )+
    };
}

/// Implements [`ScaleComponents`] for a struct, field by field, from a list of all its fields.
///
/// Each field scales and adds through its own [`ScaleComponents`], as nested structs and [`f64`]
/// both implement it. The list is checked against the struct, since `scale` and `add` each build
/// it as a struct literal, without `..`:
///
/// ```text
/// impl_scale_components! { Carbohydrates { fiber, sugars, polyols, others } }
/// ```
///
/// A generic struct takes its impl's generic parameters in brackets first:
///
/// ```text
/// impl_scale_components! { [P: ProteinComponents] SolidsBreakdown<P> { fats, proteins, … } }
/// ```
///
/// [`ScaleComponents`]: crate::composition::ScaleComponents
macro_rules! impl_scale_components {
    ( $name:ident { $( $field:ident ),+ $(,)? } ) => {
        $crate::composition::util::impl_scale_components! { [] $name { $( $field ),+ } }
    };
    ( [ $( $generics:tt )* ] $name:ty { $( $field:ident ),+ $(,)? } ) => {
        impl<$( $generics )*> $crate::composition::ScaleComponents for $name {
            fn scale(&self, factor: f64) -> Self {
                Self { $( $field: $crate::composition::ScaleComponents::scale(&self.$field, factor) ),+ }
            }

            fn add(&self, other: &Self) -> Self {
                Self { $( $field: $crate::composition::ScaleComponents::add(&self.$field, &other.$field) ),+ }
            }
        }
    };
}

/// Implements [`AbsDiffEq`], with an [`f64`] epsilon, for a struct, from a list of all its fields.
///
/// Two values are equal if each field is, by its own [`AbsDiffEq`], as nested structs and [`f64`]
/// both implement it. The list is checked against the struct, which `abs_diff_eq` destructures
/// without `..`:
///
/// ```text
/// impl_abs_diff_eq! { Carbohydrates { fiber, sugars, polyols, others } }
/// ```
///
/// A generic struct takes its impl's generic parameters in brackets first, as in
/// [`impl_scale_components!`].
///
/// [`AbsDiffEq`]: approx::AbsDiffEq
macro_rules! impl_abs_diff_eq {
    ( $name:ident { $( $field:ident ),+ $(,)? } ) => {
        $crate::composition::util::impl_abs_diff_eq! { [] $name { $( $field ),+ } }
    };
    ( [ $( $generics:tt )* ] $name:ty { $first:ident $(, $rest:ident )* $(,)? } ) => {
        impl<$( $generics )*> ::approx::AbsDiffEq for $name {
            type Epsilon = f64;

            fn default_epsilon() -> Self::Epsilon {
                f64::default_epsilon()
            }

            fn abs_diff_eq(&self, other: &Self, epsilon: Self::Epsilon) -> bool {
                // Without `..`, so it checks the macro's field list against the struct
                let Self { $first, $( $rest ),* } = self;

                ::approx::AbsDiffEq::abs_diff_eq($first, &other.$first, epsilon)
                    $( && ::approx::AbsDiffEq::abs_diff_eq($rest, &other.$rest, epsilon) )*
            }
        }
    };
}

/// Generates the shared API of a struct whose fields are all [`f64`], from one list of its fields.
///
/// The list is checked against the struct: `to_array` destructures it without `..`, so a field
/// missing from the list, or not in the struct, fails to compile, and every other generated item
/// covers each field too. Invoke it at module level, beside the struct, in declared field order:
///
/// ```text
/// f64_fields! { Texture { stabilization, emulsification } }
/// ```
///
/// It generates `const fn` `empty` and `new`, a field-update method per field as
/// [`field_update_methods!`] does, `FIELD_COUNT`, and `const fn` `to_array`; impls of
/// [`ScaleComponents`] and [`AbsDiffEq`] as [`impl_scale_components!`] and [`impl_abs_diff_eq!`]
/// do; and [`Default`]. Where the fields are parts of a whole, use [`f64_breakdown!`] instead.
///
/// [`ScaleComponents`]: crate::composition::ScaleComponents
/// [`AbsDiffEq`]: approx::AbsDiffEq
macro_rules! f64_fields {
    ( $name:ident { $first:ident $(, $rest:ident )* $(,)? } ) => {
        impl $name {
            #[doc = concat!("Creates an empty [`", stringify!($name), "`] with all fields set to 0")]
            #[must_use]
            pub const fn empty() -> Self {
                Self { $first: 0.0, $( $rest: 0.0 ),* }
            }

            #[doc = concat!("Creates a new empty [`", stringify!($name), "`], forwards to [`empty`](Self::empty)")]
            #[must_use]
            pub const fn new() -> Self {
                Self::empty()
            }

            /// Number of fields, the length of [`to_array`](Self::to_array)
            pub const FIELD_COUNT: usize = [stringify!($first), $( stringify!($rest) ),*].len();

            $crate::composition::util::field_update_methods! { $first: f64, $( $rest: f64 ),* }

            /// Returns the values of all the fields, in declared order
            #[must_use]
            pub const fn to_array(&self) -> [f64; Self::FIELD_COUNT] {
                // Without `..`, so it checks the macro's field list against the struct
                let Self { $first, $( $rest ),* } = *self;

                [$first, $( $rest ),*]
            }
        }

        $crate::composition::util::impl_scale_components! { $name { $first, $( $rest ),* } }
        $crate::composition::util::impl_abs_diff_eq! { $name { $first, $( $rest ),* } }

        impl Default for $name {
            fn default() -> Self {
                Self::empty()
            }
        }
    };
}

/// Generates the shared API of a struct whose [`f64`] fields are the parts of a whole.
///
/// Everything [`f64_fields!`] generates, from the same checked list of fields, and also
/// `const fn` `total`, the sum of the fields, and `dot`, a weighted sum whose weights are a struct
/// literal, so that they too name every field:
///
/// ```text
/// f64_breakdown! { Fibers { inulin, oligofructose, other } }
/// ```
macro_rules! f64_breakdown {
    ( $name:ident { $first:ident $(, $rest:ident )* $(,)? } ) => {
        $crate::composition::util::f64_fields! { $name { $first, $( $rest ),* } }

        impl $name {
            /// Calculates the total by summing all the fields
            #[must_use]
            pub const fn total(&self) -> f64 {
                let Self { $first, $( $rest ),* } = *self;

                $first $( + $rest )*
            }

            /// Calculates the sum of each field multiplied by the same field of `weights`
            #[must_use]
            pub fn dot(&self, weights: &Self) -> f64 {
                [self.$first * weights.$first, $( self.$rest * weights.$rest ),*].into_iter().sum()
            }
        }
    };
}

pub(crate) use {f64_breakdown, f64_fields, field_update_methods, impl_abs_diff_eq, impl_scale_components};
