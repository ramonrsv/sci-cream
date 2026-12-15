<!-- markdownlint-disable MD041 -->

## Next Release

- [ ] Add code example doc tests to all specs that don't already have them.
- [ ] Add a beginner-friendly overview of the core ice cream science concepts, e.g. FPD curves.
- [ ] Add TS-side unit tests for the `wasm::Recipe` functionality; it's independent from `Bridge`.
- [ ] Review 'USDA Sweetened Condensed Milk' ingredient, the 45% sucrose estimate may be incorrect.
      Also review all of the dairy ingredients that derive their sucrose content from this estimate.
- [ ] Add optional `total_amount` input to `Bridge::validate_balancing_targets`, same as `balance`.
- [ ] Switch the hard-coded FPD calculation `PacToFpdMethod` from `Interpolation` to `Polynomial`.
- [ ] Add a 'Corn Syrup' definition, most likely an alias to a specific glucose syrup entry.
- [ ] Review the 'Egg Yolk Lecithin' ingredient; it's still 100% lecithin, but food-grade
      products are ~40% phospholipid powders - acetone insolubles aren't a proxy for egg.

## Up Next

- [ ] Figure out how to track egg and milk proteins for stabilizing properties. If they are included
      in `composition::Stabilizers`, then we may need to differentiate those from stabilizer
      ingredients like gums, gelatin, etc. If they are not included, then that would be inconsistent
      with how `Emulsifiers` is populated, and it would make it harder to calculate `Texture`.
- [ ] Modify `EggSpec`, `Dairy*Spec`, etc. to populate `Stabilizers` and `Emulsifiers` with
      appropriate sub-components, e.g. lecithin, egg proteins, whey/casein proteins, etc.
- [ ] Add unit tests for `to_texture` methods, stabilizer/emulsifier strength values, etc.
- [ ] Implement a feature in the `sci-cream` crate to provide acceptable ranges for key properties
      of a mix, e.g. total solids, MSNF, serving temperature, etc. It should probably support
      category presets for different kinds of frozen desserts, e.g. ice-cream, sherbet, sorbet, etc.
- [ ] Consider adding support for `Composition` to also return `Unit` instead of just `f64`.
- [ ] Add support for `data` to resolve `AliasSpec` and `CompositeSpec` on per-spec requests.
- [ ] Add more reference recipes from Underbelly, Dana, Corvitto, Ice Cream Science, etc.
- [ ] Carry the original target key through proxy translation so downstream balancing warnings
      (reachability, ratio bands, etc.) name what the user targeted (e.g. `ServingTemp`), not the
      substituted proxy (e.g. `AbsNetPAC`); see `translate_balancing_targets`.
- [ ] Once supported, add keys for `Stabilization`, `Emulsification`, etc. Intensive, like ABV?
- [ ] Remove `Composition` functions for calculating ratios, `get_ratio` already handles that.
- [ ] Make the wasm `MixProperties::fpd` field private once its JS getter's deprecation has shipped,
      and drop its case in `fpd-curves.bench.ts`; JS reads it via `get_fpd` and `get_fpd_curve*`.
- [ ] If all children of a key have a target, we can infer the parent's target and use it in checks.
- [ ] Make the palette-derived balancing feasibility warnings (reachability, dominance, ratio-band,
      over-determination) lock- and evaporation-aware; `validate_balancing_targets` currently skips
      them when any comp is locked or mix evaporates, as they assume fully free, non-evaporated.
- [ ] Explore `Recipe::deevaporate`'s target-key set: it targets all balanceable keys, up-weighting
      the ratios' constituents. Test extensive-only vs. curated alternatives in degenerate cases,
      tied into the extensive/intensive key classification.
- [ ] Investigate ethanol in `Composition::evaporate`, which concentrates alcohol along with the
      solids. Ethanol boils off faster than water, so cooked mixes overstate alcohol, its PAC and
      its energy, and `deevaporate` then reformulates towards that overstated target.
- [ ] Consider adding support for step-aware balancing, to support whole unit ingredients (e.g. egg
      yolks are 17g per unit), and to improve balancing drift due to app-side qty step rounding.
- [ ] Consider adding support for balancing ceilings, e.g. 'Lactose' < 10%, but no specific target.
- [ ] Should `isCompQuantity` return false for ABV? It's a bit confusing as a quantity percentage.
- [ ] Consider adding an a `RatioKey::StabilizersPerEmulsifiers`; I saw Underbelly mention it.
- [ ] Consider modeling water in `ChocolateSpec`, which `STD_WATER_IN_CHOCOLATE` awaits. Declared
      figures are wet-basis and `cocoa_solids + sugars` already closes at 100, so an additive field
      double-counts, while carving it out decouples `CompKey::CocoaSolids` from the declared value.
- [ ] Revisit splitting the cocoa constants per product kind as listings are added. The per-kind gap
      is smaller than the scatter within each kind: 1.7 points for protein against 2.0 for powders.
- [ ] Consider modeling the sugars `STD_SUGARS_IN_COCOA_SNF` measures, today only a derivation
      basis. `ChocolateSpec`'s `sugars` must read as added-only; `Sugars::other` blocks POD/PAC.
- [ ] Explore ways to reduce WASM binary size, e.g. strip comments from embedded ingredient/recipes.
- [ ] Add wine ingredients, and considered adding evaporated wine - how to handle, parametric?
- [ ] Add support for parametric ingredients, e.g. 'Strawberry [Brix 9]', '\* [Evap 15]', etc.
- [ ] Look into using sub-footnotes to simplify in-text citations with just a footnote link.
- [ ] Consider supporting ignored ingredients — ones strained out before freezing, e.g. herbs, etc.
- [ ] Add sweet cream buttermilk products, liquid, concentrated, and dried ("Buttermilk Powder"),
      with the usual USDA, Goff & Hartel, and spec sheet entries. Look into the stabilizing role
      that Underbelly and Goff & Hartel mention, from its milk fat globule membrane material.
- [ ] Add cultured buttermilk, the fermented low-fat milk sold at retail, liquid and powdered, with
      the usual USDA and label entries.
- [ ] Put a space between numbers and unit symbols, per SI, e.g. "100 g" rather than "100g"; most
      comments and docs omit it, except the newer `DairySheetSpec` docs.
- [ ] Add a spec-level fats type, a total with optional `saturated`/`trans`, for `DairySheetSpec`,
      `DairyLabelSpec`, and `NutSpec`; `Fats` defaults them to 0. Stored user specs need migrating.
- [ ] Check whether chocolate and egg proteins are crude or true protein, as dairy's are crude.
      USDA's cocoa and chocolate protein is adjusted for non-protein nitrogen (SR28 docs, p. 12).
- [ ] Investigate and revise `DairyLabelSpec::total_fat`'s guidance, which prefers a label's stated
      fat percentage on the premise that products are exact to it: Fairlife's 2% milks list 4.5 g of
      fat per serving, 1.7-1.8%. Then review the label entries that still give a percentage.
- [ ] Model the minerals of eggs, nuts, and fruits, which their specs leave in `others`. `NutSpec`
      and `FruitSpec` take carbohydrate, so their ash is what the solids leave beside it, protein,
      and fat, as USDA's proximates sum; `EggSpec` takes none, so eggs need a sourced ash fraction.
- [ ] Consider bounding `EggSpec`'s other solids, e.g. 0-10%; `water + fat + protein <= 100` allows
      for their typical 2-3% but leaves them unbounded. See the `@todo` in its `to_composition`.
- [ ] Derive the milk salts' PAC from the dissolved share of `MilkMinerals`, not all the ash, as
      micellar calcium and phosphate don't depress the freezing point.
- [ ] Revisit `DairyLabelSpec`'s 2% water floor, which keeps label sugars and protein exact by
      cutting the modeled minerals, by up to 27% (Theland Whole Milk Powder).
- [ ] Revisit `DairySheetSpec`'s overshoot rule, which can lower a powder's water a lot: USDEC
      Sodium Caseinate's drops from 4.3 g to 3.3 g, as its values sum to 101.0%.
- [ ] Add grid tests over each dairy spec's valid inputs, checking they convert and keep their
      invariants; example fixtures missed a rounding failure in 8% of valid Simple specs.
- [ ] Create a custom FPD graph screenshot, with its "FPD Graph" label, for the README and crate
      docs' `[fpd-graph-png]` image, which pins a visual snapshot from a since-deleted path.

## Backlog

- [ ] Look into doing `npm` releases of the `sci-cream` package.
- [ ] Look into including ingredient spec definitions in the docs, so that reference links work.
- [ ] Investigate why Underbelly's and Dana's chocolate recipes show as being very hard using the
      Corvitto method. Are they actually very hard? May need a better method than Corvitto's.
- [ ] Once available, use `FullSpec` for "Baileys Irish Cream", as it has a more complex composition
      than can be expressed with `AlcoholSpec`, including other carbohydrates, milk solids, etc.
- [ ] Figure out how to handle and track [allulose](https://en.wikipedia.org/wiki/Psicose), which
      does not fit into any of the existing sugar, polyols, artificial, or fiber categories.
- [ ] Add `PropKey::TotalAmount` and figure out how to handle it on the JavasScript side.
- [ ] Find a source for the 10% lactose concentration limit, can't find it on Underbelly's blog.
- [ ] Look into the solubility curves for lactose, trehalose, etc. to determine a limit.
- [ ] Find a second independent source (OIML, NIST, CRC) to validate `ETHANOL_SOLUTIONS_DENSITY`;
      it is the only empirical content, since ABV is defined as `ABW * density / pure_ethanol`.
- [ ] Consider replacing `serde::Error` in docs with links to types, e.g. [`serde_json::Error`].
- [ ] Consider making `ScaleComponents` private so that it can only be used internally and cannot
      be misused by users; this should not present an extensibility issue with the current design.
- [ ] Consider adding composition traits for calculating POD, PAC, and energy, total (sum), etc.
- [ ] Add more unit tests and example ingredients defined using `FullSpec`; it's WIP at the moment.
- [ ] Look into quantifying stabilizers' different functions, e.g. ice crystal suppression, adding
      viscosity, flavour release, mouthfeel, etc. May be difficult to source strength values.
- [ ] Refine the knowledge base documentation, using more peer-reviewed articles and literature
      sources. At the moment it it mostly citing blogs (Underbelly, etc.) and 1-3 books.
- [ ] Refine the stabilizer strength constants - try to find a recipe that's similar between
      Underbelly, Dana, etc. and compare the recommended concentrations of different stabilizers.
- [ ] Encode (in)dependent specs in different enums; don't implement `ToIngredient` for dependents.
- [ ] Add `resolution` support for validating a spec collection for reference sanity, etc.
- [ ] Add Abs.POD property; looks for literature sources for it, I think I saw it in Goff & Hartel.
- [ ] Consider dropping WASM support for `Recipe`, rely only on `Bridge` and `IngredientDatabase`.
- [ ] Look into `wasm_bindgen_test` and `wasm-pack test --headless --chrome` for testing `JsValue`.
- [ ] Fix `wasm` module code coverage gap, mostly by disabling anything with a `JsValue`.
- [ ] Codegen TypeScript types for serde WASM payloads from Rust (`ts-rs` / `tsify` / `typeshare`)
      instead of hand-mirroring in `ts/balancing.ts` — would let the flattened `BalancingIssue` be
      re-expanded to the rich union maintenance-free. Needs `build:package` wiring `any` override.
- [ ] Make balancing-issue severity priority-aware by carrying the priority on the issue and
      deriving `severity()` from it (not a stored tag); also split advisory severity from the hard
      solve-gate so a strict-but-unreachable target flags an error.
- [ ] Reject degenerate inputs in `validate_balancing_targets` / `balance_compositions`: empty
      palette or empty targets makes the solve meaningless; flag as an error before solving.
- [ ] Return balancing internals (`row_weights`, `ratio_key_parts`, `estimate_ratio_denominator`,
      `balance_with_reweighting`, `RawSolver`) to private. They were made `pub` only so doc links
      resolve under `cargo doc --document-private-items -D warnings`; de-link or relax rustdoc.
- [ ] Teach balancing-issue deduplication that a minimal part-group claim subsumes the larger sets
      containing it, so a structural full-children violation and a palette minimal-subset issue for
      one overshoot don't both report (`group_claim` in `validate_balancing_targets`).
- [ ] Enable group (multi-key) denominators in `append_palette_ratio_issues` past
      `MAX_DENOMINATOR_GROUP_SIZE = 1` to catch a numerator pinned against a sum of targeted parts;
      bench-gate it, and let the issue variants carry a multi-key denominator.
- [ ] Consider folding the empty-denominator magnitude case (`UnreachableTarget`) into the unified
      `append_palette_ratio_issues` search; it's handled separately by `append_reachability_issues`.
- [ ] Make `append_over_determination_issue` rank-aware instead of a degrees-of-freedom count that
      ignores linear dependence among target rows (currently a heuristic `Severity::Info` notice).
- [ ] Look into running only some TS-side benchmarks in every CI run; after an initial analysis
      there is no need to constantly track those. Still good to run them on a nightly/weekly sanity.
- [ ] Look into possible optimizations using the new `FastComposition`, including on the JS side.
- [ ] Split the coupled `balancing::tests` module, should go into separate `solve` and `validate`.
- [ ] Lift the TypeScript hold at `^6.0.3`, in both packages, once `typescript-eslint` supports
      TS 7 and `vite-plugin-dts` no longer needs the JS compiler API that TS 7 drops.
- [ ] Lift the Vitest hold at 4.1.x, in both packages, once `vite-plugin-wasm` detects Vitest 5,
      which no longer registers a plugin named `"vitest"`; tests that import the WASM fail under it.

## Completed

- [x] Add a Nutella Sweetened Hazelnut Cocoa Spread ingredient; not very useful, but it's common.
- [x] Add a Lindt Hazelnut Cocoa Spread ingredient; similar to Nutella, but less sugar, more useful.
- [x] Add butter products, e.g. "Butter", "Butter Oil", "Anhydrous Milk Fat", etc., all listed in
      Goff & Hartel's Table 3.2, though its unsalted butter row lists 0.8% protein in 0.5% MSNF.
- [x] Add proper support for `FullSpec` and convert "Vegetable Oil" and "Palm Oil" to it; they use
      `FruitSpec`/`NutSpec` today, so their fat lands under fruit/nut fat rather than `OtherFats`.
- [x] Review the 'Lindt Classic Milk Chocolate' entry, which counts its added lactose as sucrose and
      so overstates its POD, though `specs::cocoa` says added lactose needs a `CompositeSpec`.
- [x] Explore "cacao" as the umbrella term for chocolates and cocoa powders, instead of "chocolate",
      as `constants::composition::cacao` and the FDA's Part 163, "Cacao Products", already use it.
      It would reach `Category::Chocolate`, mirrored by the app's database enum, `specs::chocolate`,
      `ChocolateLabelSpec`, `ChocolateKind`, the docs' chocolate chapter, and `chocolates.md`.
- [x] Consider checking that a `ChocolateLabelSpec`'s composed protein is within a tolerance of the
      label's, which actual declarations leave unchecked; see the `@todo` in its `to_composition`.
- [x] Consider adding `compare_specs_*` tests for simple and label lactose-free dairy products.
- [x] `assert_eq_flt_test`, with epsilon `TESTS_EPSILON = 0.0001`, is too loose for many use cases.
      Consider tightening to `COMPOSITION_EPSILON` and/or adding a tighter/loser assert variant.
- [x] Add more ultra-filtered milk products, e.g. `Fairlife Whole Ultra-Filtered Lactose-Free Milk`.
- [x] Add support for milk concentrates, e.g. ultrafiltered milk, with lactose and minerals along
      protein lines, as McSweeney et al.'s (2020) MPCs show, per the `@todo` on `DairySimpleSpec`.
- [x] Add whey and casein concentrate products, e.g. "Whey Powder", "Whey Protein Concentrate 80%",
      "Whey Protein Isolate 90%", "Sodium Caseinate", ~~"Buttermilk Powder"~~, etc.
- [x] Add milk solids support to `ChocolateSpec` and add milk chocolate Callebaut ingredients.
- [x] Add a `dutch_processed` field to `CocoaPowderSpec`; alkalization lifts ash from ~0.074 to
      ~0.093 of cocoa solids, the loosest reconciliation ceiling at 19.3%, on one un-imputed pair.
- [x] Add "Louis Francois Stab 2000" ingredient, which has stabilizer and emulsifier components.
- [x] Add `CompKey`s and ingredient for the known emulsifiers, e.g. `gum_arabic`/"Gum Arabic".
- [x] Rename 'HFCS 42' to 'High Fructose Corn Syrup 42' and add 'HFCS 42' alias; same for others.
- [x] Investigate how to support markdown for the data recipe and ingredient comments. It's
      difficult to do in JSON, but doing it in separate `.md` files would be a maintenance issues.
- [x] Remove `FPD` as a typical balancing key, since it's redundant and competes with `ServingTemp`.
- [x] Add benchmarks for WASM binary size, which is relevant in the App for initial loading.
- [x] Fold per-target priority into the balancing targets tuple
      (`targets: &[(BalanceKey, f64, Option<Priority>)]`), dropping the parallel `priorities` list.
      Removes `PriorityWithoutTarget` and `DuplicatePriority` (subsumed by `DuplicateTarget`).
- [x] Revisit a curated `CompKey` hierarchy check for balancing target validation (prototyped then
      dropped as redundant with the `DominanceViolation` check) if palette-independent validation is
      ever wanted, e.g. flagging `Sucrose > TotalSugars` before any ingredients are chosen.
- [x] Tighten `target_domain` to `[0, 100]` for `ABV` and every mass-fraction `CompKey`; `Energy`,
      `POD`, the PAC family (incl. `HF`), and ratio keys stay `[0, inf)`. Classify on `CompKey`,
      delegating from `BalanceKey`; impossible targets then error instead of warning unreachable.
- [x] FPD properties cannot be balanced, so add some way to convert them to (PAC-HF)/Water.
- [x] Add an intensive->extensive translation layer for balancing: solve non-additive targets via
      an additive proxy (`ABV` -> `Alcohol`, later `ServingTemp` -> `AbsNetPAC`). Classify keys
      Intensive/Extensive and error on target/proxy clashes. Interim: `ABV` -> `Alcohol`, @todos.
- [x] Add `sucrose` support to `DairySimpleSpec` and add Goff & Hartel 'sweetened condensed milk'.
- [x] Look into adding delta/epsilon tolerance support to `validate_balancing_targets`, to prevent
      spurious warnings due to app-side target input rounding; implement mirror rounding function.
- [x] Look into implementing a derive macro to automatically define all field-update methods.
- [x] Add USDA chocolate ingredients and include them in `compare_specs_*` tests vs simple & lindt.
- [x] Add more independent egg ingredients, including powder, and add `compare_specs_*` snapshots.
- [x] Add support for tracking milk casein/whey proteins and egg yolk/white proteins. This may need
      modifications to `Composition`, and the specs need to be modified to allow more specificity.
- [x] Add extract ingredients, notably Nielsen-Massey ones, as well as angostura bitters, etc.
- [x] Add the inverse of `compKeyToPropKey`, etc., that is `propKeyToCompKey` for str -> enum.
- [x] Only check error-severity issues in `balance_compositions`; warnings are discarded and costly.
- [x] Add snapshot tests for the balancing issue reports, for various synthetic and real scenarios.
- [x] Add support for a `Low` balancing `Priority`, which is a similar factor below `Normal`.
- [x] Add a list of typical balancing targets that achieve a successful balance, and export it.
- [x] Consider introducing something like a `Flavouring` spec for extracts, e.g. vanilla extract.
- [x] Add top-level `lib.rs` and `README.md` docs and code examples for balancing functionality.
- [x] Add evaporated and condensed milk products from Goff & Hartel, as references for comparison.
- [x] Add balancer functionality to automatically balance recipes and component substitutions.
- [x] Add TypeScript interface for the existing preliminary automatic balancing functionality.
- [x] Implement a ratios system that calculates important ratios from a `Composition`. Maybe it can
      be added to `MixProperties` for ratios like Stabilizers/Water, Emulsifiers/Fat, etc. It also
      needs to support `Ingredient`s, primarily for sweeteners, with ratios like PAC:POD,
      Solids:POD, etc. A crude implementation currently is at `data::tests::sweeteners_by_ratio`.
- [x] Look into adding '-D warnings' to `run-local-test-suite.sh` and `package.json`, to prevent
      warnings slipping through and breaking CI. Unfortunately, this causes a lot of recompilation.
- [x] Reject negative targets in balancing: every balanceable `CompKey` is non-negative, so a target
      `< 0` is unreachable. Added an explicit `NegativeTarget` error-severity `BalancingIssue`
      (sibling to `NonFiniteTarget`), then removed the now-unnecessary `.abs()` in `row_weights` /
      `balance_rel_error_pp` that previously silently floored negative targets, hiding likely bugs.
- [x] Consider whether to add `CompKey` for all polyols and artificial sweeteners.
- [x] Add subset-sum dominance to balancing validation: flag when multiple "part" targets together
      exceed a "whole" that bounds their sum (e.g. `Sucrose 10 + Fructose 10` vs `TotalSugars 15`).
- [x] Add `compare_specs_*` tests for comparable chocolate ingredients, from std and label.
- [x] Make `cocoa_butter` optional in `ChocolateSpec`, use the standard fraction by default.
- [x] Some keys in `COMPARABLE_DAIRY_KEYS` are redundant, e.g. `TotalProteins` == `MilkProteins`.
- [x] Add milk and cream ingredients based on USDA, and investigate protein content discrepancies.
- [x] Add evaporated milk ingredients, e.g. 'Evaporated Milk', 'Fat Free Evaporated Skim Milk', etc.
- [x] Add support for composite specs that include the dependency specs inline, not referenced.
- [x] Add lactose-free support to `DairySimpleSpec`, to allow simple lactose-free ingredient specs.
- [x] Add `data` support for embedded recipes, and add data files for Underbelly, Dana, etc.
- [x] Look into add unit tests for `wasm` code; some of it can be tested if `JsValue` is not used.
- [x] Move all the inline ice cream science documentation to the `docs` section, and reference it
      in the previous inline locations either by programmatically copying docs, or via doc links.
- [x] Separate the different `constants` modules into their own files, as it's getting long.
- [x] Once there are real composite ingredients, add them to the test assets to be verified. Also
      add CompositeSpec examples to the documentation code snippets, in `README.md` and `lib.rs`.
- [x] Split literature and ingredient definition bibliography; the latter clutters the docs.
- [x] Add gum stabilizer ingredients and Underbelly blends with reference links and explicit ratios.
- [x] Add functionality for `Stabilizers` and `Emulsifiers` to generate their own solids breakdown
      and `Texture`. This would help maintain DRY in specs that have stabilizers and/or emulsifiers.
- [x] Rework `specs::Micro` to pull out stabilizers and emulsifiers into their own category(s).
      Should they be separate `Stabilizer` and `Emulsifier`, or something like `Texturant` that
      includes both? I prefer the latter, which accommodates blends like "Louis Francois Stab 2000",
      but users might find it confusing in.
- [x] Add support for ingredient name aliases so that generic names, e.g. 'Chocolate Powder', can be
      explicitly linked to more specific or branded names, e.g. 'Chocolate Powder, 17% at'.
- [x] Add support for composite ingredient specs, i.e. allowing ingredients to be specified as a
      weighted combination of other ingredients, by name. Converting these into `Ingredient`s would
      need access to the full list of ingredients, there may be circular dependency issues, etc.
- [x] Rename `DairySpec` and `DairyFromNutritionSpec`to something shorter and clearer.
- [x] Implement `Validate` for `composition` (and `specs`?) and add unit tests to verify.
- [x] Remove uses of `.unwrap()` in documentation code examples, see the `# fn main() ...` trick.
- [x] Rename `assert_*` family of functions in `crate::validate` to `verify_*`, to differentiate.
- [x] Add more tests to `sci-cream` crate and increase code coverage.
- [x] Document all TypeScript items, look for a `missing_docs` equivalent lint.
- [x] Looking into using `use crate::composition::CompKey::*` to avoid having to prefix `CompKey::`
      whenever accessing values, e.g. `comp.get(MilkFats)` vs `comp.get(CompKey::MilkFats)`.
- [x] Add comprehensive library overview in `lib.rs` crate docs and in `README.md`.
- [x] Investigate why `cargo release changes` is not working for the `sci-cream` crate.
- [x] Enable the `nursery` clippy lint group and opt-out of any problematic ones.
- [x] Add `CHANGELOG.md` and `release.toml` for releases with `cargo-release` crate.
- [x] Add `README.md` with library description, badge links, etc.
- [x] Document all items in `sci-cream` crate and enable `missing_docs` lint everywhere.
- [x] Review the energy constants for polyols, they don't agree with Spillane, 2006, p. 157.
- [x] Figure out how to handle calculating FPDs for recipes where (PACtot - HF) would be negative.
      Currently this throws an error. This is unlikely to happen with real recipes, but it can
      happen when adding ingredients to a recipe one-by-one, before all ingredients have been added.
- [x] Add `PAC::msnf_ws_salts` and handle it independently from `::salt`, as the Goff & Hartel
      method calculates the FPD for MSNF/WS separately via a constant factor, not via PAC values.
- [x] Some combinations of "Fructose" and "Salt", e.g. 10g and 0.54g, respectively, cause an error.
      Investigate what is going on here, I suspect it applies to other combinations of ingredients.
- [x] Investigate adding logs or throwing exceptions in WASM functions, to make it errors at the
      Next.js app easier to debug - at the moment it just says the WASM function is unreachable.
- [x] Add support for proteins and energy in `FruitSpec`, `ChocolateSpec`, `NutSpec`, and `EggSpec`.
- [x] Looking to making reusable GitHub Workflows for common setup to simplify the CI workflows.
