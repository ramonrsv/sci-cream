//! WASM getters for the FPD constants, as `wasm_bindgen` can't export a `const`

use wasm_bindgen::prelude::*;

use crate::constants::fpd::{
    DRAW_TEMP_X_AXIS, HOME_FREEZER_TEMP, SERVING_TEMP_X_AXIS, STANDARD_HARDNESS_X_AXIS, STORAGE_FREEZER_TEMP,
};

/// [`DRAW_TEMP_X_AXIS`]: the curve's x value in % at the draw temperature
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_draw_temp_x_axis() -> f64 {
    DRAW_TEMP_X_AXIS
}

/// [`SERVING_TEMP_X_AXIS`]: the curve's x value in % at the serving temperature
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_serving_temp_x_axis() -> f64 {
    SERVING_TEMP_X_AXIS
}

/// [`STANDARD_HARDNESS_X_AXIS`]'s start: the hardness in % below which ice cream counts as soft
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_standard_hardness_x_axis_start() -> f64 {
    STANDARD_HARDNESS_X_AXIS.start
}

/// [`STANDARD_HARDNESS_X_AXIS`]'s end: the hardness in % from which ice cream counts as hard
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_standard_hardness_x_axis_end() -> f64 {
    STANDARD_HARDNESS_X_AXIS.end
}

/// [`HOME_FREEZER_TEMP`]: the temperature in °C of a home freezer
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_home_freezer_temp() -> f64 {
    HOME_FREEZER_TEMP
}

/// [`STORAGE_FREEZER_TEMP`]: the temperature in °C of a storage freezer
#[wasm_bindgen]
#[must_use]
#[allow(clippy::missing_const_for_fn)] // wasm_bindgen does not support const
pub fn get_storage_freezer_temp() -> f64 {
    STORAGE_FREEZER_TEMP
}

#[cfg(test)]
#[cfg_attr(coverage, coverage(off))]
#[expect(clippy::float_cmp)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;

    use super::*;

    #[test]
    fn getters_return_the_constants() {
        assert_eq!(get_draw_temp_x_axis(), DRAW_TEMP_X_AXIS);
        assert_eq!(get_serving_temp_x_axis(), SERVING_TEMP_X_AXIS);
        assert_eq!(get_standard_hardness_x_axis_start(), STANDARD_HARDNESS_X_AXIS.start);
        assert_eq!(get_standard_hardness_x_axis_end(), STANDARD_HARDNESS_X_AXIS.end);
        assert_eq!(get_home_freezer_temp(), HOME_FREEZER_TEMP);
        assert_eq!(get_storage_freezer_temp(), STORAGE_FREEZER_TEMP);
    }
}
