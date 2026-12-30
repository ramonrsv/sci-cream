//! JSON schema of the specs, for tools that show or edit them without the crate, e.g. the web app
//!
//! The schema is derived from the spec types, so it names every field, with its type, whether it's
//! required, and the summary of its doc comment. They are in declaration order, but for those of a
//! flattened field, e.g. a spec's basis, which come last.

use schemars::{Schema, generate::SchemaSettings, transform::RecursiveTransform};

use crate::specs::SpecEntry;

/// JSON schema of a [`SpecEntry`], either an ingredient with any of the specs, or an alias
///
/// It describes the JSON that a [`SpecEntry`] deserializes from, in draft 7, as later drafts
/// describe a `(component, weight)` tuple in a way that some TypeScript generators can't read.
#[must_use]
pub fn spec_entry_schema() -> Schema {
    SchemaSettings::draft07()
        .with_transform(RecursiveTransform(summarize_description))
        .into_generator()
        .into_root_schema_for::<SpecEntry>()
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

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use super::*;

    #[test]
    fn spec_entry_schema_matches_snapshot() {
        insta::assert_snapshot!(serde_json::to_string_pretty(&spec_entry_schema()).unwrap());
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
