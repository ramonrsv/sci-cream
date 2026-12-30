//! Molar mass values (g/mol) for various sweeteners and other ingredients
//!
//! Used to calculate [PAC](crate::docs#pac-afp-fpdf-se) based on molar mass relative to that of
//! sucrose. These values are sourced from the respective Wikipedia articles for each ingredient.

/// Calculate [PAC](crate::docs#pac-afp-fpdf-se) from molar mass, expressed as g/100g of
/// sucrose equivalence
///
/// Calculate PAC based on a molar mass relative to that of sucrose of 342.30 g/mol, e.g.
/// glucose has a molar mass of 180.16 g/mol, so its PAC is 342.30 / 180.16 * 100 = 190.
#[must_use]
pub const fn pac_from_molar_mass(molar_mass: f64) -> f64 {
    (SUCROSE / molar_mass * 100.0).floor()
}

/// Molar mass (g/mol) of glucose
pub const GLUCOSE: f64 = 180.156;
/// Molar mass (g/mol) of fructose
pub const FRUCTOSE: f64 = 180.156;
/// Molar mass (g/mol) of galactose
pub const GALACTOSE: f64 = 180.156;
/// Molar mass (g/mol) of sucrose
pub const SUCROSE: f64 = 342.30;
/// Molar mass (g/mol) of lactose
pub const LACTOSE: f64 = 342.297;
/// Molar mass (g/mol) of maltose
pub const MALTOSE: f64 = 342.297;
/// Molar mass (g/mol) of trehalose
pub const TREHALOSE: f64 = 342.296;

/// Molar mass (g/mol) of erythritol
pub const ERYTHRITOL: f64 = 122.12;
/// Molar mass (g/mol) of maltitol
pub const MALTITOL: f64 = 344.313;
/// Molar mass (g/mol) of sorbitol
pub const SORBITOL: f64 = 182.17;
/// Molar mass (g/mol) of xylitol
pub const XYLITOL: f64 = 152.146;
/// Molar mass (g/mol) of glycerin
pub const GLYCERIN: f64 = 92.094;

/// Molar mass (g/mol) of aspartame
pub const ASPARTAME: f64 = 294.307;
/// Molar mass (g/mol) of cyclamate, as its sodium salt
pub const CYCLAMATE: f64 = 201.22;
/// Molar mass (g/mol) of saccharin
pub const SACCHARIN: f64 = 183.18;
/// Molar mass (g/mol) of sucralose
pub const SUCRALOSE: f64 = 397.63;

/// Molar mass (g/mol) of salt (sodium chloride)
pub const SALT: f64 = 58.443;
/// Molar mass (g/mol) of sodium
pub const SODIUM: f64 = 22.990;
/// Molar mass (g/mol) of alcohol (ethanol)
pub const ALCOHOL: f64 = 46.069;
