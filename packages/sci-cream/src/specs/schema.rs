//! JSON schema of the specs, for tools that show or edit them without the crate, e.g. the web app
//!
//! The schema is derived from the spec types, so it names every field, with its type, whether it's
//! required, and the summary of its doc comment. They are in declaration order, but for those of a
//! flattened field, e.g. a spec's basis, which come last.
//!
//! It also holds what it takes to show a spec to people, as annotations that validators ignore:
//!
//! - `x-label`: The name to show, of each property and enum value, made from the name in the JSON
//!   where the types don't give one.
//! - `x-unit`: The unit of a number, or `null` for one on a relative scale, e.g. POD or strength.
//! - `x-basis`: What a number is relative to, or `null` for a serving size, as it is itself one:
//!     - `whole`: 100 g of the ingredient as a whole
//!     - `solids`: 100 g of the ingredient's dry solids
//!     - `serving`: The spec's `serving_size`
//!     - `volume`: 100 ml of the ingredient, for its alcohol by volume
//!     - `composition_basis`: `solids` or `whole`, as per the spec's [`CompositionBasis`]
//! - `default` or `x-default`: What an optional property is if left out, either the equivalent
//!   value, or a phrase that says how it's worked out from the rest of the spec.
//!
//! A number's unit and basis are the innermost given, from its own schema out to its spec's. That
//! way a spec gives those of most of its fields once, and the shared composition types give none.

use schemars::{Schema, generate::SchemaSettings, transform::RecursiveTransform};
use serde_json::{Map, Value};

#[cfg(doc)]
use crate::specs::CompositionBasis;

use crate::specs::SpecEntry;

/// JSON schema of a [`SpecEntry`], either an ingredient with any of the specs, or an alias
///
/// It describes the JSON that a [`SpecEntry`] deserializes from, in draft 7, as later drafts
/// describe a `(component, weight)` tuple in a way that some TypeScript generators can't read.
#[must_use]
pub fn spec_entry_schema() -> Schema {
    let mut settings = SchemaSettings::draft07();

    // Before draft 7's own, which wrap a `$ref` with siblings, e.g. a label, as it ignores them
    settings.transforms.insert(0, Box::new(RecursiveTransform(annotate)));
    settings
        .transforms
        .insert(0, Box::new(RecursiveTransform(summarize_description)));

    settings.into_generator().into_root_schema_for::<SpecEntry>()
}

/// Cuts a schema's description, a whole doc comment, to its summary, i.e. its first paragraph
///
/// The rest is written for rustdoc, with examples and the definitions of footnotes, which can
/// directly follow the summary, as they come from an `include_str!`.
fn summarize_description(schema: &mut Schema) {
    let Some(description) = schema.get_mut("description") else {
        return;
    };
    let Some(text) = description.as_str() else { return };

    let summary = text
        .lines()
        .take_while(|line| !line.is_empty() && !line.starts_with("[^"))
        .collect::<Vec<_>>()
        .join(" ");

    *description = summary.into();
}

/// Completes the annotations of a schema's properties and value, see the [module](self) docs
fn annotate(schema: &mut Schema) {
    // An enum variant's attributes annotate its whole object, e.g. `{ "grams": 5 }`, but it's the
    // property that it is tagged with, `grams`, that they are about, as any other property's are
    if let Some(Value::Array(variants)) = schema.get_mut("oneOf") {
        for variant in variants.iter_mut().filter_map(Value::as_object_mut) {
            if variant.contains_key("properties") {
                let annotations = ["x-label", "x-unit", "x-basis", "x-default"]
                    .map(|key| variant.remove(key).map(|annotation| (key.to_string(), annotation)));

                for (_, property) in named_properties(variant) {
                    property.extend(annotations.iter().flatten().cloned());
                }
            }
        }
    }

    let Some(schema) = schema.as_object_mut() else { return };

    if let Some(value) = schema.get("const").and_then(Value::as_str) {
        let label = humanize(value);
        add_label(schema, &label);
    }
    for (name, property) in named_properties(schema) {
        add_label(property, &humanize(name));
    }
}

/// Labels a schema that isn't labeled yet
fn add_label(schema: &mut Map<String, Value>, label: &str) {
    if !schema.contains_key("x-label") {
        schema.extend([("x-label".to_string(), label.into())]);
    }
}

/// The properties of a schema, less those that only repeat a flattened field's, listed as `true`
fn named_properties(schema: &mut Map<String, Value>) -> impl Iterator<Item = (&String, &mut Map<String, Value>)> {
    schema
        .get_mut("properties")
        .and_then(Value::as_object_mut)
        .into_iter()
        .flatten()
        .filter_map(|(name, property)| Some((name, property.as_object_mut()?)))
}

/// Turns the name of a field or variant into words, e.g. `total_fat` into "Total fat"
///
/// Also `MicellarCasein` into "Micellar casein", and a spec type, e.g. `FruitSpec`, into "Fruit".
fn humanize(name: &str) -> String {
    let mut words = String::new();

    for char in name.strip_suffix("Spec").unwrap_or(name).chars() {
        match char {
            _ if words.is_empty() => words.extend(char.to_uppercase()),
            '_' => words.push(' '),
            _ if char.is_uppercase() => {
                words.push(' ');
                words.extend(char.to_lowercase());
            }
            _ => words.push(char),
        }
    }

    words
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
mod tests {
    use std::collections::BTreeMap;

    use crate::tests::asserts::shadow_asserts::assert_eq;
    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use super::*;
    use crate::{composition::ToComposition, data::get_all_independent_ingredient_specs, specs::TaggedSpec};

    const UNITS: [&str; 7] = ["%", "g", "mg", "ml", "kcal", "g/mol", "parts"];
    const BASES: [&str; 5] = ["whole", "solids", "serving", "volume", "composition_basis"];

    /// What a schema inherits from those around it
    #[derive(Clone, Default)]
    struct Context<'a> {
        path: String,
        unit: Option<&'a Value>,
        basis: Option<&'a Value>,
        optional: bool,
    }

    /// Adds to `missing` the annotations, as per the module docs, that `schema` lacks at any depth
    fn find_missing<'a>(root: &'a Value, schema: &'a Value, mut context: Context<'a>, missing: &mut Vec<String>) {
        let list = |key: &str| schema[key].as_array().map_or(&[][..], Vec::as_slice);
        let mut expect = |annotated: bool, path: &str, annotation: &str| {
            if !annotated {
                missing.push(format!("{annotation} of {path}"));
            }
        };
        let known = |value: Option<&Value>, values: &[&str]| {
            value.is_some_and(|value| value.is_null() || value.as_str().is_some_and(|value| values.contains(&value)))
        };

        context.unit = schema.get("x-unit").or(context.unit);
        context.basis = schema.get("x-basis").or(context.basis);

        if schema["type"] == "number" || list("type").contains(&"number".into()) {
            expect(known(context.unit, &UNITS), &context.path, "x-unit");
            expect(known(context.basis, &BASES), &context.path, "x-basis");
        }
        if schema.get("const").is_some() {
            expect(schema["x-label"].is_string(), &format!("{} {}", context.path, schema["const"]), "x-label");
        }

        let mut within = Vec::new();
        for (name, property) in schema["properties"].as_object().into_iter().flatten() {
            if property == &Value::Bool(true) {
                continue; // Repeats a flattened field's, which is in `anyOf` or `oneOf`
            }

            let path = format!("{}.{name}", context.path);
            expect(property["x-label"].is_string(), &path, "x-label");
            if context.optional || !list("required").contains(&name.as_str().into()) {
                expect(property.get("default").is_some() || property["x-default"].is_string(), &path, "default");
            }
            within.push((
                property,
                Context {
                    path,
                    optional: false,
                    ..context.clone()
                },
            ));
        }

        // An optional flattened field is any of its schemas, or else the one that takes anything
        let optional = context.optional || list("anyOf").contains(&serde_json::json!({}));
        within.extend(list("anyOf").iter().map(|schema| {
            (
                schema,
                Context {
                    optional,
                    ..context.clone()
                },
            )
        }));

        let subschemas = ["allOf", "oneOf", "items"].into_iter().flat_map(list);
        within.extend(subschemas.map(|schema| (schema, context.clone())));
        if schema["items"].is_object() {
            within.push((&schema["items"], context.clone()));
        }

        // An inline component of a composite can be any spec, composites included, without an end
        if let Some(name) = schema["$ref"]
            .as_str()
            .and_then(|path| path.strip_prefix("#/definitions/"))
            && name != "TaggedSpec"
        {
            within.push((&root["definitions"][name], context));
        }

        for (schema, context) in within {
            find_missing(root, schema, context, missing);
        }
    }

    #[test]
    fn spec_entry_schema_matches_snapshot() {
        insta::assert_snapshot!(serde_json::to_string_pretty(&spec_entry_schema()).unwrap());
    }

    #[test]
    fn spec_entry_schema_annotates_every_field() {
        let schema = spec_entry_schema().to_value();
        let mut missing = Vec::new();
        find_missing(&schema, &schema, Context::default(), &mut missing);

        assert_eq!(missing, Vec::<String>::new());
    }

    #[test]
    fn find_missing_finds_each_annotation() {
        let schema = serde_json::json!({
            "definitions": { "Kind": { "oneOf": [{ "const": "A" }] } },
            "properties": {
                "fat": { "type": "number", "x-label": "Fat", "x-unit": "lb", "x-basis": null },
                "salt": { "type": ["number", "null"], "x-label": "Salt", "x-unit": "g" },
                "kind": { "allOf": [{ "$ref": "#/definitions/Kind" }] },
                "sugars": true,
            },
            "required": ["fat", "kind"],
            "anyOf": [{ "properties": { "sugars": { "x-label": "Sugars" } }, "required": ["sugars"] }, {}],
        });
        let mut missing = Vec::new();
        find_missing(&schema, &schema, Context::default(), &mut missing);

        assert_eq!(
            missing,
            [
                "default of .salt",
                "x-label of .kind",
                "x-unit of .fat",
                "x-basis of .salt",
                "x-label of .kind \"A\"",
                "default of .sugars",
            ]
        );
    }

    #[test]
    fn default_values_match_leaving_the_fields_out() {
        let schema = spec_entry_schema().to_value();
        let composition = |spec: &Value| {
            let spec: TaggedSpec = serde_json::from_value(spec.clone()).unwrap();
            spec.to_composition().unwrap()
        };

        let specs = schema["definitions"]
            .as_object()
            .unwrap()
            .iter()
            .filter(|(name, _)| name.ends_with("Spec"));
        let mut untested = specs
            .flat_map(|(name, spec)| {
                spec["properties"]
                    .as_object()
                    .into_iter()
                    .flatten()
                    .map(move |field| (name, field))
            })
            .filter_map(|(name, (field, property))| Some(((name, field), property.get("default")?)))
            .collect::<BTreeMap<_, _>>();
        let defaults = untested.clone();

        for spec in get_all_independent_ingredient_specs() {
            let spec = serde_json::to_value(spec.spec).unwrap();

            for ((name, field), default) in defaults.iter().filter(|((name, _), _)| spec.get(name).is_some()) {
                let (mut given, mut left_out) = (spec.clone(), spec.clone());
                given[name][field] = (*default).clone();
                drop(left_out[name].as_object_mut().unwrap().remove(*field));

                if spec[name][field].is_null() || spec == given {
                    assert_eq!(composition(&given), composition(&left_out));
                    let _ = untested.remove(&(*name, *field));
                }
            }
        }
        assert_eq!(untested, BTreeMap::new());
    }

    #[test]
    fn annotate_moves_the_annotations_of_a_variant_to_its_property() {
        let mut schema = schemars::json_schema!({
            "oneOf": [
                { "properties": { "grams": { "type": "number" } }, "x-label": "Weight", "x-unit": "g" },
                { "const": "None", "x-label": "Nothing" },
            ],
        });
        annotate(&mut schema);

        assert_eq!(
            schema.to_value(),
            serde_json::json!({
                "oneOf": [
                    { "properties": { "grams": { "type": "number", "x-label": "Weight", "x-unit": "g" } } },
                    { "const": "None", "x-label": "Nothing" },
                ],
            })
        );
    }

    #[test]
    fn annotate_labels_only_what_has_no_label() {
        let mut schema = schemars::json_schema!({
            "properties": { "total_fat": {}, "msnf": { "x-label": "Milk solids non-fat" }, "sugars": true },
        });
        annotate(&mut schema);

        assert_eq!(
            schema.to_value()["properties"],
            serde_json::json!({
                "total_fat": { "x-label": "Total fat" },
                "msnf": { "x-label": "Milk solids non-fat" },
                "sugars": true,
            })
        );
    }

    #[test]
    fn humanize_splits_names_into_words() {
        for (name, words) in [
            ("fat", "Fat"),
            ("locust_bean_gum", "Locust bean gum"),
            ("MicellarCasein", "Micellar casein"),
            ("CocoaPowderSpec", "Cocoa powder"),
        ] {
            assert_eq!(humanize(name), words);
        }
    }

    #[test]
    fn summarize_description_keeps_only_the_first_paragraph() {
        for (description, summary) in [
            ("One line", "One line"),
            ("Two\nlines", "Two lines"),
            ("Summary\n\nDetails", "Summary"),
            ("Summary[^8]\n[^8]: Source", "Summary[^8]"),
        ] {
            let mut schema = schemars::json_schema!({ "description": description });
            summarize_description(&mut schema);
            assert_eq!(schema.get("description").unwrap(), summary);
        }
    }
}
