//! Top-level [`Composition`] struct and related types and traits, representing the composition of
//! an ingredient or mix, and providing key methods for accessing specific components/properties.

use std::ops::RangeInclusive;

use approx::AbsDiffEq;
use serde::{Deserialize, Serialize};
use struct_iterable::Iterable;
use strum_macros::{EnumCount, EnumIter};

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

use crate::{
    composition::{Alcohol, Micro, PAC, RatioKey, Solids, Texture, util::field_update_methods},
    constants::tolerances::COMPOSITION_EPSILON,
    error::{Error, Result},
    resolution::IngredientGetter,
    validate::{Validate, verify_are_positive, verify_is_within_100_percent},
};

#[cfg(doc)]
use crate::{
    composition::{
        ArtificialSweeteners, Carbohydrates, EggSolids, Emulsifiers, Fibers, MilkProteins, Polyols, SimpleSolids,
        SolidsBreakdown, Stabilizers, Sugars,
    },
    constants::composition::dairy::milk::STD_MINERALS_IN_MSNF,
    specs::{ChocolateSpec, CompositeSpec},
};

/// Trait for converting various types, e.g. [`specs`](crate::specs), to a [`Composition`]
pub trait ToComposition {
    /// Converts `&self` into a [`Composition`], which may involve complex calculations
    ///
    /// # Errors
    ///
    /// Returns an [`Error`] if the conversion cannot be performed, e.g. due to missing values,
    /// invalid ingredient specs, etc. The specific errors are implementation-dependent.
    fn to_composition(&self) -> Result<Composition>;
}

/// Trait for resolving a [`Composition`] from a type that may reference other ingredients
///
/// This is used for types that may reference other ingredients, e.g. [`CompositeSpec`]s, which need
/// to resolve the compositions of their referenced ingredients, via a provided
/// [`IngredientGetter`], in order to calculate their own composition.
pub trait ResolveComposition {
    /// Resolves a [`Composition`] from `self`, which may involve looking up referenced ingredients
    /// via the provided [`IngredientGetter`] and calculating combinations of their compositions.
    ///
    /// # Errors
    ///
    /// Returns an [`Error`] if any referenced ingredient cannot be found via the getter, or if any
    /// composition calculations fail, likely due to invalid values, e.g. negative percentages, not
    /// summing to 100%, etc. See [`CompositeSpec`] as an example for more details.
    fn resolve_composition(&self, getter: &dyn IngredientGetter) -> Result<Composition>;
}

/// Trait for scaling and adding [`Composition`]s and their constituent types
///
/// This is used for calculating the composition of mixes from a weighted combination of its
/// ingredients. It should be implemented by all types that are part of the composition, including
/// [`Composition`] itself, and all constituent types such as [`Solids`], [`Micro`], etc.
pub trait ScaleComponents {
    /// Scales `self` by a factor, typically `ing_qty/mix_total_qty` when calculating the
    /// contribution of ingredients to a mix composition.
    ///
    /// **Note**: Composition values are typically expressed as grams per 100g, where the rest is
    /// assumed to be water. A such, scaling a composition by a factor `f` actually changes the
    /// relative proportions of components and therefore the nature of the composition. After
    /// scaling, a composition represents `f` grams of ingredient per 100g of mix, and only becomes
    /// a valid composition when combined with other scaled compositions of other ingredients, which
    /// together sum to 100g of ingredient per 100g of mix. This is a necessary step in calculating
    /// the composition of mixes from their ingredients, but should not be used for other purposes.
    /// See [`add`](Self::add) for [`Composition::from_combination`] for more details about this.
    #[must_use]
    fn scale(&self, factor: f64) -> Self;

    /// Adds `self` and `other`, typically scaled compositions of ingredients, when calculating the
    /// contributions of ingredients to a mix composition.
    ///
    /// **Note**: This is a simple addition of composition values, and does not take into account
    /// the relative proportions of ingredients in a mix. As such, it should only be used for adding
    /// scaled compositions of ingredients, which together sum to 100g of ingredient per 100g of
    /// mix, to calculate the composition of mixes. See [`scale`](Self::scale) and
    /// [`Composition::from_combination`] for more details about and implementations of this.
    #[must_use]
    fn add(&self, other: &Self) -> Self;
}

/// A single component value, so that structs scale and add each field the same way, nested or not
impl ScaleComponents for f64 {
    fn scale(&self, factor: f64) -> Self {
        self * factor
    }

    fn add(&self, other: &Self) -> Self {
        self + other
    }
}

/// Composition of an ingredient or mix, mostly as grams of component per 100g of ingredient/mix
///
/// [`Composition`] is the top-level struct representing the composition of an ingredient or mix,
/// holding several other constituent types, and is used as the basis for all composition-related
/// calculations and analyses.
///
/// In a hypothetical 100g of ingredient/mix: `solids.total() + alcohol + water() == 100`.
///
/// [`micro`](field@Self::micro) components are accounted for in `solids`, and should not be
/// double-counted. They are  provided separately to facilitate the analysis of key components.
///
/// POD and [PAC](crate::docs#pac-afp-fpdf-se) are expressed as a sucrose equivalence and do not
/// necessarily represent real weights of components. While some underlying components may have
/// utilities to calculate their contributions to POD and PAC, the overall POD and PAC of a
/// composition are independent values and are set during composition construction, taking all
/// underlying contributions into account.
#[derive(Iterable, PartialEq, Serialize, Deserialize, Copy, Clone, Debug)]
pub struct Composition {
    /// Total energy content in kilocalories (kcal) per 100g of ingredient/mix
    pub energy: f64,
    /// Detailed breakdown of solid components, as grams of component per 100g of ingredient/mix
    pub solids: Solids,
    /// Tracking of micronutrients and other micro components and properties
    ///
    /// These are accounted for in `solids`; they are provided separately to facilitate the tracking
    /// and analysis of key components and properties, e.g. stabilizers, emulsifiers, salt, etc.
    pub micro: Micro,
    /// Alcohol content, as grams of alcohol per 100g of ingredient/mix, with ABV conversions
    pub alcohol: Alcohol,
    /// [Potere Dolcificante (POD)](crate::docs#pod), expressed as a sucrose equivalence
    pub pod: f64,
    /// [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se), as a sucrose equivalence
    pub pac: PAC,
    /// Texture properties, representing the overall contributions from various components
    pub texture: Texture,
}

/// Keys for accessing specific composition values from a [`Composition`] via [`Composition::get()`]
///
/// [`Composition`] is a complex struct with several levels of nesting, and may continuously evolve
/// to include more components, which makes direct field access cumbersome and error-prone. This
/// enum provides a more stable and convenient interface for accessing specific composition values.
#[cfg_attr(feature = "wasm", wasm_bindgen)]
#[derive(EnumCount, EnumIter, Hash, PartialEq, Eq, Serialize, Deserialize, Copy, Clone, Debug)]
pub enum CompKey {
    /// Total energy content in kilocalories (kcal) per 100g of ingredient/mix, as tracked in
    /// [`field@Composition::energy`]
    Energy,

    // Milk
    // ----
    //
    /// Total solids from milk ingredients
    ///
    /// Ths includes fats, lactose, proteins, and minerals. It is the sum of both
    /// [`CompKey::MilkFat`] and [`CompKey::MSNF`].
    MilkSolids,
    /// Milk Fats, the fat content of dairy ingredients, e.g. 2% in 2% milk, etc.
    ///
    /// This is a key component of ice cream mixes, contributing to creaminess and mouthfeel.
    MilkFat,
    /// Milk Solids Non-Fat (MSNF), the non-fat solid content of dairy ingredients
    ///
    /// This includes lactose, proteins, and minerals. It is a key component in the analysis of ice
    /// cream mixes, contributing to freezing point depression, body, and texture.
    MSNF,
    /// Milk Sugars, typically Lactose, but can be Glucose and Galactose if lactose-free products.
    ///
    /// Particularly [`CompKey::Lactose`] is a significant contributor to Freezing Point Depression
    /// whilst contributing almost nothing to sweetness, given its low POD.
    MilkSugars,
    /// Milk Solids Non-Fat Non-Sugar (SNFS), the non-fat non-lactose content of dairy ingredients
    ///
    /// Includes proteins, [`CompKey::MilkProteins`], and minerals, [`CompKey::MilkMinerals`];
    /// equivalent to [`CompKey::MSNF`] less [`CompKey::MilkSugars`].
    MilkSNFS,
    /// Protein content from milk ingredients, i.e. casein and whey proteins.
    MilkProteins,
    /// Casein protein content from milk ingredients, which make up about ~80% of milk proteins,
    /// as tracked in [`field@MilkProteins::casein`]
    ///
    /// Casein proteins are the primary emulsifying agents in milk and cream. They play a key role
    /// in the texture and stability of ice cream mixes. See the [casein
    /// documentation](crate::docs#emulsifier-casein-proteins) for more details.
    Casein,
    /// Whey protein content from milk ingredients, which make up about ~20% of milk proteins,
    /// as tracked in [`field@MilkProteins::whey`]
    ///
    /// When partially denatured by heat, whey proteins have both an emulsifying and stabilizing
    /// effect on ice cream mixes. They play a crucial role in the texture and stability of ice
    /// cream mixes. See the whey documentation on
    /// [emulsification](crate::docs#emulsifier-whey-proteins) and
    /// [stabilization](crate::docs#stabilizer-whey-proteins) for more details.
    Whey,
    /// Mineral content of milk ingredients, measured as ash, see
    /// [`field@SolidsBreakdown::minerals`]
    ///
    /// These are the milk salts, mostly of calcium and potassium, which make up
    /// [`STD_MINERALS_IN_MSNF`] of plain milk solids non-fat. They contribute to the freezing point
    /// depression of ice cream mixes, see [`CompKey::PACmlk`].
    MilkMinerals,

    // Cocoa
    // -----
    //
    /// Cocoa Solids, the total dry matter content of cocoa ingredients, including cocoa butter
    ///
    /// It is the sum of [`CompKey::CocoaButter`] and [`CompKey::CocoaSNF`], and the percentage
    /// a chocolate's label declares; see the [cocoa documentation](crate::docs#cocoa).
    ///
    /// **Note**: This does not include any added sugar content that may be present in chocolate
    /// ingredients; that is accounted for separately via [`CompKey::TotalSugars`].
    CocoaSolids,
    /// Cocoa Butter, the fat content of cocoa ingredients
    ///
    /// This component affects the texture of ice creams by hardening the frozen product, and
    /// adds to the perceived richness of chocolate ice creams; see the [cocoa
    /// documentation](crate::docs#cocoa) for more details.
    CocoaButter,
    /// Cocoa Solids Non-Fat (SNF), the non-fat solid content of cocoa ingredients
    ///
    /// This includes proteins, carbohydrates (fiber among them), and minerals, and is
    /// [`CompKey::CocoaSolids`] less [`CompKey::CocoaButter`]. It generally determines the
    /// intensity of the chocolate flavor; see the [cocoa documentation](crate::docs#cocoa).
    CocoaSNF,

    // Nuts
    // ----
    //
    /// Nut Solids, the total solid content of nut ingredients
    ///
    /// This generally includes fats, proteins, fibers, minerals, and small amounts of sugars
    /// naturally present in nuts. It includes both [`CompKey::NutFat`] and [`CompKey::NutSNF`],
    /// and is roughly equivalent to [`CompKey::CocoaSolids`] if cocoa were treated as a nut.
    ///
    /// **Note**: This does not include any added sugar content that may be present in nut
    /// ingredients; that is accounted for separately via [`CompKey::TotalSugars`].
    NutSolids,
    /// Nut Fats, the fat content of nut ingredients
    ///
    /// It is roughly equivalent to [`CompKey::CocoaButter`] if cocoa were treated as a nut.
    /// This component affects the texture of ice creams by hardening the frozen product.
    NutFat,
    /// Nut Solids Non-Fat (SNF), the non-fat solid content of nut ingredients
    ///
    /// This generally includes proteins, fibers, minerals, and small amounts of sugars naturally
    /// present in nuts. It is roughly equivalent to [`CompKey::CocoaSNF`] if cocoa were treated
    /// as a nut. For nut flavored ice cream recipes, this value directly correlates with the
    /// perceived intensity of the nut flavor.
    NutSNF,

    // Eggs
    // ----
    //
    /// Egg Solids, the total solid content of egg ingredients
    ///
    /// **Note**: This does not include any added sugar content that may be present in egg
    /// ingredients; that is accounted for separately via [`CompKey::TotalSugars`].
    EggSolids,
    /// Egg Fats, the fat content of egg ingredients
    EggFat,
    /// Egg Solids Non-Fat (SNF), the non-fat solid content of egg ingredients
    EggSNF,
    /// Egg Proteins, the total protein content of egg ingredients
    EggProteins,
    /// Egg Yolk Solids, the total solid content from egg yolks, as tracked in
    /// [`field@EggSolids::yolk`]
    YolkSolids,
    /// Egg Yolk Proteins, the protein content from egg yolks, as tracked in
    /// [`EggSolids::yolk::proteins`](field@SimpleSolids::proteins)
    YolkProteins,
    /// Egg White Solids, the total solid content from egg whites (albumen), as tracked in
    /// [`field@EggSolids::white`]
    WhiteSolids,
    /// Egg White Proteins, the protein content from egg whites (albumen), as tracked in
    /// [`EggSolids::white::proteins`](field@SimpleSolids::proteins)
    WhiteProteins,

    // Others
    // ------
    //
    /// Other Fats, the fat content of other ingredients not milk, cocoa, nut, or egg
    OtherFats,
    /// Other Solids Non-Fat Non-Sugar (SNFS), the non-fat, non-sugar solid content of other
    /// ingredients not milk, cocoa, nut, or egg
    OtherSNFS,

    // Totals
    // ------
    //
    /// Total Solids, sum of all solid components
    TotalSolids,
    /// Total Fats, sum of all fat components
    ///
    /// This is a key component of ice cream mixes, contributing to creaminess and mouthfeel.
    TotalFats,
    /// Total Solids Non-Fat, sum of all non-fat solid components
    TotalSNF,
    /// Total Solids Non-Fat Non-Sugar (SNFS), sum of all non-fat, non-sugar solid components
    ///
    /// This is a key component in the analysis of ice cream mixes, contributing to freezing point
    /// depression, body, and texture. If ice creams feel "cakey" or "spongy", this value is often
    /// a key indicator of the cause, being too high or too low, respectively.
    TotalSNFS,
    /// Total Proteins, sum of all protein components
    TotalProteins,
    /// Total Minerals, measured as ash, sum of the mineral content of all sources
    ///
    /// This includes [`CompKey::MilkMinerals`], the ash of cocoa solids, and added salt.
    TotalMinerals,
    /// Water content, `100 - TotalSolids - Alcohol.by_weight`
    Water,

    // Carbohydrates
    // -------------
    //
    /// Total carbohydrate content, including all sugars, polyols, and fiber in [`Carbohydrates`]
    TotalCarbohydrates,

    /// Total fiber content, as tracked in [`field@Carbohydrates::fiber`]
    TotalFiber,
    /// Total inulin content, a dietary fiber tracked in
    /// [`Carbohydrates::fiber::inulin`](field@Fibers::inulin)
    Inulin,
    /// Total oligofructose content, a dietary fiber tracked in
    /// [`Carbohydrates::fiber::oligofructose`](field@Fibers::oligofructose)
    Oligofructose,

    /// Total sugar content, including all mono/disaccharides tracked in
    /// [`field@Carbohydrates::sugars`]
    TotalSugars,
    /// Total free glucose content, i.e. glucose not part of disaccharides or polysaccharides,
    /// as tracked in [`Carbohydrates::sugars::glucose`](field@Sugars::glucose)
    Glucose,
    /// Total free fructose content, i.e. fructose not part of disaccharides or polysaccharides,
    /// as tracked in [`Carbohydrates::sugars::fructose`](field@Sugars::fructose)
    Fructose,
    /// Total free galactose content, i.e. galactose not part of disaccharides or polysaccharides,
    /// as tracked in [`Carbohydrates::sugars::galactose`](field@Sugars::galactose)
    Galactose,
    /// Total sucrose content, as tracked in
    /// [`Carbohydrates::sugars::sucrose`](field@Sugars::sucrose)
    Sucrose,
    /// Total lactose content, as tracked in
    /// [`Carbohydrates::sugars::lactose`](field@Sugars::lactose)
    Lactose,
    /// Total maltose content, as tracked in
    /// [`Carbohydrates::sugars::maltose`](field@Sugars::maltose)
    Maltose,
    /// Total trehalose content, as tracked in
    /// [`Carbohydrates::sugars::trehalose`](field@Sugars::trehalose)
    Trehalose,

    /// Total polyol content, including all polyols tracked in [`field@Carbohydrates::polyols`]
    TotalPolyols,
    /// Total erythritol content, as tracked in
    /// [`Carbohydrates::polyols::erythritol`](field@Polyols::erythritol)
    Erythritol,
    /// Total maltitol content, as tracked in
    /// [`Carbohydrates::polyols::maltitol`](field@Polyols::maltitol)
    Maltitol,
    /// Total sorbitol content, as tracked in
    /// [`Carbohydrates::polyols::sorbitol`](field@Polyols::sorbitol)
    Sorbitol,
    /// Total xylitol content, as tracked in
    /// [`Carbohydrates::polyols::xylitol`](field@Polyols::xylitol)
    Xylitol,

    // Artificial Sweeteners
    // ---------------------
    //
    /// Total artificial sweetener content, including all artificial sweeteners tracked in
    /// [`ArtificialSweeteners`]
    TotalArtificial,
    /// Total aspartame content, as tracked in [`field@ArtificialSweeteners::aspartame`]
    Aspartame,
    /// Total cyclamate content, as tracked in [`field@ArtificialSweeteners::cyclamate`]
    Cyclamate,
    /// Total saccharin content, as tracked in [`field@ArtificialSweeteners::saccharin`]
    Saccharin,
    /// Total sucralose content, as tracked in [`field@ArtificialSweeteners::sucralose`]
    Sucralose,
    /// Total steviol glycosides content, as tracked in [`field@ArtificialSweeteners::steviosides`]
    Steviosides,
    /// Total mogrosides content, as tracked in [`field@ArtificialSweeteners::mogrosides`]
    Mogrosides,

    // Sweeteners
    // ----------
    //
    /// Total sweetener content, including all sugars, polyols, and artificial sweeteners, but
    /// excluding fiber and other carbohydrates not contributing to sweetness
    TotalSweeteners,

    // Salt
    // ----
    //
    /// Total salt content from salt added as an ingredient, as tracked in [`field@Micro::salt`]
    ///
    /// This excludes the salts that occur naturally in other ingredients, e.g. in milk, chocolate,
    /// or nuts; milk's are accounted for separately in [`CompKey::MilkMinerals`].
    ///
    /// Note that this is a subset of [`CompKey::TotalSolids`].
    Salt,

    // Stabilizers
    // -----------
    //
    /// Total stabilizer content, e.g. from Locust Bean Gum, etc. tracked in
    /// [`field@Micro::stabilizers`]
    //
    // @todo Introduce `Stabilization` as a separate key, representing the overall stabilization
    // strength of the mix from all sources, as tracked in [`Texture::stabilization`]
    TotalStabilizers,
    /// Total cornstarch content, a stabilizer tracked in [`field@Stabilizers::cornstarch`]
    Cornstarch,
    /// Total tapioca starch content, a stabilizer tracked in [`field@Stabilizers::tapioca_starch`]
    TapiocaStarch,
    /// Total pectin content, a stabilizer tracked in [`field@Stabilizers::pectin`]
    Pectin,
    /// Total gelatin content, a stabilizer tracked in [`field@Stabilizers::gelatin`]
    Gelatin,
    /// Total locust bean gum content, a stabilizer tracked in
    /// [`field@Stabilizers::locust_bean_gum`]
    LocustBeanGum,
    /// Total guar gum content, a stabilizer tracked in [`field@Stabilizers::guar_gum`]
    GuarGum,
    /// Total carrageenans content, a stabilizer tracked in [`field@Stabilizers::carrageenans`]
    Carrageenans,
    /// Total carboxymethyl cellulose content, a stabilizer tracked in
    /// [`field@Stabilizers::carboxymethyl_cellulose`]
    CarboxymethylCellulose,
    /// Total xanthan gum content, a stabilizer tracked in [`field@Stabilizers::xanthan_gum`]
    XanthanGum,
    /// Total sodium alginate content, a stabilizer tracked in
    /// [`field@Stabilizers::sodium_alginate`]
    SodiumAlginate,
    /// Total tara gum content, a stabilizer tracked in [`field@Stabilizers::tara_gum`]
    TaraGum,

    // Emulsifiers
    // -----------
    //
    /// Total emulsifier content, including lecithin and others tracked in
    /// [`field@Micro::emulsifiers`]
    //
    // @todo Introduce `Emulsification` as a separate key, representing the overall emulsification
    // strength of the mix from all sources, as tracked in [`Texture::emulsification`]
    TotalEmulsifiers,
    /// Total lecithin content, a subset of emulsifiers, tracked in [`field@Emulsifiers::lecithin`]
    Lecithin,
    /// Total gum arabic content, a subset of emulsifiers, tracked in
    /// [`field@Emulsifiers::gum_arabic`]
    GumArabic,
    /// Total mono- and diglycerides content, a subset of emulsifiers, tracked in
    /// [`field@Emulsifiers::mono_and_diglycerides`]
    MonoAndDiglycerides,
    /// Total distilled monoglycerides content, a subset of emulsifiers, tracked in
    /// [`field@Emulsifiers::distilled_monoglycerides`]
    DistilledMonoglycerides,
    /// Total polysorbate 80 content, a subset of emulsifiers, tracked in
    /// [`field@Emulsifiers::polysorbate_80`]
    Polysorbate80,

    // Alcohol
    // -------
    //
    /// Total alcohol content, as grams of alcohol per 100g of ingredient/mix, tracked in
    /// [`field@Alcohol::by_weight`]
    Alcohol,
    /// Total alcohol by volume (ABV) content, calculated from the alcohol content by weight
    ABV,

    // POD
    // ---
    //
    /// [Potere Dolcificante (POD)](crate::docs#pod) of the ingredient or mix as a whole,
    /// as tracked in [`field@Composition::pod`]
    POD,

    // PAC and Hardness Factor
    // ----------------------
    //
    /// Net [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se), i.e. `TotalPAC - HF`,
    /// representing the effective PAC after accounting for the hardness factor
    ///
    /// **Warning**: Unlike all other composition values, this value can go negative, if the HF
    /// exceeds the total PAC; unlikely for a full mix, but possible for individual ingredients.
    NetPAC,
    /// Total [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) of the ingredient or mix
    TotalPAC,
    /// [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) contributions from sugars and
    /// polyols, as tracked in [`field@PAC::sugars`]
    PACsgr,
    /// [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) contributions from
    /// [`CompKey::Salt`], as tracked in [`field@PAC::salt`]
    PACslt,
    /// [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) contributions from milk
    /// minerals, as tracked in [`field@PAC::msnf_ws_salts`]
    PACmlk,
    /// [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) contributions from alcohol,
    /// as tracked in [`field@PAC::alcohol`]
    PACalc,
    /// [Hardness Factor (HF)](crate::docs#corvitto-method-hardness-factor) of the ingredient or
    /// mix, as tracked in [`field@PAC::hardness_factor`]
    HF,

    // Nutritional Properties
    // ----------------------
    //
    /// Total saturated fat content, as the sum of saturated fats from all fat sources
    SaturatedFat,
    /// Total trans fat content, as the sum of trans fats from all fat sources
    TransFat,
}

impl CompKey {
    /// The admissible interval for a target value of this key
    ///
    /// Mass-fraction keys (grams per 100 g of mix, plus the volume-fraction [`ABV`](Self::ABV))
    /// admit `[0, 100]`. [`Energy`](Self::Energy) (kcal) and the sucrose-equivalence keys
    /// ([`POD`](Self::POD) and the PAC family, including [`HF`](Self::HF)) are not bounded by the
    /// mix mass and admit `[0, ∞)`. A negative [`NetPAC`](Self::NetPAC) reading is possible (HF
    /// exceeding total PAC), but as a target it stays inadmissible.
    #[must_use]
    pub const fn target_domain(self) -> RangeInclusive<f64> {
        match self {
            Self::Energy
            | Self::POD
            | Self::TotalPAC
            | Self::NetPAC
            | Self::PACsgr
            | Self::PACslt
            | Self::PACmlk
            | Self::PACalc
            | Self::HF => 0.0..=f64::INFINITY,
            _ => 0.0..=100.0,
        }
    }
}

impl Composition {
    /// Creates an empty composition, which is equivalent to the composition of 100% water.
    #[must_use]
    pub const fn empty() -> Self {
        Self {
            energy: 0.0,
            solids: Solids::empty(),
            micro: Micro::empty(),
            alcohol: Alcohol::empty(),
            pod: 0.0,
            pac: PAC::empty(),
            texture: Texture::empty(),
        }
    }

    /// Creates an empty composition, equivalent to 100% water; forwards to [`empty`](Self::empty)
    #[must_use]
    pub const fn new() -> Self {
        Self::empty()
    }

    field_update_methods! {
        energy: f64,
        solids: Solids,
        micro: Micro,
        alcohol: Alcohol,
        pod: f64,
        pac: PAC,
        texture: Texture,
    }

    /// Calculates the composition of a mix from a weighted combination of its ingredients
    ///
    /// # Errors
    ///
    /// Returns an [`Error::CompositionNotPositive`] if any of the ingredient amounts are negative.
    pub fn from_combination(compositions: &[(Self, f64)]) -> Result<Self> {
        verify_are_positive(&compositions.iter().map(|line| line.1).collect::<Vec<_>>())?;

        let total_amount: f64 = compositions.iter().map(|line| line.1).sum();

        if total_amount == 0.0 {
            return Ok(Self::empty());
        }

        compositions.iter().try_fold(Self::empty(), |acc, line| {
            let mut mix_comp = acc;
            let weight = line.1 / total_amount;
            mix_comp = mix_comp.add(&line.0.scale(weight));
            Ok(mix_comp)
        })
    }

    /// Concentrates the composition by removing `water_removed` grams of water per 100 g of mix.
    ///
    /// Evaporating water shrinks the mix mass without changing the mass of any solid or alcohol
    /// component, so every extensive value scales up by `100 / (100 - water_removed)`. Because the
    /// derived [`water`](Self::water) content is `100 - solids - alcohol`, it falls out correctly
    /// at the reduced level, as do all water-denominated ratios (`AbsPAC`, `StabsPerWater`, etc.).
    ///
    /// # Errors
    ///
    /// Returns an [`Error::InvalidEvaporation`] if `water_removed` is negative, non-finite, at
    /// least `100`, or exceeds the available [`water`](Self::water). Removing exactly the available
    /// water (within [`COMPOSITION_EPSILON`]) is allowed, yielding a fully dry composition.
    pub fn evaporate(&self, water_removed: f64) -> Result<Self> {
        if !water_removed.is_finite() || water_removed < 0.0 {
            return Err(Error::InvalidEvaporation(format!(
                "water removed per 100g must be finite and non-negative, got {water_removed:.2}"
            )));
        }
        if water_removed >= 100.0 {
            return Err(Error::InvalidEvaporation(format!(
                "water removed per 100g must be less than 100, got {water_removed:.2}"
            )));
        }
        if water_removed > self.water() + COMPOSITION_EPSILON {
            return Err(Error::InvalidEvaporation(format!(
                "water removed per 100g ({water_removed:.2}) exceeds available water ({:.2})",
                self.water()
            )));
        }
        Ok(self.scale(100.0 / (100.0 - water_removed)))
    }

    /// Calculates the water content as `100 - TotalSolids - Alcohol`
    ///
    /// An empty composition would have `TotalSolids == 0` and `Alcohol == 0`, resulting in
    /// `Water == 100`, which is in accordance with an empty composition being equivalent to 100%
    /// water. This is equivalent to [`get(CompKey::Water)`](Self::get).
    #[must_use]
    pub fn water(&self) -> f64 {
        100.0 - self.solids.total() - self.alcohol.by_weight
    }

    /// Calculates the emulsifier per fat content, i.e. `Emulsifiers / TotalFats`, as a percentage
    ///
    /// This is equivalent to [`get_ratio(RatioKey::EmulsifiersPerFat)`](Self::get_ratio).
    ///
    /// Note that [`f64::NAN`] is a valid result, if there are no fats.
    #[must_use]
    pub fn emulsifiers_per_fat(&self) -> f64 {
        self.get_ratio(RatioKey::EmulsifiersPerFat)
    }

    /// Calculates the stabilizer per water content, i.e. `Stabilizers / Water`, as a percentage
    ///
    /// This is equivalent to [`get_ratio(RatioKey::StabilizersPerWater)`](Self::get_ratio).
    ///
    /// Note that [`f64::NAN`] is a valid result, if there is no water
    #[must_use]
    pub fn stabilizers_per_water(&self) -> f64 {
        self.get_ratio(RatioKey::StabilizersPerWater)
    }

    /// Calculates [Absolute PAC](crate::docs#absolute-pac), i.e. `TotalPAC / Water`, as a
    /// percentage, excluding the hardness factor
    ///
    /// This is equivalent to [`get_ratio(RatioKey::AbsPAC)`](Self::get_ratio).
    ///
    /// Note that [`f64::NAN`] is a valid result, if there is no water
    #[must_use]
    pub fn absolute_pac(&self) -> f64 {
        self.get_ratio(RatioKey::AbsPAC)
    }

    /// Gets a specific intensive ratio value by [`RatioKey`], i.e. `numerator / denominator * 100`
    /// of its two extensive [`CompKey`] parts (see [`RatioKey::parts`]).
    ///
    /// Returns [`f64::NAN`] when the denominator is zero (e.g. `EmulsifiersPerFat` with no fat).
    #[must_use]
    pub fn get_ratio(&self, key: RatioKey) -> f64 {
        let (num_key, den_key) = key.parts();
        let denominator = self.get(den_key);
        if denominator > 0.0 {
            (self.get(num_key) / denominator) * 100.0
        } else {
            f64::NAN
        }
    }

    /// Gets a specific composition value by key, using [`CompKey`] to specify the desired value
    #[must_use]
    pub fn get(&self, key: CompKey) -> f64 {
        match key {
            CompKey::Energy => self.energy,

            CompKey::MilkSolids => self.solids.milk.total(),
            CompKey::MilkFat => self.solids.milk.fats.total,
            CompKey::MSNF => self.solids.milk.snf(),
            CompKey::MilkSugars => self.solids.milk.carbohydrates.sugars.total(),
            CompKey::MilkSNFS => self.solids.milk.snfs(),
            CompKey::MilkProteins => self.solids.milk.proteins.total(),
            CompKey::Casein => self.solids.milk.proteins.casein,
            CompKey::Whey => self.solids.milk.proteins.whey,
            CompKey::MilkMinerals => self.solids.milk.minerals,

            CompKey::CocoaSolids => self.solids.cocoa.total(),
            CompKey::CocoaButter => self.solids.cocoa.fats.total,
            CompKey::CocoaSNF => self.solids.cocoa.snf(),

            CompKey::NutSolids => self.solids.nut.total(),
            CompKey::NutFat => self.solids.nut.fats.total,
            CompKey::NutSNF => self.solids.nut.snf(),

            CompKey::EggSolids => self.solids.egg.total(),
            CompKey::EggFat => self.solids.egg.all().fats.total,
            CompKey::EggSNF => self.solids.egg.all().snf(),
            CompKey::EggProteins => self.solids.egg.all().proteins.total,
            CompKey::YolkSolids => self.solids.egg.yolk.total(),
            CompKey::YolkProteins => self.solids.egg.yolk.proteins.total,
            CompKey::WhiteSolids => self.solids.egg.white.total(),
            CompKey::WhiteProteins => self.solids.egg.white.proteins.total,

            CompKey::OtherFats => self.solids.other.fats.total,
            CompKey::OtherSNFS => self.solids.other.snfs(),

            CompKey::TotalSolids => self.solids.total(),
            CompKey::TotalFats => self.solids.all().fats.total,
            CompKey::TotalSNF => self.solids.all().snf(),
            CompKey::TotalSNFS => self.solids.all().snfs(),
            CompKey::TotalProteins => self.solids.all().proteins.total,
            CompKey::TotalMinerals => self.solids.all().minerals,

            CompKey::Water => self.water(),

            CompKey::TotalCarbohydrates => self.solids.all().carbohydrates.total(),

            CompKey::TotalFiber => self.solids.all().carbohydrates.fiber.total(),
            CompKey::Inulin => self.solids.all().carbohydrates.fiber.inulin,
            CompKey::Oligofructose => self.solids.all().carbohydrates.fiber.oligofructose,

            CompKey::TotalSugars => self.solids.all().carbohydrates.sugars.total(),
            CompKey::Glucose => self.solids.all().carbohydrates.sugars.glucose,
            CompKey::Fructose => self.solids.all().carbohydrates.sugars.fructose,
            CompKey::Galactose => self.solids.all().carbohydrates.sugars.galactose,
            CompKey::Sucrose => self.solids.all().carbohydrates.sugars.sucrose,
            CompKey::Lactose => self.solids.all().carbohydrates.sugars.lactose,
            CompKey::Maltose => self.solids.all().carbohydrates.sugars.maltose,
            CompKey::Trehalose => self.solids.all().carbohydrates.sugars.trehalose,

            CompKey::TotalPolyols => self.solids.all().carbohydrates.polyols.total(),
            CompKey::Erythritol => self.solids.all().carbohydrates.polyols.erythritol,
            CompKey::Maltitol => self.solids.all().carbohydrates.polyols.maltitol,
            CompKey::Sorbitol => self.solids.all().carbohydrates.polyols.sorbitol,
            CompKey::Xylitol => self.solids.all().carbohydrates.polyols.xylitol,

            CompKey::TotalArtificial => self.solids.all().artificial_sweeteners.total(),
            CompKey::Aspartame => self.solids.all().artificial_sweeteners.aspartame,
            CompKey::Cyclamate => self.solids.all().artificial_sweeteners.cyclamate,
            CompKey::Saccharin => self.solids.all().artificial_sweeteners.saccharin,
            CompKey::Sucralose => self.solids.all().artificial_sweeteners.sucralose,
            CompKey::Steviosides => self.solids.all().artificial_sweeteners.steviosides,
            CompKey::Mogrosides => self.solids.all().artificial_sweeteners.mogrosides,

            CompKey::TotalSweeteners => {
                self.solids.all().carbohydrates.sugars.total()
                    + self.solids.all().carbohydrates.polyols.total()
                    + self.solids.all().artificial_sweeteners.total()
            }

            CompKey::Salt => self.micro.salt,

            CompKey::TotalEmulsifiers => self.micro.emulsifiers.total(),
            CompKey::Lecithin => self.micro.emulsifiers.lecithin,
            CompKey::GumArabic => self.micro.emulsifiers.gum_arabic,
            CompKey::MonoAndDiglycerides => self.micro.emulsifiers.mono_and_diglycerides,
            CompKey::DistilledMonoglycerides => self.micro.emulsifiers.distilled_monoglycerides,
            CompKey::Polysorbate80 => self.micro.emulsifiers.polysorbate_80,

            CompKey::TotalStabilizers => self.micro.stabilizers.total(),
            CompKey::Cornstarch => self.micro.stabilizers.cornstarch,
            CompKey::TapiocaStarch => self.micro.stabilizers.tapioca_starch,
            CompKey::Pectin => self.micro.stabilizers.pectin,
            CompKey::Gelatin => self.micro.stabilizers.gelatin,
            CompKey::LocustBeanGum => self.micro.stabilizers.locust_bean_gum,
            CompKey::GuarGum => self.micro.stabilizers.guar_gum,
            CompKey::Carrageenans => self.micro.stabilizers.carrageenans,
            CompKey::CarboxymethylCellulose => self.micro.stabilizers.carboxymethyl_cellulose,
            CompKey::XanthanGum => self.micro.stabilizers.xanthan_gum,
            CompKey::SodiumAlginate => self.micro.stabilizers.sodium_alginate,
            CompKey::TaraGum => self.micro.stabilizers.tara_gum,

            CompKey::Alcohol => self.alcohol.by_weight,
            CompKey::ABV => self.alcohol.to_abv(),

            CompKey::POD => self.pod,

            CompKey::NetPAC => self.pac.net_total(),
            CompKey::TotalPAC => self.pac.total(),
            CompKey::PACsgr => self.pac.sugars,
            CompKey::PACslt => self.pac.salt,
            CompKey::PACmlk => self.pac.msnf_ws_salts,
            CompKey::PACalc => self.pac.alcohol,
            CompKey::HF => self.pac.hardness_factor,

            CompKey::SaturatedFat => self.solids.all().fats.saturated,
            CompKey::TransFat => self.solids.all().fats.trans,
        }
    }
}

impl Validate for Composition {
    fn validate(&self) -> Result<()> {
        self.solids.validate()?;
        self.micro.validate()?;
        self.alcohol.validate()?;
        self.pac.validate()?;
        self.texture.validate()?;
        verify_are_positive(&[self.energy, self.pod])?;
        verify_is_within_100_percent(self.solids.total() + self.alcohol.by_weight)?;
        Ok(())
    }
}

impl ScaleComponents for Composition {
    fn scale(&self, factor: f64) -> Self {
        Self {
            energy: self.energy * factor,
            solids: self.solids.scale(factor),
            micro: self.micro.scale(factor),
            alcohol: self.alcohol.scale(factor),
            pod: self.pod * factor,
            pac: self.pac.scale(factor),
            texture: self.texture.scale(factor),
        }
    }

    fn add(&self, other: &Self) -> Self {
        Self {
            energy: self.energy + other.energy,
            solids: self.solids.add(&other.solids),
            micro: self.micro.add(&other.micro),
            alcohol: self.alcohol.add(&other.alcohol),
            pod: self.pod + other.pod,
            pac: self.pac.add(&other.pac),
            texture: self.texture.add(&other.texture),
        }
    }
}

impl AbsDiffEq for Composition {
    type Epsilon = f64;

    fn default_epsilon() -> Self::Epsilon {
        f64::default_epsilon()
    }

    fn abs_diff_eq(&self, other: &Self, epsilon: Self::Epsilon) -> bool {
        self.energy.abs_diff_eq(&other.energy, epsilon)
            && self.solids.abs_diff_eq(&other.solids, epsilon)
            && self.micro.abs_diff_eq(&other.micro, epsilon)
            && self.alcohol.abs_diff_eq(&other.alcohol, epsilon)
            && self.pod.abs_diff_eq(&other.pod, epsilon)
            && self.pac.abs_diff_eq(&other.pac, epsilon)
            && self.texture.abs_diff_eq(&other.texture, epsilon)
    }
}

impl Default for Composition {
    fn default() -> Self {
        Self::empty()
    }
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
mod tests {
    use std::collections::HashMap;

    use strum::IntoEnumIterator;

    use crate::tests::asserts::shadow_asserts::{assert_eq, assert_ne};
    use crate::tests::asserts::*;

    use crate::tests::assets::*;

    use super::*;
    use crate::{composition::*, error::Error};

    const FIELD_MODIFIERS: [fn(&mut Composition, f64); 7] = [
        |c, v| c.energy += v,
        |c, v| c.solids.milk.fats.total += v,
        |c, v| c.micro.salt += v,
        |c, v| c.alcohol.by_weight += v,
        |c, v| c.pod += v,
        |c, v| c.pac.sugars += v,
        |c, v| c.texture.stabilization += v,
    ];

    #[test]
    fn composition_field_count() {
        assert_eq!(Composition::new().iter().count(), 7);
    }

    #[test]
    fn composition_no_fields_missed() {
        assert_eq!(Composition::new().iter().count(), FIELD_MODIFIERS.len());
    }

    #[test]
    fn composition_empty() {
        let c = Composition::empty();
        assert_eq!(c, Composition::new());
        assert_eq!(c, Composition::default());

        assert_eq!(c.energy, 0.0);
        assert_eq!(c.solids, Solids::empty());
        assert_eq!(c.micro, Micro::empty());
        assert_eq!(c.alcohol, Alcohol::empty());
        assert_eq!(c.pod, 0.0);
        assert_eq!(c.pac, PAC::empty());
        assert_eq!(c.texture, Texture::empty());

        // An empty composition is equivalent to 100% water
        assert_eq!(c.water(), 100.0);
    }

    #[test]
    fn composition_field_update_methods() {
        let solids = Solids::new().milk(SolidsBreakdown::new().fats(Fats::new().total(5.0)));
        let micro = Micro::new().salt(0.5);
        let alcohol = Alcohol::new().by_weight(3.0);
        let pac = PAC::new().sugars(4.0).msnf_ws_salts(2.0);
        let texture = Texture::new().stabilization(0.8);

        let c = Composition::new()
            .energy(150.0)
            .solids(solids)
            .micro(micro)
            .alcohol(alcohol)
            .pod(1.5)
            .pac(pac)
            .texture(texture);

        assert_eq!(c.energy, 150.0);
        assert_eq!(c.solids, solids);
        assert_eq!(c.micro, micro);
        assert_eq!(c.alcohol, alcohol);
        assert_eq!(c.pod, 1.5);
        assert_eq!(c.pac, pac);
        assert_eq!(c.texture, texture);
    }

    #[test]
    fn composition_water() {
        assert_eq!(Composition::new().water(), 100.0);

        let with_solids = Composition::new().solids(Solids::new().other(SolidsBreakdown::new().others(10.0)));
        assert_eq!(with_solids.water(), 90.0);

        let with_alcohol = Composition::new().alcohol(Alcohol::new().by_weight(5.0));
        assert_eq!(with_alcohol.water(), 95.0);

        let with_both = Composition::new()
            .solids(Solids::new().other(SolidsBreakdown::new().others(10.0)))
            .alcohol(Alcohol::new().by_weight(5.0));
        assert_eq!(with_both.water(), 85.0);
    }

    #[test]
    fn composition_nan_values() {
        let comp = Composition::new();

        assert_eq!(comp.get(CompKey::Water), 100.0);
        assert_eq!(comp.get(CompKey::TotalSolids), 0.0);
        assert_eq!(comp.get(CompKey::TotalFats), 0.0);
        assert!(comp.get_ratio(RatioKey::EmulsifiersPerFat).is_nan());
        assert_eq!(comp.get_ratio(RatioKey::StabilizersPerWater), 0.0);
        assert_eq!(comp.get_ratio(RatioKey::AbsPAC), 0.0);

        let comp = Composition::new().solids(Solids::new().other(SolidsBreakdown::new().others(100.0)));

        assert_eq!(comp.get(CompKey::Water), 0.0);
        assert_eq!(comp.get(CompKey::TotalSolids), 100.0);
        assert!(comp.get_ratio(RatioKey::EmulsifiersPerFat).is_nan());
        assert!(comp.get_ratio(RatioKey::StabilizersPerWater).is_nan());
        assert!(comp.get_ratio(RatioKey::AbsPAC).is_nan());
    }

    #[test]
    fn composition_emulsifiers_per_fat() {
        let c = Composition::new()
            .micro(Micro::new().emulsifiers(Emulsifiers::new().lecithin(0.5)))
            .solids(Solids::new().milk(SolidsBreakdown::new().fats(Fats::new().total(10.0))));
        assert_eq!(c.emulsifiers_per_fat(), 5.0);
    }

    #[test]
    fn composition_stabilizers_per_water() {
        let c = Composition::new()
            .micro(Micro::new().stabilizers(Stabilizers::new().locust_bean_gum(0.9)))
            .solids(Solids::new().other(SolidsBreakdown::new().others(10.0)));
        // 0.9 / 90.0 * 100 == 1.0
        assert_eq!(c.stabilizers_per_water(), 1.0);
    }

    #[test]
    fn composition_absolute_pac() {
        let c = Composition::new()
            .pac(PAC::new().sugars(9.0))
            .solids(Solids::new().other(SolidsBreakdown::new().others(10.0)));
        // 9.0 / 90.0 * 100 == 10.0
        assert_eq!(c.absolute_pac(), 10.0);
    }

    /// A composition with 20g solids and 5g sugar-PAC per 100g (so 80g water), for evaporate tests.
    fn evaporate_test_comp() -> Composition {
        Composition::new()
            .energy(120.0)
            .pod(4.0)
            .pac(PAC::new().sugars(5.0))
            .solids(Solids::new().other(SolidsBreakdown::new().others(20.0)))
    }

    #[test]
    fn evaporate_scales_extensive_fields_and_reduces_water() {
        let c = evaporate_test_comp();
        // Remove 10g water per 100g of mix: everything extensive scales by 100 / (100 - 10).
        let k = 100.0 / 90.0;
        let evaporated = c.evaporate(10.0).unwrap();

        assert_eq_flt!(evaporated.get(CompKey::TotalSolids), 20.0 * k);
        assert_eq_flt!(evaporated.get(CompKey::Energy), 120.0 * k);
        assert_eq_flt!(evaporated.get(CompKey::POD), 4.0 * k);
        assert_eq_flt!(evaporated.get(CompKey::TotalPAC), 5.0 * k);
        // Water is derived, not scaled: (W - water_removed) · k == (80 - 10) · 100/90.
        assert_eq_flt!(evaporated.get(CompKey::Water), 70.0 * k);
    }

    #[test]
    fn evaporate_keeps_water_ratios_consistent() {
        let c = evaporate_test_comp();
        let evaporated = c.evaporate(10.0).unwrap();
        // AbsPAC = TotalPAC / Water · 100, both taken at the concentrated level.
        assert_eq_flt!(
            evaporated.get_ratio(RatioKey::AbsPAC),
            evaporated.get(CompKey::TotalPAC) / evaporated.get(CompKey::Water) * 100.0
        );
    }

    #[test]
    fn evaporate_zero_is_identity() {
        let c = evaporate_test_comp();
        assert_eq_flt!(c.evaporate(0.0).unwrap(), c, epsilon = COMPOSITION_EPSILON);
    }

    #[test]
    fn evaporate_to_exactly_available_water_is_dry() {
        // Removing all 80g of water per 100g is allowed and yields a fully dry composition.
        let evaporated = evaporate_test_comp().evaporate(80.0).unwrap();
        assert_eq_flt!(evaporated.get(CompKey::Water), 0.0);
    }

    #[test]
    fn evaporate_rejects_negative_non_finite_and_over_100() {
        let c = evaporate_test_comp();
        assert!(matches!(c.evaporate(-1.0), Err(Error::InvalidEvaporation(_))));
        assert!(matches!(c.evaporate(f64::NAN), Err(Error::InvalidEvaporation(_))));
        assert!(matches!(c.evaporate(100.0), Err(Error::InvalidEvaporation(_))));
    }

    #[test]
    fn evaporate_rejects_removing_more_than_available_water() {
        // Only 80g of water per 100g are present, so removing 80.1g is an error.
        let c = evaporate_test_comp();
        assert!(matches!(c.evaporate(80.1), Err(Error::InvalidEvaporation(_))));
    }

    #[test]
    fn composition_2_percent_milk_get() {
        let expected = HashMap::from([
            (CompKey::Energy, 50.4576),
            (CompKey::MilkFat, 2.0),
            (CompKey::MSNF, 8.82),
            (CompKey::MilkSNFS, 4.0131),
            (CompKey::MilkProteins, 3.3075),
            (CompKey::Casein, 2.646),
            (CompKey::Whey, 0.6615),
            (CompKey::MilkMinerals, 0.7056),
            (CompKey::MilkSolids, 10.82),
            (CompKey::TotalFats, 2.0),
            (CompKey::TotalSNF, 8.82),
            (CompKey::TotalSNFS, 4.0131),
            (CompKey::TotalProteins, 3.3075),
            (CompKey::TotalMinerals, 0.7056),
            (CompKey::TotalSolids, 10.82),
            (CompKey::Water, 89.18),
            (CompKey::Lactose, 4.8069),
            (CompKey::MilkSugars, 4.8069),
            (CompKey::TotalSugars, 4.8069),
            (CompKey::TotalArtificial, 0.0),
            (CompKey::TotalSweeteners, 4.8069),
            (CompKey::TotalCarbohydrates, 4.8069),
            (CompKey::POD, 0.769_104),
            (CompKey::PACsgr, 4.8069),
            (CompKey::PACmlk, 3.2405),
            (CompKey::TotalPAC, 8.0474),
            (CompKey::NetPAC, 8.0474),
            (CompKey::SaturatedFat, 1.3),
            (CompKey::TransFat, 0.07),
        ]);

        CompKey::iter().for_each(|key| assert_eq_flt!(COMP_2_MILK.get(key), *expected.get(&key).unwrap_or(&0.0)));
        assert_eq_6dp!(COMP_2_MILK.get_ratio(RatioKey::AbsPAC), 9.023_772);
    }

    #[allow(clippy::too_many_lines)]
    #[test]
    fn composition_get_all_keys() {
        // Build a composition with every field set to known non-zero values to exercise all
        // CompKey branches. Any key that maps to 0.0 (because it falls through to a default)
        // would cause unwrap() to fail below, making it easy to catch new unhandled keys.
        //
        // Per-category totals: milk=13, egg=4, cocoa=7, nut=4, other=10.5 -> TotalSolids=38.5
        // alcohol=2.5 -> Water = 100 - 38.5 - 2.5 = 59.0
        let milk = SolidsBreakdown::new()
            .fats(Fats::new().total(4.0).saturated(2.6).trans(0.14))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(5.0)))
            .proteins(MilkProteins::new().casein(2.4).whey(0.6))
            .minerals(0.7)
            .others(0.3);

        let egg = EggSolids::new()
            .white(SolidsBreakdown::new().minerals(0.2).others(0.8))
            .yolk(
                SolidsBreakdown::new()
                    .fats(Fats::new().total(2.0).saturated(0.56).trans(0.1))
                    .proteins(SimpleProteins::from_total(1.0)),
            );

        let cocoa = SolidsBreakdown::new()
            .fats(Fats::new().total(3.0).saturated(1.8).trans(0.2))
            .carbohydrates(Carbohydrates::new().sugars(Sugars::new().sucrose(2.0)))
            .proteins(SimpleProteins::from_total(1.0))
            .minerals(0.4)
            .others(0.6);

        let nut = SolidsBreakdown::new()
            .fats(Fats::new().total(2.0).saturated(0.18).trans(0.3))
            .proteins(SimpleProteins::from_total(1.0))
            .minerals(0.1)
            .others(0.9);

        let other = SolidsBreakdown::new()
            .fats(Fats::new().total(1.0).saturated(0.5).trans(0.4))
            .carbohydrates(
                Carbohydrates::new()
                    .sugars(
                        Sugars::new()
                            .glucose(1.0)
                            .fructose(1.0)
                            .galactose(1.0)
                            .maltose(1.0)
                            .trehalose(1.0),
                    )
                    .polyols(Polyols::new().erythritol(0.2).maltitol(0.4).sorbitol(0.6).xylitol(0.8))
                    .fiber(Fibers::new().inulin(0.4).oligofructose(0.6)),
            )
            .artificial_sweeteners(
                ArtificialSweeteners::new()
                    .aspartame(0.05)
                    .cyclamate(0.06)
                    .saccharin(0.07)
                    .sucralose(0.08)
                    .steviosides(0.09)
                    .mogrosides(0.15),
            )
            .proteins(SimpleProteins::from_total(0.5))
            .minerals(0.3)
            .others(0.2);

        let c = Composition::new()
            .energy(100.0)
            .solids(Solids::new().milk(milk).egg(egg).cocoa(cocoa).nut(nut).other(other))
            .micro(
                Micro::new()
                    .salt(0.3)
                    .emulsifiers(
                        Emulsifiers::new()
                            .lecithin(0.6)
                            .gum_arabic(0.1)
                            .mono_and_diglycerides(0.2)
                            .distilled_monoglycerides(0.3)
                            .polysorbate_80(0.4),
                    )
                    .stabilizers(
                        Stabilizers::new()
                            .cornstarch(0.01)
                            .tapioca_starch(0.02)
                            .pectin(0.03)
                            .gelatin(0.04)
                            .locust_bean_gum(0.05)
                            .guar_gum(0.06)
                            .carrageenans(0.07)
                            .carboxymethyl_cellulose(0.08)
                            .xanthan_gum(0.09)
                            .sodium_alginate(0.10)
                            .tara_gum(0.11),
                    ),
            )
            .alcohol(Alcohol::new().by_weight(2.5))
            .pod(5.0)
            .pac(
                PAC::new()
                    .sugars(6.0)
                    .salt(1.0)
                    .msnf_ws_salts(2.0)
                    .alcohol(0.5)
                    .hardness_factor(1.0),
            );

        let abv = c.alcohol.to_abv(); // abw_to_abv(2.5)

        #[rustfmt::skip]
        let expected = HashMap::from([
            (CompKey::Energy,             100.0),
            // Milk
            (CompKey::MilkFat,              4.0),
            (CompKey::MSNF,                 9.0),   // milk.snf()  = 13 - 4
            (CompKey::MilkSugars,           5.0),   // lactose
            (CompKey::MilkSNFS,             4.0),   // milk.snfs() = 9 - 5 (lactose)
            (CompKey::MilkProteins,         3.0),
            (CompKey::Casein,               2.4),
            (CompKey::Whey,                 0.6),
            (CompKey::MilkMinerals,         0.7),
            (CompKey::MilkSolids,          13.0),
            // Cocoa
            (CompKey::CocoaButter,          3.0),
            (CompKey::CocoaSNF,             4.0),   // cocoa.snf() = 7-3
            (CompKey::CocoaSolids,          7.0),   // cocoa.total()
            // Nut
            (CompKey::NutFat,               2.0),
            (CompKey::NutSNF,               2.0),   // nut.snf() = 4-2
            (CompKey::NutSolids,            4.0),   // nut.total()
            // Egg
            (CompKey::EggFat,               2.0),
            (CompKey::EggSNF,               2.0),   // egg.snf() = 4-2
            (CompKey::EggProteins,          1.0),
            (CompKey::WhiteProteins,        0.0),
            (CompKey::YolkProteins,         1.0),
            (CompKey::WhiteSolids,          1.0),   // egg.white.total() = 0.2+0.8
            (CompKey::YolkSolids,           3.0),   // egg.yolk.total() = 2+1
            (CompKey::EggSolids,            4.0),   // egg.total()
            // Other
            (CompKey::OtherFats,            1.0),
            (CompKey::OtherSNFS,            4.5),   // other.snfs() = (10.5-1) - 5.0 (sugars)
            // Totals
            (CompKey::TotalFats,           12.0),  // 4+2+3+2+1
            (CompKey::TotalSNF,            26.5),  // 38.5 - 12.0
            (CompKey::TotalSNFS,           14.5),  // 26.5 - 12.0 (TotalSugars)
            (CompKey::TotalProteins,        6.5),   // 3+1+1+1+0.5
            (CompKey::TotalMinerals,        1.7),   // 0.7+0.2+0.4+0.1+0.3
            (CompKey::TotalSolids,         38.5),  // 13+4+7+4+10.5
            (CompKey::Water,               59.0),  // 100 - 38.5 - 2.5
            // Carbohydrates
            (CompKey::Inulin,               0.4),
            (CompKey::Oligofructose,        0.6),
            (CompKey::TotalFiber,           1.0),   // 0.4 (inulin) + 0.6 (oligofructose)
            (CompKey::Glucose,              1.0),
            (CompKey::Fructose,             1.0),
            (CompKey::Galactose,            1.0),
            (CompKey::Sucrose,              2.0),
            (CompKey::Lactose,              5.0),
            (CompKey::Maltose,              1.0),
            (CompKey::Trehalose,            1.0),
            (CompKey::TotalSugars,         12.0),  // 1+1+1+2+5+1+1
            (CompKey::Erythritol,           0.2),
            (CompKey::Maltitol,             0.4),
            (CompKey::Sorbitol,             0.6),
            (CompKey::Xylitol,              0.8),
            (CompKey::TotalPolyols,         2.0),   // 0.2+0.4+0.6+0.8
            (CompKey::TotalCarbohydrates,  15.0),  // 12 (sugars) + 2 (polyols) + 1 (fiber)
            (CompKey::Aspartame,            0.05),
            (CompKey::Cyclamate,            0.06),
            (CompKey::Saccharin,            0.07),
            (CompKey::Sucralose,            0.08),
            (CompKey::Steviosides,          0.09),
            (CompKey::Mogrosides,           0.15),
            (CompKey::TotalArtificial,      0.5),   // 0.05+0.06+0.07+0.08+0.09+0.15
            (CompKey::TotalSweeteners,     14.5),  // 12 + 2 + 0.5
            // Alcohol and Micro
            (CompKey::Alcohol,              2.5),
            (CompKey::ABV,                  abv),
            (CompKey::Salt,                 0.3),
            (CompKey::Lecithin,             0.6),
            (CompKey::GumArabic,            0.1),
            (CompKey::MonoAndDiglycerides,  0.2),
            (CompKey::DistilledMonoglycerides, 0.3),
            (CompKey::Polysorbate80,        0.4),
            (CompKey::TotalEmulsifiers,     1.6),   // 0.6+0.1+0.2+0.3+0.4
            (CompKey::Cornstarch,           0.01),
            (CompKey::TapiocaStarch,        0.02),
            (CompKey::Pectin,               0.03),
            (CompKey::Gelatin,              0.04),
            (CompKey::LocustBeanGum,        0.05),
            (CompKey::GuarGum,              0.06),
            (CompKey::Carrageenans,         0.07),
            (CompKey::CarboxymethylCellulose, 0.08),
            (CompKey::XanthanGum,           0.09),
            (CompKey::SodiumAlginate,       0.10),
            (CompKey::TaraGum,              0.11),
            (CompKey::TotalStabilizers,     0.66),  // 0.01+0.02+...+0.11
            // POD and PAC
            (CompKey::POD,                  5.0),
            (CompKey::PACsgr,               6.0),
            (CompKey::PACslt,               1.0),
            (CompKey::PACmlk,               2.0),
            (CompKey::PACalc,               0.5),
            (CompKey::TotalPAC,             9.5),
            (CompKey::HF,                   1.0),
            (CompKey::NetPAC,               8.5),   // TotalPAC - HF
            // Saturated and Trans Fat
            (CompKey::SaturatedFat,         5.64),  // 2.6 + 0.56 + 1.8 + 0.18 + 0.5
            (CompKey::TransFat,             1.14),  // 0.14 + 0.1 + 0.2 + 0.3 + 0.4
        ]);

        // unwrap (not unwrap_or) so that any newly added CompKey not in the map panics the test
        CompKey::iter().for_each(|key| assert_eq_flt!(c.get(key), *expected.get(&key).unwrap()));

        // Ratio keys are read via `get_ratio`, not `get`; assert them separately.
        assert_eq_flt!(c.get_ratio(RatioKey::EmulsifiersPerFat), 1.6 / 12.0 * 100.0);
        assert_eq_flt!(c.get_ratio(RatioKey::StabilizersPerWater), 0.66 / 59.0 * 100.0);
        assert_eq_flt!(c.get_ratio(RatioKey::AbsPAC), 9.5 / 59.0 * 100.0);
    }

    #[test]
    fn composition_from_combination_empty() {
        assert_eq!(Composition::from_combination(&[]).unwrap(), Composition::empty());
    }

    #[test]
    fn composition_from_combination_zero_total() {
        let c = Composition::new().energy(100.0).pod(2.0);
        assert_eq!(Composition::from_combination(&[(c, 0.0)]).unwrap(), Composition::empty());
    }

    #[test]
    fn composition_from_combination_single() {
        let c = Composition::new()
            .energy(100.0)
            .solids(Solids::new().other(SolidsBreakdown::new().others(10.0)))
            .pod(2.0);
        let result = Composition::from_combination(&[(c, 1.0)]).unwrap();
        assert_abs_diff_eq!(result, c);
    }

    #[test]
    fn composition_from_combination_two_equal_weights() {
        let a = Composition::new()
            .energy(100.0)
            .solids(Solids::new().other(SolidsBreakdown::new().others(20.0)));
        let b = Composition::new()
            .energy(60.0)
            .solids(Solids::new().other(SolidsBreakdown::new().others(10.0)));

        let result = Composition::from_combination(&[(a, 1.0), (b, 1.0)]).unwrap();
        assert_eq!(result.energy, 80.0);
        assert_eq!(result.solids.other.others, 15.0);
    }

    #[test]
    fn composition_from_combination_error() {
        let c = Composition::new();
        assert!(matches!(Composition::from_combination(&[(c, -1.0)]), Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn f64_scale_components() {
        assert_eq!(ScaleComponents::scale(&3.0, 0.5), 1.5);
        assert_eq!(ScaleComponents::add(&3.0, &0.5), 3.5);
    }

    #[test]
    fn composition_scale() {
        let c = Composition::new()
            .energy(100.0)
            .solids(Solids::new().other(SolidsBreakdown::new().others(20.0)))
            .micro(Micro::new().salt(1.0))
            .alcohol(Alcohol::new().by_weight(4.0))
            .pod(2.0)
            .pac(PAC::new().sugars(8.0));

        let scaled = c.scale(0.5);
        assert_eq!(scaled.energy, 50.0);
        assert_eq!(scaled.solids.other.others, 10.0);
        assert_eq!(scaled.micro.salt, 0.5);
        assert_eq!(scaled.alcohol.by_weight, 2.0);
        assert_eq!(scaled.pod, 1.0);
        assert_eq!(scaled.pac.sugars, 4.0);
    }

    #[test]
    fn composition_add() {
        let a = Composition::new()
            .energy(100.0)
            .solids(Solids::new().other(SolidsBreakdown::new().others(20.0)))
            .micro(Micro::new().salt(1.0))
            .alcohol(Alcohol::new().by_weight(4.0))
            .pod(2.0)
            .pac(PAC::new().sugars(8.0))
            .texture(Texture::new().stabilization(0.5));
        let b = Composition::new()
            .energy(50.0)
            .solids(Solids::new().milk(SolidsBreakdown::new().proteins(MilkProteins::new().casein(5.0))))
            .micro(Micro::new().stabilizers(Stabilizers::new().locust_bean_gum(0.2)))
            .alcohol(Alcohol::new().by_weight(1.0))
            .pod(1.0)
            .pac(PAC::new().msnf_ws_salts(3.0))
            .texture(Texture::new().stabilization(0.7));

        let sum = a.add(&b);
        assert_eq!(sum.energy, 150.0);
        assert_eq!(sum.solids.other.others, 20.0);
        assert_eq!(sum.solids.milk.proteins.total(), 5.0);
        assert_eq!(sum.micro.salt, 1.0);
        assert_eq!(sum.micro.stabilizers.locust_bean_gum, 0.2);
        assert_eq!(sum.alcohol.by_weight, 5.0);
        assert_eq!(sum.pod, 3.0);
        assert_eq!(sum.pac.sugars, 8.0);
        assert_eq!(sum.pac.msnf_ws_salts, 3.0);
        assert_eq!(sum.texture.stabilization, 1.2);
    }

    #[test]
    fn composition_abs_diff_eq() {
        let a = Composition::new()
            .energy(100.0)
            .solids(Solids::new().milk(SolidsBreakdown::new().fats(Fats::new().total(5.0))))
            .micro(Micro::new().salt(1.0))
            .alcohol(Alcohol::new().by_weight(3.0))
            .pod(2.0)
            .pac(PAC::new().sugars(4.0))
            .texture(Texture::new().stabilization(0.5));
        let b = a;
        let mut c = b;

        for v in [a, b, c] {
            assert_ne!(v.energy, 0.0);
            assert_ne!(v.solids.milk.fats.total, 0.0);
            assert_ne!(v.micro.salt, 0.0);
            assert_ne!(v.alcohol.by_weight, 0.0);
            assert_ne!(v.pod, 0.0);
            assert_ne!(v.pac.sugars, 0.0);
        }

        assert_abs_diff_eq!(a, b);
        assert_abs_diff_eq!(a, c);

        for field_modifier in FIELD_MODIFIERS {
            assert_abs_diff_eq!(a, c);
            field_modifier(&mut c, 1e-10);
            assert_abs_diff_ne!(a, c);
            field_modifier(&mut c, -1e-10);
            assert_abs_diff_eq!(a, c);
        }
    }

    // --- Validate ---

    #[test]
    fn validate_ok_for_empty() {
        assert!(Composition::empty().validate().is_ok());
    }

    #[test]
    fn validate_ok_for_valid_values() {
        let c = Composition::new()
            .energy(250.0)
            .solids(Solids::new().milk(SolidsBreakdown::new().fats(Fats::new().total(10.0))))
            .micro(Micro::new().salt(0.5))
            .alcohol(Alcohol::new().by_weight(2.0))
            .pod(80.0)
            .pac(PAC::new().sugars(6.0))
            .texture(Texture::new().stabilization(0.5));
        assert!(c.validate().is_ok());
    }

    #[test]
    fn validate_err_for_each_negative_field() {
        for field_modifier in FIELD_MODIFIERS {
            let mut c = Composition::empty();
            field_modifier(&mut c, -1.0);
            assert!(matches!(c.validate(), Err(Error::CompositionNotPositive(_))));
        }
    }

    #[test]
    fn validate_err_when_solids_plus_alcohol_exceeds_100() {
        let c = Composition::new()
            .solids(Solids::new().milk(SolidsBreakdown::new().others(60.0)))
            .alcohol(Alcohol::new().by_weight(41.0));
        assert!(matches!(c.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_on_invalid_solids() {
        let c = Composition::new()
            .solids(Solids::new().milk(SolidsBreakdown::new().fats(Fats::new().total(10.0).saturated(11.0))));
        assert!(matches!(c.validate(), Err(Error::InvalidComposition(_))));
    }

    #[test]
    fn validate_err_on_invalid_micro() {
        let c = Composition::new().micro(Micro::new().salt(-1.0));
        assert!(matches!(c.validate(), Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn validate_err_on_invalid_alcohol() {
        let c = Composition::new().alcohol(Alcohol::new().by_weight(101.0));
        assert!(matches!(c.validate(), Err(Error::CompositionNotWithin100Percent(_))));
    }

    #[test]
    fn validate_err_on_invalid_pac() {
        let c = Composition::new().pac(PAC::new().sugars(-1.0));
        assert!(matches!(c.validate(), Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn validate_err_on_invalid_texture() {
        let c = Composition::new().texture(Texture::new().stabilization(-0.1));
        assert!(matches!(c.validate(), Err(Error::CompositionNotPositive(_))));
    }

    #[test]
    fn validate_into_returns_self_when_valid() {
        let c = Composition::new().energy(100.0).pod(50.0);
        let result = c.validate_into();
        assert!(result.is_ok());
        assert_eq!(result.unwrap().energy, 100.0);
    }

    #[test]
    fn validate_into_returns_err_when_invalid() {
        assert!(Composition::new().energy(-1.0).validate_into().is_err());
    }
}
