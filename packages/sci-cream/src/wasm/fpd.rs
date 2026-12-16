//! WASM getters for the FPD curve constants, as `wasm_bindgen` can't export a `const`

use wasm_bindgen::prelude::*;

use crate::constants::fpd::{DRAW_TEMP_X_AXIS, SERVING_TEMP_X_AXIS, STANDARD_HARDNESS_X_AXIS};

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
    }
}
