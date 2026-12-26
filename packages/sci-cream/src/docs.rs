// Each page includes the whole shared bibliography but cites only part of it.
#![expect(rustdoc::unused_footnote_definition)]
// _McSweeney_ and _McCarthy_ false positives, in the bibliography
#![expect(clippy::doc_markdown)]
#![doc = include_str!("../docs/table-of-contents.md")]
#![doc = include_str!("../docs/sweeteners.md")]
#![doc = include_str!("../docs/sugars.md")]
#![doc = include_str!("../docs/polyols.md")]
#![doc = include_str!("../docs/artificial-sweeteners.md")]
#![doc = include_str!("../docs/fibers.md")]
#![doc = include_str!("../docs/glucose-syrup.md")]
#![doc = include_str!("../docs/dairy.md")]
#![doc = include_str!("../docs/milk-proteins.md")]
#![doc = include_str!("../docs/freezing-point-depression.md")]
#![doc = include_str!("../docs/stabilizers.md")]
#![doc = include_str!("../docs/emulsifiers.md")]
#![doc = include_str!("../docs/cocoa.md")]
// References
#![doc = include_str!("../docs/references/literature.md")]
#![doc = include_str!("../docs/references/index/507.md")]
#![doc = include_str!("../docs/references/index/516.md")]
#![doc = include_str!("../docs/references/index/543.md")]
#![doc = include_str!("../docs/references/index/544.md")]

#[cfg(doc)]
use crate::{
    composition::{
        ArtificialSweeteners, CompKey, Composition, Emulsifiers, Fibers, MilkProteins, Polyols, Stabilizers, Sugars,
    },
    constants::{
        self,
        composition::dairy::milk::{
            STD_CASEIN_PROTEIN_IN_MSNF_PROTEIN, STD_PROTEIN_IN_MSNF, STD_WHEY_PROTEIN_IN_MSNF_PROTEIN,
        },
    },
    specs::{
        ChocolateFat, ChocolateLabelSpec, ChocolateSpec, CocoaPowderSpec, DairyLabelSpec, DairySheetSpec,
        DairySimpleSpec,
    },
};

/// Main recipe as `OwnedLightRecipe` for doc tests
#[macro_export]
macro_rules! main_recipe {
    () => {
        [
            ("Whole Milk", 245.0),
            ("Whipping Cream", 215.0),
            ("Cocoa Powder, 22/24% Fat", 28.0),
            ("Skimmed Milk Powder", 21.0),
            ("Egg Yolk", 18.0),
            ("Dextrose", 45.0),
            ("Fructose", 32.0),
            ("Salt", 0.5),
            ("Stabilizer Blend", 1.25),
            ("Vanilla Extract", 6.0),
        ]
        .map(|(name, amount)| (name.to_string(), amount))
    };
}

/// Sample recipe for balancing in doc tests
#[macro_export]
macro_rules! recipe_for_balancing {
    () => {
        [
            ("Whole Milk", 0.0),
            ("Whipping Cream", 0.0),
            ("Cocoa Powder, 22/24% Fat", 0.0),
            ("70% Dark Chocolate", 0.0),
            ("Skimmed Milk Powder", 0.0),
            ("Egg Yolk", 0.0),
            ("Dextrose", 0.0),
            ("Fructose", 0.0),
            ("Salt", 0.0),
            ("Stabilizer Blend", 0.0),
            ("Vanilla Extract", 0.0),
        ]
        .map(|(name, amount)| (name.to_string(), amount))
    };
}

// @todo See if it's possible to export only for doc tests
pub use main_recipe;
pub use recipe_for_balancing;

pub mod ingredients {
    #![doc = include_str!("../data/ingredients/alcohol.md")]
    #![doc = include_str!("../data/ingredients/chocolates.md")]
    #![doc = include_str!("../data/ingredients/dairy.md")]
    #![doc = include_str!("../data/ingredients/eggs.md")]
    #![doc = include_str!("../data/ingredients/emulsifiers.md")]
    #![doc = include_str!("../data/ingredients/flavourings.md")]
    #![doc = include_str!("../data/ingredients/fruits.md")]
    #![doc = include_str!("../data/ingredients/miscellaneous.md")]
    #![doc = include_str!("../data/ingredients/nuts.md")]
    #![doc = include_str!("../data/ingredients/stabilizers.md")]
    #![doc = include_str!("../data/ingredients/sweeteners.md")]
    // References
    #![doc = include_str!("../docs/references/literature.md")]
    #![doc = include_str!("../docs/references/index/517.md")]
    #![doc = include_str!("../docs/references/index/519.md")]
    #![doc = include_str!("../docs/references/index/522.md")]
    #![doc = include_str!("../docs/references/index/523.md")]
    #![doc = include_str!("../docs/references/index/524.md")]
    #![doc = include_str!("../docs/references/index/525.md")]
    #![doc = include_str!("../docs/references/index/526.md")]
    #![doc = include_str!("../docs/references/index/539.md")]
    #![doc = include_str!("../docs/references/index/540.md")]
    #![doc = include_str!("../docs/references/index/548.md")]
    #![doc = include_str!("../docs/references/index/549.md")]

    #[cfg(doc)]
    use crate::{
        constants::composition::{
            cocoa::STD_WATER_IN_COCOA_POWDER,
            dairy::{
                STD_BUTTERFAT_IN_WHOLE_MILK_POWDER,
                milk::{STD_LACTOSE_IN_MSNF, STD_PROTEIN_IN_MPI, STD_PROTEIN_IN_MSNF},
            },
        },
        specs::{
            ChocolateLabelSpec, ChocolateSpec, CocoaPowderSpec, CompositeSpec, FullSpec, NutSpec,
            estimate_chocolate_cocoa_snf_from_fiber, estimate_chocolate_snf_split_from_protein_by_fiber,
        },
    };
}

pub mod recipes {
    #![doc = include_str!("../data/recipes/underbelly.md")]
    #![doc = include_str!("../data/recipes/corvitto.md")]
    #![doc = include_str!("../data/recipes/dana-cree.md")]
    #![doc = include_str!("../data/recipes/ice-cream-science.md")]
    // References
    #![doc = include_str!("../docs/references/literature.md")]

    #[cfg(doc)]
    use crate::constants::{
        density,
        fpd::{CORVITTO_AFP_TO_SERVING_TEMP_TABLE, SERVING_TEMP_X_AXIS},
        units,
    };
}
