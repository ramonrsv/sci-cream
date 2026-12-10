//! WASM/JS-facing view of balancing reports and issues.

use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::{
    balancing::{
        BalanceKey, BalancingReport, get_all_balanceable_keys, get_all_native_balancing_keys,
        get_typical_balancing_keys,
    },
    wasm::{issue::IssueView, util::to_js},
};

#[cfg(doc)]
use crate::properties::PropKey;

/// The WASM/JS-facing form of a [`BalancingReport`]: a flat list of [`IssueView`]s.
#[derive(Serialize, Debug)]
pub struct BalancingReportView {
    /// The issues found in the report.
    pub issues: Vec<IssueView>,
}

impl From<&BalancingReport> for BalancingReportView {
    fn from(report: &BalancingReport) -> Self {
        Self {
            issues: report.issues.iter().map(IssueView::from).collect(),
        }
    }
}

fn serialize_balance_key(key: BalanceKey) -> JsValue {
    to_js(&key).expect("BalanceKey should be serializable to JSON-compatible JS value")
}

/// WASM compatible wrapper for [`get_all_balanceable_keys`], returning an array of JS `PropKey`s.
///
/// **Note**: This function returns enums as strings, directly usable as `PropKey`s on the JS
/// side; [`BalanceKey`]s, like [`PropKey`]s, cannot be directly represented in TypeScript.
#[wasm_bindgen(js_name = "get_all_balanceable_keys")]
#[must_use]
pub fn get_all_balanceable_keys_wasm() -> Vec<JsValue> {
    get_all_balanceable_keys()
        .into_iter()
        .map(serialize_balance_key)
        .collect()
}

/// WASM compatible wrapper for [`get_all_native_balancing_keys`], returning array of JS `PropKey`s.
///
/// **Note**: This function returns enums as strings, directly usable as `PropKey`s on the JS
/// side; [`BalanceKey`]s, like [`PropKey`]s, cannot be directly represented in TypeScript.
#[wasm_bindgen(js_name = "get_all_native_balancing_keys")]
#[must_use]
pub fn get_all_native_balancing_keys_wasm() -> Vec<JsValue> {
    get_all_native_balancing_keys()
        .into_iter()
        .map(serialize_balance_key)
        .collect()
}

/// WASM compatible wrapper for [`get_typical_balancing_keys`], returning an array of JS `PropKey`s.
///
/// **Note**: This function returns enums as strings, directly usable as `PropKey`s on the JS
/// side; [`BalanceKey`]s, like [`PropKey`]s, cannot be directly represented in TypeScript.
#[wasm_bindgen(js_name = "get_typical_balancing_keys")]
#[must_use]
pub fn get_typical_balancing_keys_wasm() -> Vec<JsValue> {
    get_typical_balancing_keys()
        .into_iter()
        .map(serialize_balance_key)
        .collect()
}
