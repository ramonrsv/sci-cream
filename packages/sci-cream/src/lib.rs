/*!
`sci-cream` is a Rust library that facilitates the mathematical analysis of ice cream mixes and
their properties. It includes a comprehensive system to represent the [composition of ingredients
and ice cream mixes](#ingredientmix-composition), a system to [define ingredients via user-friendly
specifications](#ingredient-specifications), an expansive collection of [ingredient
definitions][data/ingredients] that can optionally be included as embedded data, an in-memory
ingredient database that can be used to look up ingredient definitions, a system to calculate
the properties of ice cream mixes based on their composition, and an [automatic recipe balancing
feature](#automatic-recipe-balancing) that facilitates formulating mixes to meet specific
compositional targets. It has [support for WebAssembly](#wasm-interoperability), including
TypeScript bindings and utilities to facilitate JS <-> WASM interoperability, allowing it to be used
in web applications. The [Sci-Cream](https://www.sci-cream.ca) ice cream calculator is built on
`sci-cream`. Lastly, the library includes [documentation and literature references](crate::docs)
for ice cream science concepts which are useful for understanding this library.

# Usage

Add `sci-cream` as a dependency in your `Cargo.toml`:

```toml
[dependencies]
sci-cream = "0.0.10"
```

<br>

Then, for example, you can use the library to instantiate an [`IngredientDatabase`] pre-seeded with
embedded ingredient data, and then create a [`Recipe`] from a const recipe format and the database.
This looks up the ingredients by name in the database, to access their full [`Composition`]s used to
calculate the composition and properties of the mix.

<br>

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::docs::main_recipe;
use sci_cream::{CompKey::*, FpdKey::*, IngredientDatabase, Recipe};

let db = IngredientDatabase::new_seeded_from_embedded_data();

let recipe = Recipe::from_const_recipe(
    Some("Chocolate Ice Cream".into()),
    &[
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
    ],
    &db,
)?;
# Ok(()) }
```

<br>

The [`Recipe`] can then be used to calculate the properties of the mix, which are returned in a
[`MixProperties`] struct. This struct contains a wide range of properties, including compositional
properties like grams of each component per 100g of mix, as well as functional properties like
[freezing point depression](crate::docs#freezing-point-depression), hardness at different
temperatures, and more. These properties can be accessed via [`MixProperties::get`], using the
appropriate keys from either [`CompKey`] or [`FpdKey`].

<br>

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::{asserts::assert_eq_4dp, docs::main_recipe};
# use sci_cream::{CompKey::*, FpdKey::*, RatioKey::*, IngredientDatabase, Recipe};
# let db = IngredientDatabase::new_seeded_from_embedded_data();
# let recipe = Recipe::from_light_recipe(None, &main_recipe!(), &db)?;
let mix_properties = recipe.calculate_mix_properties()?;

for (key, value) in [
    (Energy.into(), 231.9144), // kcal per 100g
    (MilkFat.into(), 13.6367), // grams per 100g
    (Lactose.into(), 4.8171), // ...
    (MSNF.into(), 8.8387),
    (MilkProteins.into(), 3.3145),
    (MilkSolids.into(), 22.4754),
    (CocoaButter.into(), 1.0527),
    (CocoaSNF.into(), 3.387),
    (Glucose.into(), 6.7675),
    (Fructose.into(), 5.2309),
    (TotalSugars.into(), 16.8155),
    (ABV.into(), 0.3579), // Alcohol-by-volume %
    (Salt.into(), 0.0817),
    (TotalSolids.into(), 40.6413),
    (Water.into(), 59.0751),
    (POD.into(), 15.2342),
    (PACsgr.into(), 27.614),
    (PACmlk.into(), 3.2474),
    (PACalc.into(), 2.1067),
    (TotalPAC.into(), 33.4463),
    (AbsPAC.into(), 56.6165), // TotalPAC / Water
    (HF.into(), 7.0441),
    (FPD.into(), -3.6032), // °C
    (DrawTemp.into(), -6.1808), // °C
    (ServingTemp.into(), -13.598), // °C
] {
    assert_eq_4dp!(mix_properties.get(key), value);
}
# Ok(()) }
```

<br>

[`MixProperties::fpd`] contains an [`FPD`] struct which, in addition to the properties accessible
via [`FpdKey`], also contains [`Curves`] with detailed data about the [freezing point depression
curves](crate::docs#freezing-point-depression-curve) of the mix. This can be accessed like this:

<br>

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::{asserts::assert_eq_flt, docs::main_recipe};
# use sci_cream::{CompKey::*, FpdKey::*, IngredientDatabase, Recipe};
# let db = IngredientDatabase::new_seeded_from_embedded_data();
# let recipe = Recipe::from_light_recipe(None, &main_recipe!(), &db)?;
# let mix_properties = recipe.calculate_mix_properties()?;
let curves = &mix_properties.fpd.curves;

assert_eq!(curves.frozen_water.len(), 100);
assert_eq!(curves.hardness.len(), 100);
assert_eq_flt!(curves.frozen_water[0].temp, mix_properties.get(FPD.into()));
assert_eq_flt!(curves.hardness[75].temp, mix_properties.get(ServingTemp.into()));
# Ok(()) }
```
<br>

The data in [`Curves`] can be used to create visualizations of the freezing point depression
behavior of the mix, including the relationship between temperature and frozen water content, and
the relationship between temperature and estimated hardness. For example, the graph below shows the
frozen water and hardness curves:

<br>

![FPD Graph][fpd-graph-png]

<br>

# Features

The library has the following features that enable optional functionality:

- `data`: Enables embedded ingredient definitions data from [`data/ingredients`][data/ingredients],
  accessible via the [`data`] module, e.g.
  [`get_all_spec_entries`](crate::data::get_all_spec_entries). This can be used to access
  pre-defined [`SpecEntry`]s, in most cases obviating the need for users to define their own.
  If the `database` feature is enabled, it can also be used to seed an [`IngredientDatabase`] via
  [`IngredientDatabase::new_seeded_from_embedded_data`]. This feature is enabled by default.
- `database`: Enables the [`IngredientDatabase`] struct and related functionality, which provides
  an in-memory database of [`Ingredient`]s that can be looked up by name. It can be seeded with
  [`Ingredient`]s and [`SpecEntry`]s defined by the user. Alternatively, if the `data` feature
  is enabled, it can be seeded with the embedded ingredient definitions data via
  [`IngredientDatabase::new_seeded_from_embedded_data`]. This feature is enabled by default.
- `wasm`: Enables WebAssembly support, including TypeScript bindings via
  [`wasm-bindgen`](https://crates.io/crates/wasm-bindgen) and
  [`wasm-pack`](https://drager.github.io/wasm-pack/book/), and utilities to facilitate JS <-> WASM
  interoperability. This allows the library to be used in web applications. See [WASM
  Interoperability](#wasm-interoperability) for more information. This feature is not enabled by
  default.
- `schema`: Enables [`spec_entry_schema`](specs::spec_entry_schema), the JSON schema of a
  [`SpecEntry`], for tools that show or edit the specs without the crate, e.g. the web app. This
  feature is not enabled by default.

# Ingredient/Mix Composition

The composition of an ingredient or mix is the most fundamental representation of its properties;
it directly represents many key quantities and aspects that are relevant to the formulation of ice
cream mixes, e.g. fat and sugar content, milk solids non-fat (MSNF), sweetness as [Potere
Dolcificante (POD)](crate::docs#pod), [PAC](crate::docs#pac-afp-fpdf-se), energy in kcal, etc., and
is the basis for all further calculation and analyses, e.g. [Freezing Point Depression
(FPD)](crate::docs#freezing-point-depression) calculations. It is the core of the functionality of
this library.

[`Composition`] is the top-level struct that holds the full breakdown of the composition of an
ingredient or mix, including various sub-structs that represent different aspects of the
composition, e.g. [`SolidsBreakdown`], [`Fats`], [`Carbohydrates`], [`Sugars`], etc. Most values are
expressed in terms of grams per 100g of total ingredient/mix, with some exceptions, e.g. POD and PAC
are expressed as a sucrose equivalence, energy is expressed in kcal per 100g, Abs.PAC is expressed
as a ratio, etc. See the [`composition`] module and each type's documentation for more details.

Due to the complexity and level of detail of these types, they are primarily intended for
internal use within the library, and to be constructed internally from more user-friendly input
types; see [Ingredient Specifications](#ingredient-specifications). They are not necessarily
intended to be constructed directly by users, but they are left public and can be used directly if
needed for advanced use cases not covered by the library. See the [`composition`] module for more
details and examples of how to construct and use these types.

<a id="composition-example"></a>
As an example, the code snippet below shows how to construct a [`Composition`] for '2% Milk',
utilizing various sub-structs, their calculations methods, e.g. [`to_pod`](Carbohydrates::to_pod),
[`to_pac`](Carbohydrates::to_pac), [`energy`](SolidsBreakdown::energy), etc. and several constants
from the [`constants`] module, e.g. [`STD_MSNF_IN_MILK_SERUM`], [`STD_LACTOSE_IN_MSNF`], etc.

<br>

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::asserts::{assert_eq_4dp, assert_eq_flt};
use sci_cream::{CompKey, composition::*, constants::{composition::dairy::{*, milk::*}, pac}};

let msnf = (100.0 - 2.0) * STD_MSNF_IN_MILK_SERUM;
let lactose = msnf * STD_LACTOSE_IN_MSNF;
let proteins = msnf * STD_PROTEIN_IN_MSNF;

let milk_solids = MilkSolids::new()
    .fats(
        Fats::new()
            .total(2.0)
            .saturated(2.0 * STD_SATURATED_FAT_IN_MILK_FAT)
            .trans(2.0 * STD_TRANS_FAT_IN_MILK_FAT),
    )
    .carbohydrates(Carbohydrates::new().sugars(Sugars::new().lactose(lactose)))
    .proteins(
        MilkProteins::new()
            .casein(proteins * STD_CASEIN_PROTEIN_IN_MSNF_PROTEIN)
            .whey(proteins * STD_WHEY_PROTEIN_IN_MSNF_PROTEIN),
    )
    .minerals(msnf - lactose - proteins);

let pod = milk_solids.carbohydrates.to_pod()?;
let pac = PAC::new()
    .sugars(milk_solids.carbohydrates.to_pac()?)
    .msnf_ws_salts(msnf * pac::MSNF_WS_SALTS / 100.0);

// Composition for 2% milk
let comp = Composition::new()
    .energy(milk_solids.energy()?)
    .solids(Solids::new().milk(milk_solids))
    .pod(pod)
    .pac(pac);

assert_eq_4dp!(comp.get(CompKey::Energy), 50.4576);
assert_eq_flt!(comp.get(CompKey::MilkFat), 2.0);
assert_eq_4dp!(comp.get(CompKey::Lactose), 4.8069);
assert_eq_flt!(comp.get(CompKey::MSNF), 8.82);
assert_eq_4dp!(comp.get(CompKey::MilkProteins), 3.3075);
// ...
# Ok(()) }
```

# Ingredient Specifications

An [`Ingredient`] is defined chiefly by its [`Composition`], which is used to calculate its
contributions to the overall properties of a mix. The [`Composition`] struct is very complex and
subject to change as more tracking and properties are added, which makes directly defining it for
each ingredient very cumbersome and error-prone, to the point of being impractical.

Instead, we define various specifications or "specs" that provide greatly simplified interfaces for
defining ingredients of different common categories, such as dairy, sweeteners, fruits, etc. These
specs are then internally converted into the full [`Composition`] struct using a multitude of
researched calculation and typical composition data. This allows for much easier and more intuitive
ingredient definitions, while still providing accurate and detailed composition data for
calculations. See the [`specs`] module for more details about the different specs that are
available, and examples of how to use them.

<a id="dairy-spec-example"></a>
As an example, the code snippet below shows how to define a [`Composition`] for _'2% Milk'_ using
the [`DairySimpleSpec`], which only requires the user to specify the fat content. The resulting
composition is equivalent to the one constructed in the [previous example](#composition-example).

<br>

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::asserts::{assert_eq_4dp, assert_eq_flt};
use sci_cream::{CompKey::*, composition::ToComposition, specs::DairySimpleSpec};

let dairy_spec = DairySimpleSpec {
    fat: 2.0,
    msnf: None,
    protein: None,
    sucrose: None,
    lactose_free: None,
    solids_source: None,
};

let comp = dairy_spec.to_composition()?;

assert_eq_4dp!(comp.get(Energy), 50.4576);
assert_eq_flt!(comp.get(MilkFat), 2.0);
assert_eq_4dp!(comp.get(Lactose), 4.8069);
assert_eq_flt!(comp.get(MSNF), 8.82);
assert_eq_4dp!(comp.get(MilkProteins), 3.3075);
// ...
# Ok(()) }
```

<br>

Specs can also be deserialized from JSON format - they are actually designed to be most
user-friendly when defined in JSON. This allows them to be easily defined in external files, stored
in databases, sent over APIs, etc. See the documentation of each spec for more details and examples
of how to define them in JSON. More expansively, the built-in ingredient definitions in
[`data/ingredients`][data/ingredients] serve as good examples. Each is authored as markdown with a
JSON spec block plus a comment body, codegen'd to JSON [`SpecEntry`]s in
[`data/ingredients/generated`][data/ingredients/generated] and embedded in the crate.

<a id="ingredient-spec-dairy-json-example"></a>
For example, `"DairySimpleSpec": { "fat": 2 }` is the JSON representation of the [`DairySimpleSpec`]
[example above](#dairy-spec-example) for _'2% Milk'_. Typically they are defined as
[`IngredientSpec`]s that include the ingredient name and category as well. Below is an example for
a _'2% Milk'_ ingredient.

```json
{
  "name": "2% Milk",
  "category": "Dairy",
  "DairySimpleSpec": { "fat": 2 }
}
```

<br>

<a id="ingredient-spec-sweetener-json-example"></a>
Below is an example of a more complex [`SweetenerSpec`] for _'Splenda (Sucralose)'_. This spec
has several more fields, including [`sweeteners`](SweetenerSpec::sweeteners) holding a
[`Sweeteners`] struct which itself is relatively complex, as well as [`basis`](SweetenerSpec::basis)
for [`CompositionBasis`] specification, and [`Scaling`] and [`Unit`] specifiers for some fields like
[`pod`](SweetenerSpec::pod) and [`pac`](SweetenerSpec::pac). See the [`specs::units`] module for
more details about composition basis, units, and scaling. The markdown ingredient definitions
include comments that detail how the values in the spec were determined.

```json
{
  "name": "Splenda (Sucralose)",
  "category": "Sweetener",
  "SweetenerSpec": {
    "sweeteners": {
      "sugars": { "glucose": 55.0 },
      "artificial": { "sucralose": 1.32 }
    },
    "other_carbohydrates": 38.68,
    "ByTotalWeight": { "water": 5 },
    "pod": { "OfWhole": 840 },
    "pac": { "OfWhole": { "grams": 112.6 } }
  },
  "comments": "POD value taken from..."
}
```
_"POD value taken from the manufacturer's suggested 2tsp:1packet sugar to sweetener conversion,
where a teaspoon of granulated sugar is 4.2g (see
[`constants::density::GRAMS_IN_TEASPOON_OF_SUGAR`]) and a packet is 1g (from the manufacturer's
packaging and empirically measured with a 0.01g precision scale). The composition is inferred from
the ingredient list, assuming 55% dextrose, ~40% maltodextrin, 5% water, and enough sucralose to
reach a POD of 840 (works out to ~1.32% using a POD of 11 for maltodextrin). PAC is calculated for
55% dextrose and 40% Maltodextrin 10 DE with a PAC of 18. Energy is calculated internally from the
composition. <https://www.splenda.com/product/splenda-sweetener-packets/>"_

[`AliasSpec`] and [`CompositeSpec`] are "dependent" specs that allow ingredient specs to reference
other ingredient specs, either as aliases or as components of a composite ingredient. This allows
for more modular and reusable ingredient definitions, e.g. "Whole Milk" can be defined as an alias
of "3.25% Milk", stabilizer blends can be defined as parts of existing stabilizer ingredients, etc.
Since these specs reference other ingredient specs, they cannot be directly converted into a
[`Composition`] or [`Ingredient`] on their own, but instead need to lookup the ingredient specs they
reference in order to access their [`Composition`]. This is done via the [`ResolveComposition`] and [`ResolveIntoIngredient`] traits which take an [`IngredientGetter`] that allows them to look up spec
dependencies. [`IngredientDatabase`] implements this trait.

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::asserts::assert_eq_4dp;
# use sci_cream::{
#     composition::{CompKey::*, ResolveComposition},
#     data::get_all_independent_ingredient_specs,
#     database::IngredientDatabase,
#     resolution::IngredientGetter,
#     specs::{AliasSpec, Basis, ComponentSource::Named, CompositeSpec, SpecEntry},
# };
#
let db = IngredientDatabase::new_seeded_from_specs(
    get_all_independent_ingredient_specs()
        .into_iter()
        .map(SpecEntry::Ingredient)
        .collect::<Vec<_>>()
        .as_slice(),
)?;

let whole_milk_spec = AliasSpec {
    alias: "Whole Milk".into(),
    for_name: "3.25% Milk".into(),
};

assert_eq!(
    whole_milk_spec.resolve_composition(&db)?,
    db.get_ingredient_by_name("3.25% Milk")?.composition
);

let stabilizer_blend_spec = CompositeSpec {
    components: Basis::ByParts(vec![
        (Named("Locust Bean Gum".to_string()), 4.0),
        (Named("Guar Gum".to_string()), 2.0),
        (Named("Lambda Carrageenan".to_string()), 1.0),
    ]),
};

let comp = stabilizer_blend_spec.resolve_composition(&db)?;
assert_eq!(comp.get(TotalStabilizers), 100.0);

let stabs = comp.micro.stabilizers;
assert_eq_4dp!(stabs.locust_bean_gum, 57.1429);
assert_eq_4dp!(stabs.guar_gum, 28.5714);
assert_eq_4dp!(stabs.carrageenans, 14.2857);
# Ok(()) }
```

These specs can also be easily defined in JSON format. The equivalent of the above examples is:

```json
{
  { "alias": "Whole Milk", "for": "3.25% Milk" },
  {
    "name": "Stabilizer Blend",
    "category": "Stabilizer",
    "CompositeSpec": {
      "ByParts": [
        ["Locust Bean Gum", 4],
        ["Guar Gum", 2],
        ["Lambda Carrageenan", 1]
      ]
    }
  },
}
```

# Automatic Recipe Balancing

The library includes functionality to automatically balance recipes to meet specified targets for
certain [`CompKey`] and [`RatioKey`] properties. This greatly simplifies the process of formulating
recipes to meet specific compositional targets, e.g. a certain percentage of MSNF, POD, PAC, milk
and total fat contents, etc. Often the desired targets for a recipe are disparate and cannot be met
exactly within the constraints of the ingredients being used, in which case the balancing algorithm
tries to minimize the overall relative error to the targets.

The balancing tradeoffs can be configured by assigning different [`Priority`]s to different targets,
which the algorithm takes into account, sacrificing lower priority targets more if needed to meet
higher priority ones. Sometimes balancing targets can be unsound, e.g. asking for a milk fat content
higher than the fat content of the fattiest ingredient being used. These issues can be detected
via [`validate_balancing_targets`], which returns a full [`BalancingReport`] detailing any issues
found with the targets and ingredients being used.

See the [`balancing`] module and its documentation for more details about the balancing feature. As
an example, the code snippet below shows how to balance a dark chocolate ice cream recipe, which is
typically a tricky recipe to balance and requires careful tradeoffs to meet common targets:

```
# fn main() -> Result<(), Box<dyn std::error::Error>> {
# use sci_cream::{asserts::{assert_eq_4dp, assert_eq_flt}, docs::recipe_for_balancing};
# use sci_cream::{
#   CompKey::*, RatioKey::*, FpdKey::*,
#   IngredientDatabase, Recipe, BalanceKey, Priority::{self, *}};
#
# let db = IngredientDatabase::new_seeded_from_embedded_data();
# let recipe = Recipe::from_light_recipe(None, &recipe_for_balancing!(), &db)?;
#
# let not_total_fats = |key: &BalanceKey| !matches!(key, BalanceKey::Comp(TotalFats));
# let assert_recipe_matches = |recipe: &Recipe, expected: &[(&str, f64)]| {
#     assert_eq!(recipe.lines.len(), expected.len());
#     for (line, (name, amount)) in recipe.lines.iter().zip(expected.iter()) {
#         assert_eq!(line.ingredient.name.as_str(), *name);
#         assert_eq_flt!(line.amount, *amount, epsilon = 0.5);
#     }
# };
#
let targets: Vec<(BalanceKey, f64, Option<Priority>)> = vec![
    (MSNF.into(), 7.0, None),
    (CocoaButter.into(), 2.0, Some(High)),
    (CocoaSNF.into(), 4.0, Some(Critical)),
    (ABV.into(), 0.4, None),
    (Salt.into(), 0.08, None),
    (TotalFats.into(), 16.0, None),
    (TotalSolids.into(), 41.0, Some(Critical)),
    (EmulsifiersPerFat.into(), 1.7, None),
    (StabilizersPerWater.into(), 0.35, None),
    (POD.into(), 15.0, None),
    (AbsPAC.into(), 65.0, Some(High)),
];

let balanced = recipe.balance(&targets, Some(1000.0), &[])?;

assert_recipe_matches(
    &balanced,
    &[
        ("Whole Milk", 441.0),
        ("Whipping Cream", 278.0),
        ("Cocoa Powder, 22/24% Fat", 44.0),
        ("70% Dark Chocolate", 25.0),
        ("Skimmed Milk Powder", 14.0),
        ("Egg Yolk", 25.0),
        ("Dextrose", 139.0),
        ("Fructose", 20.0),
        ("Salt", 0.8),
        ("Stabilizer Blend", 2.0),
        ("Vanilla Extract", 11.0),
    ],
);

let balanced_properties = balanced.calculate_mix_properties()?;
assert_eq_flt!(balanced_properties.total_amount, 1000.0, epsilon = 0.1);
assert_eq_4dp!(balanced_properties.get(ServingTemp.into()), -14.8133);

for (key, value, _) in targets.iter().filter(|(key, _, _)| not_total_fats(key)) {
    assert_eq_flt!(balanced_properties.get((*key).into()), *value, epsilon = 0.7);
}

// With disparate targets, some non-priority ones can drift to accommodate the priorities
assert_eq_4dp!(balanced_properties.get(TotalFats.into()), 13.9342);
# Ok(()) }
```

# WASM Interoperability

If the `wasm` feature is enabled, the library can be compiled to WebAssembly - target
`wasm32-unknown-unknown` - and used in web applications. The library includes TypeScript bindings
via [`wasm-bindgen`](https://crates.io/crates/wasm-bindgen) and
[`wasm-pack`](https://drager.github.io/wasm-pack/book/), and utilities to facilitate JS <-> WASM
interoperability. Running `pnpm build:package` either at the repo root or at the package level will
build the library with the `wasm`, `data`, and `database` features enabled and generate the
corresponding WASM and TypeScript bindings. These can be imported and used as such:

<br>

```ts
import {
  getIngredientSpecByName,
  into_ingredient_from_spec,
  Recipe,
  RecipeLine,
  LightRecipe,
  CompKey,
  FpdKey,
  compToPropKey,
  fpdToPropKey,
  getMixProperty,
} from "@workspace/sci-cream";

const RECIPE: LightRecipe = [
  ["Whole Milk", 245],
  ["Whipping Cream", 215],
  ["Cocoa Powder, 22/24% Fat", 28],
  ["Skimmed Milk Powder", 21],
  ["Egg Yolk", 18],
  ["Dextrose", 45],
  ["Fructose", 32],
  ["Salt", 0.5],
  ["Stabilizer Blend", 1.25],
  ["Vanilla Extract", 6],
];

// Aliases and composites not supported without WasmBridge
const NEW_RECIPE = RECIPE;
NEW_RECIPE[0][0] = "3.25% Milk";
NEW_RECIPE[1][0] = "35% Cream";
NEW_RECIPE[8][0] = "Locust Bean Gum";

const recipeLines = NEW_RECIPE.map(
([name, quantity]) =>
    new RecipeLine(
    into_ingredient_from_spec(getIndependentIngredientSpecByName(name)),
    quantity,
    ),
);

const recipe = new Recipe("Chocolate Ice Cream", recipeLines);
const mix_properties = recipe.calculate_mix_properties();

expect(mix_properties.get_comp(CompKey.Energy)).toBeCloseTo(231.914);
expect(mix_properties.get_comp(CompKey.MilkFat)).toBeCloseTo(13.637);
expect(mix_properties.get_comp(CompKey.Lactose)).toBeCloseTo(4.817);
// ...

expect(mix_properties.get_fpd(FpdKey.FPD)).toBeCloseTo(-3.603);
expect(mix_properties.get_fpd(FpdKey.DrawTemp)).toBeCloseTo(-6.181);
expect(mix_properties.get_fpd(FpdKey.ServingTemp)).toBeCloseTo(-13.598);

// Via prop keys:
expect(getMixProperty(mix_properties, compToPropKey(CompKey.Energy))).toBeCloseTo(231.914);
expect(getMixProperty(mix_properties, fpdToPropKey(FpdKey.FPD))).toBeCloseTo(-3.603);
```

<br>

When using the package in this manner, one needs to be mindful of the performance overhead of doing
JS <-> WASM crossings, which can be very expensive in some cases. See the benchmarks in
[`benches/ts`][benches/ts] that explore this issue, [tracked here][bench-tracking]. In general, it
is best to minimize the number of crossings and keep as much of the logic as possible on the WASM
side. To facilitate this, the library provides the [`wasm::Bridge`], which in addition to being
performant, also provides a more ergonomic interface for JS <-> WASM interoperability. It can be
used as such:

<br>

```ts
import {
  Bridge as WasmBridge,
  new_ingredient_database_seeded_from_embedded_data,
} from "@workspace/sci-cream";

const bridge = new WasmBridge(new_ingredient_database_seeded_from_embedded_data());
const mix_properties = bridge.calculate_recipe_mix_properties(RECIPE);

expect(mix_properties.get_comp(CompKey.Energy)).toBeCloseTo(231.914);
// ...
expect(mix_properties.get_fpd(FpdKey.FPD)).toBeCloseTo(-3.603);
// ...
```

[data/ingredients]: https://github.com/ramonrsv/sci-cream/tree/main/packages/sci-cream/data/ingredients
[data/ingredients/generated]: https://github.com/ramonrsv/sci-cream/tree/main/packages/sci-cream/data/ingredients/generated
[fpd-graph-png]: https://media.githubusercontent.com/media/ramonrsv/sci-cream/2c35c15bb6f19980cc809c6a8a6e8908ba29a5ba/packages/app/src/__tests__/visual/components.spec.ts-snapshots/fpd-graph-populated-main-visual-linux.png
[benches/ts]: https://github.com/ramonrsv/sci-cream/tree/main/packages/sci-cream/benches/ts
[bench-tracking]: https://ramonrsv.github.io/sci-cream/dev/bench/
*/

#![cfg_attr(coverage, feature(coverage_attribute))]
// The site hosts these docs under its own icon; rustdoc's default is the Rust Foundation's logo.
#![cfg_attr(sci_cream_site_docs, doc(html_favicon_url = "/icon.svg"))]

pub mod asserts;
pub mod balancing;
pub mod composition;
pub mod constants;
pub mod display;
pub mod docs;
pub mod error;
pub mod fpd;
pub mod ingredient;
pub mod profiles;
pub mod properties;
pub mod recipe;
pub mod resolution;
pub mod specs;
pub mod util;
pub mod validate;

#[cfg(feature = "data")]
pub mod data;
#[cfg(feature = "database")]
pub mod database;
#[cfg(feature = "diesel")]
pub mod diesel;
#[cfg(feature = "wasm")]
pub mod wasm;

pub use {
    balancing::{BalanceKey, Priority},
    composition::{CompKey, Composition, KeyScope, RatioKey},
    fpd::{FPD, FpdKey},
    ingredient::{Category, Ingredient},
    properties::{MixProperties, PropKey},
    recipe::Recipe,
};

#[cfg(feature = "database")]
pub use database::IngredientDatabase;

#[cfg(doc)]
use crate::{
    balancing::{BalancingReport, validate_balancing_targets},
    composition::{Carbohydrates, Fats, ResolveComposition, SolidsBreakdown, Sugars, Sweeteners},
    constants::composition::dairy::milk::{STD_LACTOSE_IN_MSNF, STD_MSNF_IN_MILK_SERUM},
    fpd::Curves,
    ingredient::ResolveIntoIngredient,
    resolution::IngredientGetter,
    specs::{
        AliasSpec, CompositeSpec, DairySimpleSpec, IngredientSpec, SpecEntry, SweetenerSpec,
        units::{CompositionBasis, Scaling, Unit},
    },
};

#[cfg(test)]
mod tests;

// Silence unused_crate_dependencies lint scenarios with false positives or out of our control
#[doc(hidden)]
mod _lint {
    // [dev-dependencies] used in /benches and /examples.
    #[cfg(test)]
    use criterion as _;

    // `getrandom` is only added to enable `js` feature.
    #[cfg(target_arch = "wasm32")]
    use getrandom as _;
}
