//! Helpers the WASM wrappers share.

use serde::Serialize;
use serde_wasm_bindgen::Serializer;
use wasm_bindgen::JsValue;

use crate::wasm::error::JsResult;

/// Serializes `value` for JS with [`Serializer::json_compatible`]: `None` as `null`, maps (and
/// `#[serde(flatten)]` structs) as plain objects, and bytes as arrays
pub(super) fn to_js(value: &(impl Serialize + ?Sized)) -> JsResult<JsValue> {
    value.serialize(&Serializer::json_compatible()).map_err(Into::into)
}
