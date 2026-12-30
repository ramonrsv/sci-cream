//! [Potere Anti-Congelante (PAC)](crate::docs#pac-afp-fpdf-se) values (g/100g of sucrose
//! equivalence) for various sweeteners and other ingredients
//!
//! Unless otherwise specified, calculated from their [molar mass](molar_mass) relative to that of
//! sucrose, with [`molar_mass::pac_from_molar_mass`]:
//!
//! ```
//! # use sci_cream::constants::{molar_mass::{self, pac_from_molar_mass}, pac};
//! assert_eq!(pac::GLUCOSE, pac_from_molar_mass(molar_mass::GLUCOSE));
//! assert_eq!(pac::FRUCTOSE, pac_from_molar_mass(molar_mass::FRUCTOSE));
//! assert_eq!(pac::GALACTOSE, pac_from_molar_mass(molar_mass::GALACTOSE));
//! assert_eq!(pac::SUCROSE, pac_from_molar_mass(molar_mass::SUCROSE));
//! assert_eq!(pac::LACTOSE, pac_from_molar_mass(molar_mass::LACTOSE));
//! assert_eq!(pac::MALTOSE, pac_from_molar_mass(molar_mass::MALTOSE));
//! assert_eq!(pac::TREHALOSE, pac_from_molar_mass(molar_mass::TREHALOSE));
//!
//! assert_eq!(pac::ERYTHRITOL, pac_from_molar_mass(molar_mass::ERYTHRITOL));
//! assert_eq!(pac::MALTITOL, pac_from_molar_mass(molar_mass::MALTITOL));
//! assert_eq!(pac::SORBITOL, pac_from_molar_mass(molar_mass::SORBITOL));
//! assert_eq!(pac::XYLITOL, pac_from_molar_mass(molar_mass::XYLITOL));
//! assert_eq!(pac::GLYCERIN, pac_from_molar_mass(molar_mass::GLYCERIN));
//!
//! assert_eq!(pac::ASPARTAME, pac_from_molar_mass(molar_mass::ASPARTAME));
//! assert_eq!(pac::CYCLAMATE, pac_from_molar_mass(molar_mass::CYCLAMATE));
//! assert_eq!(pac::SACCHARIN, pac_from_molar_mass(molar_mass::SACCHARIN));
//! assert_eq!(pac::SUCRALOSE, pac_from_molar_mass(molar_mass::SUCRALOSE));
//!
//! assert_eq!(pac::SALT, pac_from_molar_mass(molar_mass::SALT));
//! assert_eq!(pac::ALCOHOL, pac_from_molar_mass(molar_mass::ALCOHOL));
//! ```

#[cfg(doc)]
use crate::constants::{self, molar_mass};

/// PAC of glucose, calculated from its [molar mass](molar_mass::GLUCOSE)
pub const GLUCOSE: f64 = 190.0;
/// PAC of fructose, calculated from its [molar mass](molar_mass::FRUCTOSE)
pub const FRUCTOSE: f64 = 190.0;
/// PAC of galactose, calculated from its [molar mass](molar_mass::GALACTOSE)
pub const GALACTOSE: f64 = 190.0;
/// PAC of sucrose, calculated from its [molar mass](molar_mass::SUCROSE)
pub const SUCROSE: f64 = 100.0;
/// PAC of lactose, calculated from its [molar mass](molar_mass::LACTOSE)
pub const LACTOSE: f64 = 100.0;
/// PAC of maltose, calculated from its [molar mass](molar_mass::MALTOSE)
pub const MALTOSE: f64 = 100.0;
/// PAC of trehalose, calculated from its [molar mass](molar_mass::TREHALOSE)
pub const TREHALOSE: f64 = 100.0;

/// PAC of erythritol, calculated from its [molar mass](molar_mass::ERYTHRITOL)
pub const ERYTHRITOL: f64 = 280.0;
/// PAC of maltitol, calculated from its [molar mass](molar_mass::MALTITOL)
pub const MALTITOL: f64 = 99.0;
/// PAC of sorbitol, calculated from its [molar mass](molar_mass::SORBITOL)
pub const SORBITOL: f64 = 187.0;
/// PAC of xylitol, calculated from its [molar mass](molar_mass::XYLITOL)
pub const XYLITOL: f64 = 224.0;
/// PAC of glycerin, calculated from its [molar mass](molar_mass::GLYCERIN)
pub const GLYCERIN: f64 = 371.0;

/// PAC of aspartame, calculated from its [molar mass](molar_mass::ASPARTAME)
pub const ASPARTAME: f64 = 116.0;
/// PAC of cyclamate, calculated from its [molar mass](molar_mass::CYCLAMATE)
pub const CYCLAMATE: f64 = 170.0;
/// PAC of saccharin, calculated from its [molar mass](molar_mass::SACCHARIN)
pub const SACCHARIN: f64 = 186.0;
/// PAC of sucralose, calculated from its [molar mass](molar_mass::SUCRALOSE)
pub const SUCRALOSE: f64 = 86.0;

/// PAC of salt, calculated from its [molar mass](molar_mass::SALT)
pub const SALT: f64 = 585.0;
/// PAC of alcohol, calculated from its [molar mass](molar_mass::ALCOHOL)
pub const ALCOHOL: f64 = 743.0;

/// PAC for typical salt content in milk solids non-fat (MSNF) and whey solids (WS)
///
/// This value was reverse engineered from [`constants::fpd::FPD_CONST_FOR_MSNF_WS_SALTS`],
/// calculated via [`get_pac_from_fpd_polynomial(...)`](crate::fpd::get_pac_from_fpd_polynomial)
/// with argument [`constants::fpd::FPD_CONST_FOR_MSNF_WS_SALTS`] for the target FPD, and using
/// the polynomial described by [`constants::fpd::PAC_TO_FPD_POLY_COEFFS`].
//
// @todo Derive the milk salts' PAC from the milk minerals, replacing this constant, which doesn't
// hold for concentrates that have a lower relative mineral content.
pub const MSNF_WS_SALTS: f64 = 36.740_405_761_491_57;
