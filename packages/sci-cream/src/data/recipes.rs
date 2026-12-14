//! Inclusion and access of embedded recipe data
//!
//! If feature `data` is enabled, this module embeds the recipes from
//! `data/recipes/generated/min/*.json` at compile time and provides functions to retrieve them.

use std::{collections::HashMap, sync::LazyLock};

use serde::{Deserialize, Serialize};

use crate::{profiles::Profile, recipe::OwnedLightRecipe};

#[cfg(doc)]
use crate::recipe::Recipe;

/// (filename, file content) tuples for all embedded recipes JSON data files
///
/// The content is the comment-stripped `generated/min/*.json` that `scripts/gen-data.ts` produces
/// from the `data/recipes/*.md` sources; comments live only in the markdown and the full
/// `generated/full/*.json` (which the app consumes), never in this embedded binary copy.
const EMBEDDED_RECIPES_JSON_DATA_FILES_CONTENT: &[(&str, &str)] = &[
    ("underbelly.json", include_str!("../../data/recipes/generated/min/underbelly.json")),
    ("corvitto.json", include_str!("../../data/recipes/generated/min/corvitto.json")),
    ("dana-cree.json", include_str!("../../data/recipes/generated/min/dana-cree.json")),
    ("ice-cream-science.json", include_str!("../../data/recipes/generated/min/ice-cream-science.json")),
];

/// Struct representing a recipe entry, deserialized from JSON.
#[derive(PartialEq, Serialize, Deserialize, Debug, Clone)]
pub struct RecipeEntry {
    /// The name of the recipe, e.g. [Standard Base](crate::docs::recipes#standard-base)
    pub name: String,
    /// Optional author of the recipe, e.g. "Underbelly"
    pub author: Option<String>,
    /// The recipe's profile as its source describes it; every built-in recipe has one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub profile: Option<Profile>,
    /// The recipe data itself, as an [`OwnedLightRecipe`]
    pub recipe: OwnedLightRecipe,
    /// Grams of water evaporated during preparation, if any (see [`Recipe::evaporation`]).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub evaporation: Option<f64>,
}

/// Helper to generate a recipe ID from name and optional author, as "Name" or "Author: Name"
fn make_recipe_id(name: &str, author: Option<&str>) -> String {
    author.map_or_else(|| name.to_string(), |author| format!("{author}: {name}"))
}

impl RecipeEntry {
    /// Generates an ID for the recipe entry, as "Name" or "Author: Name" if an author is present
    ///
    /// This is used as the key for storing the recipe entry in the map of embedded recipes,
    /// reducing name collision risk for common recipe names from different sources.
    #[must_use]
    pub fn gen_id(&self) -> String {
        make_recipe_id(&self.name, self.author.as_deref())
    }
}

/// Parses a JSON string of recipe entries into a map of recipe IDs to [`RecipeEntry`]s.
///
/// # Errors
///
/// Returns a [`serde_json::Error`] if the JSON string cannot be parsed into the expected format.
pub fn parse_recipe_entries_from_json_string(
    file_content: &str,
) -> Result<HashMap<String, RecipeEntry>, serde_json::Error> {
    let entries = serde_json::from_str::<Vec<serde_json::Value>>(file_content)?;

    entries
        .into_iter()
        .map(|entry_serde| serde_json::from_value(entry_serde).map(|entry: RecipeEntry| (entry.gen_id(), entry)))
        .collect()
}

/// Lazy static init of the embedded recipe entries, parsed from the JSON strings at init time.
static PARSED_EMBEDDED_RECIPE_ENTRIES: LazyLock<HashMap<String, RecipeEntry>> = LazyLock::new(|| {
    let mut recipes = HashMap::new();

    for (filename, file_content) in EMBEDDED_RECIPES_JSON_DATA_FILES_CONTENT {
        let parsed_recipes = parse_recipe_entries_from_json_string(file_content)
            .unwrap_or_else(|e| panic!("Failed to parse recipe entry from file '{filename}': {e}"));

        for recipe in parsed_recipes.into_values() {
            let key = recipe.gen_id();

            assert!(
                recipes.insert(key.clone(), recipe).is_none(),
                "Duplicate recipe ID found: '{key}' (from file '{filename}')"
            );
        }
    }

    recipes
});

/// Retrieves the IDs of all embedded recipe entries as [`Vec<String>`].
pub fn get_all_recipe_entry_ids() -> Vec<String> {
    PARSED_EMBEDDED_RECIPE_ENTRIES
        .values()
        .map(RecipeEntry::gen_id)
        .collect()
}

/// Retrieves all embedded recipe entries as [`Vec<RecipeEntry>`].
pub fn get_all_recipe_entries() -> Vec<RecipeEntry> {
    PARSED_EMBEDDED_RECIPE_ENTRIES.values().cloned().collect()
}

/// Retrieves a specific embedded recipe entry by its name and optional author; `None` if not found.
pub fn get_recipe_entry_by_id(name: &str, author: Option<&str>) -> Option<RecipeEntry> {
    PARSED_EMBEDDED_RECIPE_ENTRIES
        .get(&make_recipe_id(name, author))
        .cloned()
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used, clippy::float_cmp)]
pub(crate) mod tests {
    use std::sync::LazyLock;

    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::*;

    use crate::tests::{
        assets::{CHOCOLATE_POST_EVAPORATION, EMBEDDED_DB},
        util::relative_diff_percent,
    };

    use super::*;
    use crate::profiles::{Flavor, GelatoBase, IceCreamBase, StyleProfile};

    static UB_STANDARD_BASE: LazyLock<RecipeEntry> = LazyLock::new(|| RecipeEntry {
        name: "Standard Base".into(),
        author: Some("Underbelly".into()),
        recipe: vec![
            ("Whole Milk".into(), 360.0),
            ("Heavy Cream".into(), 360.0),
            ("Skimmed Milk Powder".into(), 55.0),
            ("Egg Yolk".into(), 36.0),
            ("Sucrose".into(), 70.0),
            ("Dextrose".into(), 25.0),
            ("Invert Sugar".into(), 15.0),
            ("Locust Bean Gum".into(), 0.8),
            ("Guar Gum".into(), 0.4),
            ("Lambda Carrageenan".into(), 0.2),
            ("Salt".into(), 0.7),
        ],
        evaporation: None,
        profile: Some(Profile::new(StyleProfile::IceCream {
            tier: None,
            base: IceCreamBase::Normal,
        })),
    });

    fn find_entry(name: &str, author: Option<&str>) -> Option<RecipeEntry> {
        get_all_recipe_entries()
            .into_iter()
            .find(|e| e.name == name && e.author.as_deref() == author)
    }

    // --- embedded recipe entries snapshot ---
    //
    // Snapshots the full list of embedded recipe IDs with a total count in the header. Replaces a
    // hand-maintained count constant: a data change shows exactly which recipes moved.

    fn embedded_recipe_entries_report() -> String {
        let mut ids = get_all_recipe_entry_ids();
        ids.sort();

        let mut lines = vec![format!("total: {}", ids.len()), String::new()];
        lines.extend(ids);
        lines.join("\n")
    }

    #[test]
    fn embedded_recipe_entries() {
        assert_eq!(get_all_recipe_entry_ids().len(), get_all_recipe_entries().len());
        insta::assert_snapshot!(embedded_recipe_entries_report());
    }

    // --- gen_id ---

    #[test]
    fn gen_id_with_author() {
        let entry = RecipeEntry {
            name: "Standard Base".into(),
            author: Some("Underbelly".into()),
            recipe: vec![],
            evaporation: None,
            profile: None,
        };
        assert_eq!(entry.gen_id(), "Underbelly: Standard Base");
    }

    #[test]
    fn gen_id_without_author() {
        let entry = RecipeEntry {
            name: "Standard Base".into(),
            author: None,
            recipe: vec![],
            evaporation: None,
            profile: None,
        };
        assert_eq!(entry.gen_id(), "Standard Base");
    }

    // --- parse_recipe_entries_from_json_string ---

    #[test]
    fn parse_valid_json_with_author() {
        let json = r#"[{"name":"Test Recipe","author":"Author","recipe":[["Whole Milk",100.0],["Sucrose",50.0]]}]"#;

        let result = parse_recipe_entries_from_json_string(json).unwrap();
        assert_eq!(result.len(), 1);

        let entry = result.get("Author: Test Recipe").unwrap();
        assert_eq!(entry.name, "Test Recipe");
        assert_eq!(entry.author.as_deref(), Some("Author"));
        assert_eq!(entry.recipe.len(), 2);
        assert_eq!(entry.recipe[0], ("Whole Milk".to_string(), 100.0));
        assert_eq!(entry.recipe[1], ("Sucrose".to_string(), 50.0));
    }

    #[test]
    fn parse_valid_json_without_author() {
        let json = r#"[{"name":"Test Recipe","recipe":[["Whole Milk",100.0]]}]"#;

        let result = parse_recipe_entries_from_json_string(json).unwrap();
        assert_eq!(result.len(), 1);

        let entry = result.get("Test Recipe").unwrap();
        assert_eq!(entry.name, "Test Recipe");
        assert_eq!(entry.author, None);
    }

    #[test]
    fn parse_valid_json_with_profile() {
        let json = r#"[{"name":"Test Recipe","profile":{"style":"Gelato","base":"Yellow","flavors":["Nut"]},
            "recipe":[["Whole Milk",100.0]]}]"#;

        let result = parse_recipe_entries_from_json_string(json).unwrap();
        let entry = result.get("Test Recipe").unwrap();
        assert_eq!(
            entry.profile,
            Some(
                Profile::new(StyleProfile::Gelato {
                    base: GelatoBase::Yellow
                })
                .with_flavors(&[Flavor::Nut])
            )
        );
    }

    #[test]
    fn parse_valid_json_without_profile() {
        let json = r#"[{"name":"Test Recipe","recipe":[["Whole Milk",100.0]]}]"#;

        let result = parse_recipe_entries_from_json_string(json).unwrap();
        assert_eq!(result.get("Test Recipe").unwrap().profile, None);
    }

    #[test]
    fn parse_invalid_json_returns_error() {
        assert_true!(parse_recipe_entries_from_json_string("not valid json").is_err());
    }

    // --- get_recipe_entry_by_id ---

    #[test]
    fn get_recipe_entry_by_id_with_author_found() {
        let entry = get_recipe_entry_by_id("Standard Base", Some("Underbelly")).unwrap();
        assert_eq!(entry.name, "Standard Base");
        assert_eq!(entry.author.as_deref(), Some("Underbelly"));
    }

    #[test]
    fn get_recipe_entry_by_id_no_author_when_author_expected_returns_none() {
        assert_true!(get_recipe_entry_by_id("Standard Base", None).is_none());
    }

    #[test]
    fn get_recipe_entry_by_id_wrong_author_returns_none() {
        assert_true!(get_recipe_entry_by_id("Standard Base", Some("Unknown Author")).is_none());
    }

    #[test]
    fn get_recipe_entry_by_id_unknown_name_returns_none() {
        assert_true!(get_recipe_entry_by_id("Nonexistent Recipe", Some("Underbelly")).is_none());
    }

    // --- get_all_recipe_entry_ids ---

    #[test]
    fn get_all_recipe_entry_ids_contains_expected() {
        let ids = get_all_recipe_entry_ids();

        assert_ge!(ids.len(), 3);
        assert_true!(ids.contains(&"Underbelly: Standard Base".to_string()));
        assert_true!(ids.contains(&"Underbelly: French Variation".to_string()));
        assert_true!(ids.contains(&"Underbelly: Light Variation".to_string()));
    }

    // --- verify real assets ---

    #[test]
    fn underbelly_standard_base_matches_asset() {
        let entry = find_entry("Standard Base", Some("Underbelly")).unwrap();
        assert_eq!(&*UB_STANDARD_BASE, &entry);
    }

    #[test]
    fn all_recipe_ingredients_are_known() {
        let db = &*EMBEDDED_DB;

        for entry in get_all_recipe_entries() {
            for (ingredient, _) in &entry.recipe {
                assert_true!(
                    db.has_ingredient(ingredient),
                    "Unknown ingredient '{ingredient}' found in recipe '{}'",
                    entry.gen_id()
                );
            }
        }
    }

    // --- Ice Cream Science: Chocolate Ice Cream evaporation ---

    fn embedded_chocolate_recipe() -> crate::recipe::Recipe {
        let entry = get_recipe_entry_by_id("Chocolate Ice Cream", Some("Ice Cream Science")).unwrap();
        crate::recipe::Recipe::from_light_recipe(Some(entry.name.clone()), &entry.recipe, &EMBEDDED_DB)
            .unwrap()
            .with_evaporation(entry.evaporation.unwrap())
    }

    #[test]
    fn embedded_chocolate_entry_carries_150g_evaporation() {
        let entry = get_recipe_entry_by_id("Chocolate Ice Cream", Some("Ice Cream Science")).unwrap();
        assert_eq!(entry.evaporation, Some(150.0));
        let pre_evap_total: f64 = entry.recipe.iter().map(|(_, amount)| amount).sum();
        assert_eq!(pre_evap_total, 1089.0);
    }

    #[test]
    fn embedded_chocolate_evaporated_composition_matches_hand_balanced_fixture() {
        use strum::IntoEnumIterator;

        let evaporated = embedded_chocolate_recipe().calculate_composition().unwrap();
        let fixture = crate::recipe::Recipe::from_const_recipe(None, CHOCOLATE_POST_EVAPORATION, &EMBEDDED_DB)
            .unwrap()
            .calculate_composition()
            .unwrap();

        for key in crate::composition::CompKey::iter() {
            let (evap, fix) = (evaporated.get(key), fixture.get(key));
            assert_eq_flt!(evap, fix, epsilon = 0.13);
            assert!(relative_diff_percent(evap, fix) < 0.1);
        }
    }

    #[test]
    fn embedded_chocolate_deevaporates_to_hand_balanced_yield() {
        use strum::IntoEnumIterator;

        let deevaporated = embedded_chocolate_recipe().deevaporate(&[]).unwrap();
        let fixture = crate::recipe::Recipe::from_const_recipe(None, CHOCOLATE_POST_EVAPORATION, &EMBEDDED_DB).unwrap();

        assert_eq!(deevaporated.evaporation, 0.0);
        assert_eq_flt!(deevaporated.line_total(), 939.0);

        let deevap_comp = deevaporated.calculate_composition().unwrap();
        let fixture_comp = fixture.calculate_composition().unwrap();
        for key in crate::composition::CompKey::iter() {
            let (dc, fc) = (deevap_comp.get(key), fixture_comp.get(key));
            assert_eq_flt!(dc, fc, epsilon = 0.13);
            assert!(relative_diff_percent(dc, fc) < 0.1);
        }

        let amount_of = |name: &str| {
            deevaporated
                .lines
                .iter()
                .find(|line| line.ingredient.name == name)
                .map(|line| line.amount)
                .unwrap()
        };
        assert_eq_flt!(amount_of("Skim Milk"), 153.55, epsilon = 0.5);
        assert_eq_flt!(amount_of("Skimmed Milk Powder"), 61.45, epsilon = 0.5);
    }
}
