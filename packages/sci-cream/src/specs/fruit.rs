//! [`FruitSpec`] and associated implementations, for fruit and fruit puree ingredients

use serde::{Deserialize, Serialize};

#[cfg(feature = "schema")]
use schemars::JsonSchema;

use crate::{
    composition::{
        Carbohydrates, Composition, Fats, Fibers, PAC, SimpleProteins, SimpleSolids, Solids, Sugars, ToComposition,
    },
    error::Result,
    validate::{Validate, verify_are_positive, verify_is_subset, verify_is_within_100_percent},
};

/// Spec for fruit ingredients, with a specified [`Sugars`] composition and water content
///
/// Fruits are specified by their [`sugar`](Self::sugars) content (glucose, fructose, sucrose,
/// etc.), [`water`](Self::water) content, and optional [`energy`](Self::energy),
/// [`protein`](Self::protein), [`fat`](Self::fat), and [`fiber`](Self::fiber) content. If `energy`
/// is not specified, it is automatically calculated from the rest of the composition. If
/// [`carbohydrate`](Self::carbohydrate) is not specified, then it is equal to `sugars + fiber`. If
/// any other optional values are not specified, they are assumed to be zero. Adding up all the
/// components, any remaining portion up to 100% is assumed to be non-fat, non-sugar solids (snfs).
///
/// The composition for fruit ingredients can usually be found in food composition databases, like
/// [USDA FoodData Central](https://fdc.nal.usda.gov/food-search).
///
/// # Examples
///
/// (USDA, 2019, "Strawberries, raw")[^501] per 100g:
/// - Water: 91g
/// - Energy: 32 kcal
/// - Protein: 0.67g
/// - Total lipid (fat): 0.3g
/// - Carbohydrate: 7.68g
/// - Fiber: 2g
/// - Sucrose: 0.47g
/// - Glucose: 1.99g
/// - Fructose: 2.44g
///
/// ```
/// # fn main() -> Result<(), Box<dyn std::error::Error>> {
/// # use sci_cream::asserts::assert_eq_flt;
/// use sci_cream::{
///     composition::{CompKey, Sugars, Sweeteners, ToComposition},
///     specs::FruitSpec
/// };
///
/// let comp = FruitSpec {
///     water: 91.0,
///     energy: Some(32.0),
///     protein: Some(0.7),
///     fat: Some(0.3),
///     carbohydrate: Some(7.68),
///     fiber: Some(2.0),
///     sugars: Sugars::new().glucose(1.99).fructose(2.44).sucrose(0.47),
/// }.to_composition()?;
///
/// assert_eq!(comp.get(CompKey::Energy), 32.0);
/// assert_eq!(comp.get(CompKey::TotalProteins), 0.7);
/// assert_eq!(comp.get(CompKey::TotalFats), 0.3);
/// assert_eq!(comp.get(CompKey::TotalCarbohydrates), 7.68);
///
/// assert_eq!(comp.get(CompKey::Glucose), 1.99);
/// assert_eq!(comp.get(CompKey::Fructose), 2.44);
/// assert_eq!(comp.get(CompKey::Sucrose), 0.47);
///
/// assert_eq_flt!(comp.get(CompKey::POD), 6.2832);
/// assert_eq!(comp.get(CompKey::PACsgr), 8.887);
/// # Ok(()) }
/// ```
#[doc = include_str!("../../docs/references/index/501.md")]
#[cfg_attr(feature = "schema", derive(JsonSchema), schemars(extend("x-unit" = "%", "x-basis" = "whole")))]
#[derive(PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
#[serde(deny_unknown_fields)]
pub struct FruitSpec {
    /// Water content as percentage of total weight
    pub water: f64,
    /// Energy content in kcal per 100g, optional, automatically calculated if not specified
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(
        feature = "schema",
        schemars(extend("x-unit" = "kcal", "x-default" = "Worked out from the macronutrients"))
    )]
    pub energy: Option<f64>,
    /// Protein content as percentage of total weight, optional, assumed zero if not specified
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "schema", schemars(extend("default" = 0.0)))]
    pub protein: Option<f64>,
    /// Fat content as percentage of total weight, optional, assumed zero if not specified
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "schema", schemars(extend("default" = 0.0)))]
    pub fat: Option<f64>,
    /// Carbohydrate content as percentage of total weight, optional, assumed to be
    /// `fiber + sugars` if not specified.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "schema", schemars(extend("x-default" = "Sum of the fiber and sugars")))]
    pub carbohydrate: Option<f64>,
    /// Fiber content as percentage of total weight, optional, assumed zero if not specified. Fiber
    /// is a subset of carbohydrates.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "schema", schemars(extend("default" = 0.0)))]
    pub fiber: Option<f64>,
    /// Composition and detailed breakdown of the sugars present in the fruit, as percentage of
    /// total weight. Sugars are a subset of carbohydrates.
    pub sugars: Sugars,
}

impl ToComposition for FruitSpec {
    fn to_composition(&self) -> Result<Composition> {
        let Self {
            water,
            energy,
            protein,
            fat,
            carbohydrate,
            fiber,
            sugars,
        } = *self;

        let protein = protein.unwrap_or(0.0);
        let fat = fat.unwrap_or(0.0);
        let fiber = fiber.unwrap_or(0.0);
        let carbohydrate = carbohydrate.unwrap_or_else(|| fiber + sugars.total());

        verify_is_subset(fiber + sugars.total(), carbohydrate, "fiber + sugars <= carbohydrate")?;
        verify_are_positive(&[water, protein, fat, carbohydrate, fiber, sugars.total()])?;
        verify_is_within_100_percent(water + protein + fat + carbohydrate)?;

        let solids = SimpleSolids::new()
            .fats(Fats::new().total(fat))
            .carbohydrates(
                Carbohydrates::new()
                    .sugars(sugars)
                    .fiber(Fibers::new().other(fiber))
                    .others_from_total(carbohydrate)?,
            )
            .proteins(SimpleProteins::from_total(protein))
            .others_from_total(100.0 - water)?;

        let energy = energy.unwrap_or(solids.energy()?);
        verify_are_positive(&[energy])?;

        Composition::new()
            .energy(energy)
            .solids(Solids::new().other(solids))
            .pod(solids.carbohydrates.to_pod()?)
            .pac(PAC::new().sugars(solids.carbohydrates.to_pac()?))
            .validate_into()
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
pub(crate) mod tests {
    use std::sync::LazyLock;

    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use crate::tests::{assets::asset_composition, util::AssertKeys};

    use super::*;
    use crate::{composition::CompKey, error::Error, ingredient::Category, specs::IngredientSpec};

    pub(crate) const ING_SPEC_FRUIT_STRAWBERRY_STR: &str = r#"{
      "name": "Strawberry",
      "category": "Fruit",
      "FruitSpec": {
        "water": 91,
        "energy": 32,
        "protein": 0.67,
        "fat": 0.3,
        "carbohydrate": 7.68,
        "fiber": 2,
        "sugars": {
          "glucose": 1.99,
          "fructose": 2.44,
          "sucrose": 0.47
        }
      }
    }"#;

    pub(crate) static ING_SPEC_FRUIT_STRAWBERRY: LazyLock<IngredientSpec> = LazyLock::new(|| IngredientSpec {
        name: "Strawberry".to_string(),
        category: Category::Fruit,
        spec: FruitSpec {
            water: 91.0,
            energy: Some(32.0),
            protein: Some(0.67),
            fat: Some(0.3),
            carbohydrate: Some(7.68),
            fiber: Some(2.0),
            sugars: Sugars::new().glucose(1.99).fructose(2.44).sucrose(0.47),
        }
        .into(),
    });

    #[test]
    // false positive, sees 6.2832 as f64::consts::TAU
    #[expect(clippy::approx_constant)]
    fn to_composition_fruit_spec_strawberry() {
        let comp = asset_composition(&ING_SPEC_FRUIT_STRAWBERRY);

        comp.assert_all_keys(&[
            (CompKey::Energy, 32.0),
            (CompKey::OtherFats, 0.3),
            (CompKey::OtherSNFS, 3.8),
            (CompKey::TotalSolids, 9.0),
            (CompKey::TotalFats, 0.3),
            (CompKey::TotalSNF, 8.7),
            (CompKey::TotalSNFS, 3.8),
            (CompKey::TotalProteins, 0.67),
            (CompKey::Water, 91.0),
            (CompKey::TotalCarbohydrates, 7.68),
            (CompKey::TotalFiber, 2.0),
            (CompKey::TotalSugars, 4.9),
            (CompKey::Glucose, 1.99),
            (CompKey::Fructose, 2.44),
            (CompKey::Sucrose, 0.47),
            (CompKey::TotalSweeteners, 4.90),
            (CompKey::POD, 6.2832),
            (CompKey::NetPAC, 8.887),
            (CompKey::TotalPAC, 8.887),
            (CompKey::PACsgr, 8.887),
        ]);
    }

    pub(crate) const ING_SPEC_FRUIT_NAVEL_ORANGE_AUTO_ENERGY_STR: &str = r#"{
      "name": "Navel Orange",
      "category": "Fruit",
      "FruitSpec": {
        "water": 86.7,
        "protein": 0.91,
        "fat": 0.15,
        "fiber": 2,
        "sugars": {
          "glucose": 2.02,
          "fructose": 2.36,
          "sucrose": 4.19
        }
      }
    }"#;

    pub(crate) static ING_SPEC_FRUIT_NAVEL_ORANGE_AUTO_ENERGY: LazyLock<IngredientSpec> =
        LazyLock::new(|| IngredientSpec {
            name: "Navel Orange".to_string(),
            category: Category::Fruit,
            spec: FruitSpec {
                water: 86.7,
                energy: None,
                protein: Some(0.91),
                fat: Some(0.15),
                carbohydrate: None,
                fiber: Some(2.0),
                sugars: Sugars::new().glucose(2.02).fructose(2.36).sucrose(4.19),
            }
            .into(),
        });

    #[test]
    fn to_composition_fruit_spec_navel_orange_auto_energy() {
        let comp = asset_composition(&ING_SPEC_FRUIT_NAVEL_ORANGE_AUTO_ENERGY);

        comp.assert_all_keys(&[
            (CompKey::Energy, 39.27),
            (CompKey::OtherFats, 0.15),
            (CompKey::OtherSNFS, 4.58),
            (CompKey::TotalSolids, 13.3),
            (CompKey::TotalFats, 0.15),
            (CompKey::TotalSNF, 13.15),
            (CompKey::TotalSNFS, 4.58),
            (CompKey::TotalProteins, 0.91),
            (CompKey::Water, 86.7),
            (CompKey::TotalCarbohydrates, 10.57),
            (CompKey::TotalFiber, 2.0),
            (CompKey::TotalSugars, 8.57),
            (CompKey::Glucose, 2.02),
            (CompKey::Fructose, 2.36),
            (CompKey::Sucrose, 4.19),
            (CompKey::TotalSweeteners, 8.57),
            (CompKey::POD, 9.8888),
            (CompKey::NetPAC, 12.512),
            (CompKey::TotalPAC, 12.512),
            (CompKey::PACsgr, 12.512),
        ]);
    }

    pub(crate) static INGREDIENT_ASSETS_TABLE_FRUIT: LazyLock<Vec<(&str, IngredientSpec, Option<Composition>)>> =
        LazyLock::new(|| {
            vec![
                (ING_SPEC_FRUIT_STRAWBERRY_STR, ING_SPEC_FRUIT_STRAWBERRY.clone(), None),
                (ING_SPEC_FRUIT_NAVEL_ORANGE_AUTO_ENERGY_STR, ING_SPEC_FRUIT_NAVEL_ORANGE_AUTO_ENERGY.clone(), None),
            ]
        });

    #[test]
    fn to_composition_err_on_negative_field() {
        let base = FruitSpec {
            water: 91.0,
            energy: None,
            protein: Some(0.67),
            fat: Some(0.3),
            carbohydrate: Some(7.68),
            fiber: Some(2.0),
            sugars: Sugars::new().sucrose(4.0),
        };

        let neg_cases = [
            FruitSpec { water: -1.0, ..base },
            FruitSpec {
                protein: Some(-1.0),
                ..base
            },
            FruitSpec {
                fat: Some(-1.0),
                ..base
            },
            FruitSpec {
                fiber: Some(-1.0),
                ..base
            },
            FruitSpec {
                sugars: Sugars::new().sucrose(-1.0),
                ..base
            },
        ];

        for spec in neg_cases {
            assert!(matches!(spec.to_composition(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn to_composition_err_when_fiber_plus_sugars_exceeds_carbohydrate() {
        let result = FruitSpec {
            water: 80.0,
            energy: None,
            protein: None,
            fat: None,
            carbohydrate: Some(5.0),
            fiber: Some(3.0),
            sugars: Sugars::new().sucrose(4.0),
        }
        .to_composition();
        assert!(matches!(result, Err(Error::InvalidComposition(_))));
    }

    #[test]
    fn to_composition_err_when_total_exceeds_100() {
        let result = FruitSpec {
            water: 50.0,
            energy: None,
            protein: Some(20.0),
            fat: Some(20.0),
            carbohydrate: Some(20.0),
            fiber: None,
            sugars: Sugars::new().sucrose(10.0),
        }
        .to_composition();
        assert!(matches!(result, Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn to_composition_err_on_negative_energy() {
        let result = FruitSpec {
            water: 91.0,
            energy: Some(-10.0),
            protein: Some(0.67),
            fat: Some(0.3),
            carbohydrate: Some(7.68),
            fiber: Some(2.0),
            sugars: Sugars::new().sucrose(4.0),
        }
        .to_composition();
        assert!(matches!(result, Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn to_composition_err_when_sugars_has_other() {
        let result = FruitSpec {
            water: 91.0,
            energy: None,
            protein: None,
            fat: None,
            carbohydrate: Some(7.68),
            fiber: None,
            sugars: Sugars::new().other(5.0),
        }
        .to_composition();
        assert!(matches!(result, Err(Error::CannotComputePOD(_))));
    }
}
