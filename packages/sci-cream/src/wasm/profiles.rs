//! WASM/JS-facing [`compose_ranges`], [`detect_base`], and [`detect_flavors`], with views of their
//! results.

use std::ops::RangeInclusive;

use serde::Serialize;
use serde_wasm_bindgen::Serializer;
use wasm_bindgen::prelude::*;

use crate::{
    composition::Composition as RustComposition,
    profiles::{Base, ComposedRanges, Profile, ProfileIssue, Style, compose_ranges, detect_base, detect_flavors},
    properties::PropKey,
    wasm::{Composition, error::JsResult},
};

#[cfg(doc)]
use crate::{
    balancing::Severity,
    profiles::{ComposedRange, PropRange},
};

/// A range's bounds, flattened for the WASM/JS boundary
#[derive(Serialize, PartialEq, Copy, Clone, Debug)]
pub struct BoundsView {
    /// The lower bound
    pub min: f64,
    /// The upper bound
    pub max: f64,
}

impl From<&RangeInclusive<f64>> for BoundsView {
    fn from(range: &RangeInclusive<f64>) -> Self {
        Self {
            min: *range.start(),
            max: *range.end(),
        }
    }
}

/// A key's [`ComposedRange`], flattened for the WASM/JS boundary
#[derive(Serialize, PartialEq, Copy, Clone, Debug)]
pub struct ComposedRangeView {
    /// The key graded by the range, a `PropKey` string on the JS side
    pub key: PropKey,
    /// The acceptable values, from [`PropRange::acceptable`]
    pub acceptable: BoundsView,
    /// The ideal band within them, from [`PropRange::ideal`], or `null` where there is none
    pub ideal: Option<BoundsView>,
}

/// A [`ProfileIssue`], flattened for the WASM/JS boundary, as balancing's issues are
#[derive(Serialize, PartialEq, Eq, Debug)]
pub struct ProfileIssueView {
    /// The issue's [`Severity`], as a string: "error" or "warning"
    pub severity: &'static str,
    /// The key the issue concerns, a `PropKey` string on the JS side
    pub key: PropKey,
    /// The human-readable message describing the issue
    pub message: String,
}

/// The WASM/JS-facing form of [`ComposedRanges`]
#[derive(Serialize, PartialEq, Debug)]
pub struct ComposedRangesView {
    /// The ranges, in [`ComposedRanges::ranges`]'s order
    pub ranges: Vec<ComposedRangeView>,
    /// The issues, in [`ComposedRanges::issues`]'s order
    pub issues: Vec<ProfileIssueView>,
}

impl From<&ComposedRanges> for ComposedRangesView {
    fn from(composed: &ComposedRanges) -> Self {
        let ranges = composed
            .ranges
            .iter()
            .map(|composed| ComposedRangeView {
                key: composed.key,
                acceptable: (&composed.range.acceptable).into(),
                ideal: composed.range.ideal.as_ref().map(Into::into),
            })
            .collect();
        let issues = composed
            .issues
            .iter()
            .map(|issue| ProfileIssueView {
                severity: issue.severity().label(),
                key: match issue {
                    ProfileIssue::EmptyRange { key, .. } | ProfileIssue::EmptyIdeal { key, .. } => *key,
                },
                message: issue.to_string(),
            })
            .collect();
        Self { ranges, issues }
    }
}

/// Serializes `value` for JS, with maps as objects and `None` as `null`
fn to_js(value: &impl Serialize) -> JsResult<JsValue> {
    value.serialize(&Serializer::json_compatible()).map_err(Into::into)
}

/// WASM compatible wrapper for [`compose_ranges`], returning a [`ComposedRangesView`]
///
/// `profile` is a [`Profile`] in its serde form, each variant named as a string: e.g.
/// `{ style: "IceCream", tier: "Premium", base: "Custard", flavors: ["Nut"] }`.
///
/// # Errors
///
/// Returns an error if `profile` doesn't deserialize into a [`Profile`], or if [`compose_ranges`]
/// rejects it.
#[wasm_bindgen(js_name = "compose_ranges")]
pub fn compose_ranges_wasm(profile: JsValue) -> JsResult<JsValue> {
    let profile = serde_wasm_bindgen::from_value::<Profile>(profile)?;
    to_js(&ComposedRangesView::from(&compose_ranges(&profile)?))
}

/// WASM compatible wrapper for [`detect_base`], returning the base's name as a string, such as
/// `"Custard"`, or `null` for a style that takes no base
///
/// # Errors
///
/// Returns an error if the base fails to serialize.
#[wasm_bindgen(js_name = "detect_base")]
pub fn detect_base_wasm(style: Style, composition: &Composition) -> JsResult<JsValue> {
    match detect_base(style, &RustComposition::from(*composition)) {
        Some(Base::IceCream(base)) => to_js(&base),
        Some(Base::Gelato(base)) => to_js(&base),
        None => Ok(JsValue::NULL),
    }
}

/// WASM compatible wrapper for [`detect_flavors`], returning the flavors' names as strings, such
/// as `["Chocolate", "Nut"]`
///
/// # Errors
///
/// Returns an error if the flavors fail to serialize.
#[wasm_bindgen(js_name = "detect_flavors")]
pub fn detect_flavors_wasm(composition: &Composition) -> JsResult<JsValue> {
    to_js(&detect_flavors(&RustComposition::from(*composition)))
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[allow(clippy::unwrap_used)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    #[expect(unused_imports)]
    use crate::tests::asserts::*;

    use super::*;
    use crate::{
        composition::CompKey,
        profiles::{ComposedRange, Facet, Flavor, PropRange},
    };

    fn sample_composed_ranges() -> ComposedRanges {
        ComposedRanges {
            ranges: vec![
                ComposedRange {
                    key: CompKey::MSNF.into(),
                    range: PropRange::new(5.0..=15.0).with_ideal(10.0..=12.0),
                },
                ComposedRange {
                    key: CompKey::Salt.into(),
                    range: PropRange::new(0.0..=0.2),
                },
            ],
            issues: vec![ProfileIssue::EmptyIdeal {
                key: CompKey::POD.into(),
                facets: vec![Facet::Style(Style::Sorbet), Facet::Flavor(Flavor::Alcohol)],
            }],
        }
    }

    #[test]
    fn composed_ranges_view_flattens_ranges_and_issues() {
        let composed = sample_composed_ranges();
        assert_eq!(
            ComposedRangesView::from(&composed),
            ComposedRangesView {
                ranges: vec![
                    ComposedRangeView {
                        key: CompKey::MSNF.into(),
                        acceptable: BoundsView { min: 5.0, max: 15.0 },
                        ideal: Some(BoundsView { min: 10.0, max: 12.0 }),
                    },
                    ComposedRangeView {
                        key: CompKey::Salt.into(),
                        acceptable: BoundsView { min: 0.0, max: 0.2 },
                        ideal: None,
                    },
                ],
                issues: vec![ProfileIssueView {
                    severity: "warning",
                    key: CompKey::POD.into(),
                    message: composed.issues[0].to_string(),
                }],
            }
        );
    }

    #[test]
    fn composed_ranges_view_serializes_to_the_shape_ts_reads() {
        let json = serde_json::to_value(ComposedRangesView::from(&sample_composed_ranges())).unwrap();
        assert_eq!(
            json,
            serde_json::json!({
                "ranges": [
                    { "key": "MSNF", "acceptable": { "min": 5.0, "max": 15.0 }, "ideal": { "min": 10.0, "max": 12.0 } },
                    { "key": "Salt", "acceptable": { "min": 0.0, "max": 0.2 }, "ideal": null },
                ],
                "issues": [{
                    "severity": "warning",
                    "key": "POD",
                    "message": "The rules of Sorbet, Alcohol push the ideal band of 'POD' outside its acceptable range",
                }],
            })
        );
    }
}
