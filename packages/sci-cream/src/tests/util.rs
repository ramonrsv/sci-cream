//! Miscellaneous utility functions used in tests across the codebase.

use std::{any::type_name, fmt::Debug};

use approx::AbsDiffEq;
use strum::IntoEnumIterator;

use crate::tests::asserts::shadow_asserts::{assert_eq, assert_ne};
use crate::tests::asserts::*;

use crate::tests::embedded::variants::get_embedded_or_variant_comp_by_name;

use crate::{
    composition::{CompKey, Composition, RatioKey},
    constants::energy,
    data::get_spec_entry_by_name,
    error::Result,
    fpd::FpdKey,
    properties::{MixProperties, PropKey},
    specs::{AliasSpec, SpecEntry},
    validate::{verify_are_equal, verify_is_subset},
};

/// Checks that `comp` satisfies the structural forest's additive invariants: every roll-up's parts
/// sum to no more than the roll-up, and residual-free roll-ups equal their parts exactly.
///
/// It also pins the per-source SNFS residual the forest leaves unverified: `TotalSNFS` must equal
/// the sum of every source's sugar-free non-fat solids exactly.
pub(crate) fn verify_structural_consistency(comp: &Composition) -> Result<()> {
    for key in CompKey::iter().filter(|key| key.is_rollup()) {
        let parts_sum: f64 = key.children().iter().map(|&part| comp.get(part)).sum();
        let whole = comp.get(key);

        if key.is_residual_free_rollup() {
            verify_are_equal(whole, parts_sum)?;
        } else {
            verify_is_subset(parts_sum, whole, &format!("{key:?} parts sum"))?;
        }
    }

    let snfs_by_source = comp.solids.milk.snfs()
        + comp.solids.cocoa.snfs()
        + comp.solids.nut.snfs()
        + comp.solids.egg.all().snfs()
        + comp.solids.other.snfs();
    verify_are_equal(comp.get(CompKey::TotalSNFS), snfs_by_source)?;

    Ok(())
}

/// Asserts that two composition values for a key are equal within a given percentage tolerance.
pub(crate) fn assert_comp_eq_percent(lhs: &Composition, rhs: &Composition, key: CompKey, tolerance_percent: f64) {
    let lhs = lhs.get(key);
    let rhs = rhs.get(key);
    let tolerance = lhs * tolerance_percent / 100.0;

    assert_true!(
        lhs.abs_diff_eq(&rhs, tolerance),
        "Composition values for {:?} differ by {:.2}% (max allowed {:.2}%)",
        key,
        relative_error_percent(rhs, lhs).abs(),
        tolerance_percent
    );
}

/// Asserts that all fields, as an all-[`f64`] struct's `to_array` returns them, are equal to zero
pub(crate) fn assert_f64_fields_eq_zero(fields: &[f64]) {
    #[allow(clippy::float_cmp)] // We want to check for exact equality after init
    for field in fields {
        assert_eq!(field, &0.0);
    }
}

/// Asserts that all fields, as an all-[`f64`] struct's `to_array` returns them, are not zero
pub(crate) fn assert_f64_fields_ne_zero(fields: &[f64]) {
    #[allow(clippy::float_cmp)] // We want to check for exact (in)equality after init
    for field in fields {
        assert_ne!(field, &0.0);
    }
}

/// Counts a struct's fields from a list of all of them, which it checks against the struct
///
/// It destructures `Name::new()` without `..`, so a field missing from the list, or not in the
/// struct, fails to compile. Usable in a `const`, as `Name::new()` is a `const fn`:
///
/// ```text
/// const FIELD_COUNT: usize = count_fields! { Micro { salt, stabilizers, emulsifiers } };
/// ```
macro_rules! count_fields {
    ( $name:ident { $( $field:ident ),+ $(,)? } ) => {{
        let $name { $( $field: _ ),+ } = $name::new();

        [$( stringify!($field) ),+].len()
    }};
}

pub(crate) use count_fields;

/// Returns, for each field of an all-[`f64`] struct, a function adding a value to only that field
///
/// Pass the struct's `to_array` and `from_array`, which `f64_fields!` generates, so the functions
/// cover every field in declared order, including any added later.
pub(crate) fn field_modifiers<T, const N: usize>(
    to_array: fn(&T) -> [f64; N],
    from_array: fn([f64; N]) -> T,
) -> impl Iterator<Item = impl Fn(&mut T, f64)> {
    (0..N).map(move |index| {
        move |value: &mut T, delta: f64| {
            let mut values = to_array(value);
            values[index] += delta;
            *value = from_array(values);
        }
    })
}

/// Asserts keyed values against a table of `(key, value)` rows, reporting every mismatch at once.
///
/// Rows follow the keys' declaration order, so every table reads the same way. A mismatch prints
/// as a corrected row, ready to paste into the table.
pub(crate) trait AssertKeys {
    /// The key the values are read by
    type Key: PartialEq + Copy + Debug;

    /// Every key, in declaration order
    fn keys() -> impl Iterator<Item = Self::Key>;

    /// The value under `key`
    fn key_value(&self, key: Self::Key) -> f64;

    /// `key` as a table row writes it, e.g. `CompKey::Casein`
    fn key_literal(key: Self::Key) -> String {
        let path = type_name::<Self::Key>();
        let key_type = path.rsplit_once("::").map_or(path, |(_, name)| name);
        format!("{key_type}::{key:?}")
    }

    /// Asserts each listed key to six decimals, see [`eq_6dp`], and every unlisted key exactly zero
    #[track_caller]
    fn assert_all_keys(&self, expected: &[(Self::Key, f64)]) {
        assert_declaration_order::<Self>(expected);
        let mismatches: Vec<String> = Self::keys()
            .filter_map(|key| {
                let actual = self.key_value(key);
                match expected.iter().find(|(listed, _)| *listed == key) {
                    Some(&(_, value)) => listed_mismatch::<Self>(key, value, actual),
                    None => (actual != 0.0).then(|| format!("{}, // unlisted", row::<Self>(key, actual))),
                }
            })
            .collect();
        assert_no_mismatches(&mismatches, Self::keys().count(), "keys");
    }

    /// Asserts each listed key to six decimals, see [`eq_6dp`], leaving unlisted keys unchecked
    #[track_caller]
    fn assert_keys(&self, expected: &[(Self::Key, f64)]) {
        assert_declaration_order::<Self>(expected);
        let mismatches: Vec<String> = expected
            .iter()
            .filter_map(|&(key, value)| listed_mismatch::<Self>(key, value, self.key_value(key)))
            .collect();
        assert_no_mismatches(&mismatches, expected.len(), "listed keys");
    }
}

impl AssertKeys for Composition {
    type Key = CompKey;

    fn keys() -> impl Iterator<Item = CompKey> {
        CompKey::iter()
    }

    fn key_value(&self, key: CompKey) -> f64 {
        self.get(key)
    }
}

impl AssertKeys for MixProperties {
    type Key = PropKey;

    /// [`PropKey`]'s variants in order, each through its inner key's declaration order
    fn keys() -> impl Iterator<Item = PropKey> {
        CompKey::iter()
            .map(PropKey::Comp)
            .chain(RatioKey::iter().map(PropKey::Ratio))
            .chain(FpdKey::iter().map(PropKey::Fpd))
    }

    fn key_value(&self, key: PropKey) -> f64 {
        self.get(key)
    }

    /// The inner key's `.into()`, as property tables write it under glob imports of the key types
    fn key_literal(key: PropKey) -> String {
        match key {
            PropKey::Comp(key) => format!("{key:?}.into()"),
            PropKey::Ratio(key) => format!("{key:?}.into()"),
            PropKey::Fpd(key) => format!("{key:?}.into()"),
        }
    }
}

/// Panics unless `rows` follow the keys' declaration order, which also rules out repeats
#[track_caller]
fn assert_declaration_order<A: AssertKeys + ?Sized>(rows: &[(A::Key, f64)]) {
    let position = |key: A::Key| A::keys().position(|variant| variant == key);
    for ((before, _), (after, _)) in rows.iter().zip(rows.iter().skip(1)) {
        assert!(before != after, "{after:?} is listed twice");
        assert!(position(*before) < position(*after), "{after:?} must come before {before:?}, in declaration order");
    }
}

/// The corrected row for `key`, if `actual` misses the listed `value`
fn listed_mismatch<A: AssertKeys + ?Sized>(key: A::Key, value: f64, actual: f64) -> Option<String> {
    (!eq_6dp(&actual, &value)).then(|| format!("{}, // expected {value:?}", row::<A>(key, actual)))
}

/// `key` and `value` as a table row, e.g. `(CompKey::Casein, 67.178_732)`
fn row<A: AssertKeys + ?Sized>(key: A::Key, value: f64) -> String {
    format!("({}, {})", A::key_literal(key), literal(value))
}

/// `value` as a float literal for a table row: at most six decimals, separated the way
/// `clippy::unreadable_literal` asks, and in exponent form when too small for six decimals
fn literal(value: f64) -> String {
    if value != 0.0 && value.abs() < 5e-7 {
        return format!("{value:e}");
    }
    let fixed = format!("{value:.6}");
    let Some((int, frac)) = fixed.split_once('.') else {
        return fixed; // NaN or infinite
    };
    match frac.trim_end_matches('0') {
        "" => format!("{int}.0"),
        frac if frac.len() > 5 => format!("{int}.{}_{}", &frac[..3], &frac[3..]),
        frac => format!("{int}.{frac}"),
    }
}

/// Panics listing `mismatches`, out of `checked` keys of the kind `what` names
#[track_caller]
fn assert_no_mismatches(mismatches: &[String], checked: usize, what: &str) {
    assert!(
        mismatches.is_empty(),
        "Table mismatch in {} of {checked} {what}:\n    {}\n",
        mismatches.len(),
        mismatches.join("\n    ")
    );
}

/// Symmetric relative difference between two values, as a percentage.
///
/// The larger magnitude is used as the denominator so the result does not depend on argument
/// order, and so that a zero on one side yields a finite (100%) difference rather than infinity.
/// Two exact zeroes are treated as a 0% difference.
pub(crate) fn relative_diff_percent(lhs: f64, rhs: f64) -> f64 {
    let denominator = lhs.abs().max(rhs.abs());

    #[allow(clippy::float_cmp)] // An exact zero denominator is the only degenerate case to guard
    if denominator == 0.0 {
        0.0
    } else {
        (lhs - rhs).abs() / denominator * 100.0
    }
}

/// Relative error of a value against a nonzero baseline, as a signed percentage.
///
/// Unlike [`relative_diff_percent`], it divides by the `baseline`'s magnitude, so the argument
/// order matters, and keeps the sign, positive where `value` exceeds the `baseline`.
pub(crate) fn relative_error_percent(value: f64, baseline: f64) -> f64 {
    (value - baseline) / baseline.abs() * 100.0
}

/// Root mean square of a set of values, i.e. `sqrt(mean(vᵢ²))`.
///
/// Returns `0.0` for an empty slice rather than the `NaN` the naive `0 / 0` would produce, since
/// the mean of no values is taken to be zero here.
pub(crate) fn root_mean_square(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }

    #[allow(clippy::cast_precision_loss)] // Value counts stay far below f64's exact-integer range
    let count = values.len() as f64;

    (values.iter().map(|value| value * value).sum::<f64>() / count).sqrt()
}

/// Difference between two component values expressed as percentage points of each source's total
/// solids — a proxy for "how different will the resulting ice cream mix composition be if I
/// substitute one source for the other while dosing each to the same solids contribution."
///
/// `lhs` / `rhs` are per-100g-of-product values; `ts_lhs` / `ts_rhs` are per-100g-of-product
/// [`CompKey::TotalSolids`]. The output is `|lhs/ts_lhs - rhs/ts_rhs| × 100`, in percentage
/// points of solids composition. For keys that aren't components-of-solids
/// ([`CompKey::TotalSolids`] itself, [`CompKey::Water`]), pass the raw 100.0 as the TS values so
/// the function degenerates to a direct percentage-point diff.
///
/// A zero [`CompKey::TotalSolids`] on either side is treated as a zero solids fraction.
pub(crate) fn solids_fraction_diff_pp(lhs: f64, ts_lhs: f64, rhs: f64, ts_rhs: f64) -> f64 {
    #[allow(clippy::float_cmp)] // Exact zero TS is the only degenerate case to guard
    let frac_lhs = if ts_lhs == 0.0 { 0.0 } else { lhs / ts_lhs };
    #[allow(clippy::float_cmp)]
    let frac_rhs = if ts_rhs == 0.0 { 0.0 } else { rhs / ts_rhs };
    (frac_lhs - frac_rhs).abs() * 100.0
}

/// Returns the appropriate total solids "denominator" for solids-fraction comparison of `key`.
///
/// For component-of-solids keys (every fat, sugar, protein, mineral, derived value, etc.), this
/// returns the composition's [`CompKey::TotalSolids`]. For keys that are already in "fraction of
/// whole product" units ([`CompKey::TotalSolids`] itself, [`CompKey::Water`]), it returns 100,
/// which makes [`solids_fraction_diff_pp`] degenerate into a direct percentage-point comparison.
///
/// For [`CompKey::Energy`] it returns [`CompKey::TotalSolids`] times [`FAT_SWAP_KCAL_PER_G`].
/// Per 100 g of solids, energy spans about 400–900 kcal against the mass components' 0–100 g, so
/// this reads its gap in their unit instead: the pp of solids that would have to move from
/// carbohydrate or protein to fat to produce it. Energy still reads past the mass keys where fat
/// displaces zero-kcal fiber or ash, nearly twice as far, or where a label states energy its
/// macronutrients don't give, as calorie rounding on a small serving does.
fn solids_denominator_for(key: CompKey, comp: &Composition) -> f64 {
    match key {
        CompKey::TotalSolids | CompKey::Water => 100.0,
        CompKey::Energy => comp.get(CompKey::TotalSolids) * FAT_SWAP_KCAL_PER_G,
        _ => comp.get(CompKey::TotalSolids),
    }
}

/// The most energy, in kcal, that a gram of solids gains moving from carbohydrate or protein to
/// fat, so for any such move energy reads no more than the mass keys do.
const FAT_SWAP_KCAL_PER_G: f64 = energy::FATS - energy::CARBOHYDRATES.min(energy::PROTEINS);

/// A per-key tolerance table: a single default ceiling plus optional per-key overrides, and
/// per-source ones for the pairs of sources that [`assert_compositions_consistent`] compares.
///
/// The unit of the ceiling is defined by whatever metric the caller compares against it (e.g.
/// percentage points of solids composition for [`assert_compositions_consistent`], or relative
/// error for balancing backstops) — this type only stores and looks up the per-key value.
pub(crate) struct KeyCeiling<K> {
    default_pp: f64,
    overrides: Vec<(K, f64)>,
    source_overrides: Vec<(&'static str, K, f64)>,
}

impl<K: PartialEq + Copy> KeyCeiling<K> {
    /// Creates a ceiling where every key allows up to `default_pp`.
    pub(crate) const fn new(default_pp: f64) -> Self {
        Self {
            default_pp,
            overrides: Vec::new(),
            source_overrides: Vec::new(),
        }
    }

    /// Creates a ceiling with a tight default and no overrides.
    pub(crate) const fn exact() -> Self {
        Self::new(EPSILON_8DP)
    }

    /// Overrides the ceiling for a single key, e.g. for a value with known wide variance.
    #[must_use]
    pub(crate) fn with(mut self, key: K, pp: f64) -> Self {
        self.overrides.push((key, pp));
        self
    }

    /// Overrides the ceiling for a single key in the pairs that include `source`, e.g. for a label
    /// that rounds the key's value coarsely, keeping the key's ceiling for the other pairs.
    #[must_use]
    pub(crate) fn with_source(mut self, source: &'static str, key: K, pp: f64) -> Self {
        self.source_overrides.push((source, key, pp));
        self
    }

    /// Overrides the ceiling for several keys in the pairs that include `source`, as
    /// [`with_source`](Self::with_source) does for each.
    #[must_use]
    pub(crate) fn with_source_keys(mut self, source: &'static str, overrides: &[(K, f64)]) -> Self {
        self.source_overrides
            .extend(overrides.iter().map(|&(key, pp)| (source, key, pp)));
        self
    }

    /// Returns the ceiling that applies to `key`.
    pub(crate) fn for_key(&self, key: K) -> f64 {
        self.overrides
            .iter()
            .find(|(overridden, _)| *overridden == key)
            .map_or(self.default_pp, |(_, pp)| *pp)
    }

    /// Returns the ceiling that applies to `key` between sources `a` and `b`: the larger of their
    /// overrides for it, or the key's ceiling if neither has one.
    pub(crate) fn for_pair(&self, key: K, a: &str, b: &str) -> f64 {
        self.source_overrides
            .iter()
            .filter(|(source, overridden, _)| *overridden == key && [a, b].contains(source))
            .map(|(_, _, pp)| *pp)
            .reduce(f64::max)
            .unwrap_or_else(|| self.for_key(key))
    }
}

/// Asserts that several compositions of the same conceptual ingredient agree within a ceiling.
///
/// Every pair of `sources` (a `(label, composition)` slice) is compared across `keys`; a key whose
/// [`solids_fraction_diff_pp`] (in percentage points of each source's solids composition) exceeds
/// the pair's [`KeyCeiling`] entry fails the assertion, as does a per-source override for a label
/// not among `sources`. This is a deliberately loose backstop against regressions — the precise
/// per-key discrepancies are recorded separately by [`compare_compositions`] snapshots.
pub(crate) fn assert_compositions_consistent(
    sources: &[(&str, Composition)],
    keys: &[CompKey],
    ceiling: &KeyCeiling<CompKey>,
) {
    for (source, ..) in &ceiling.source_overrides {
        assert_true!(
            sources.iter().any(|(label, _)| label == source),
            "Ceiling override for {} matches none of the sources",
            source
        );
    }

    for &key in keys {
        for (index, (label_a, comp_a)) in sources.iter().enumerate() {
            for (label_b, comp_b) in &sources[index + 1..] {
                let limit = ceiling.for_pair(key, label_a, label_b);
                let diff = solids_fraction_diff_pp(
                    comp_a.get(key),
                    solids_denominator_for(key, comp_a),
                    comp_b.get(key),
                    solids_denominator_for(key, comp_b),
                );
                assert_true!(
                    diff <= limit,
                    "Composition values for {:?} differ by {:.2} pp of solids between {} and {} (ceiling {:.2} pp)",
                    key,
                    diff,
                    label_a,
                    label_b,
                    limit
                );
            }
        }
    }
}

/// Builds a deterministic, human-readable report of per-key discrepancies between `sources`.
///
/// For each source pair the report lists the [`solids_fraction_diff_pp`] of every `keys` entry —
/// in percentage points of each source's [`CompKey::TotalSolids`] composition. It is intended to
/// be captured by an `insta` snapshot so discrepancies stay documented and are reviewed when the
/// underlying ingredients data changes.
pub(crate) fn compare_compositions(sources: &[(&str, Composition)], keys: &[CompKey]) -> String {
    let labels: Vec<&str> = sources.iter().map(|(label, _)| *label).collect();
    let mut lines = vec![format!("sources: {}", labels.join(", "))];

    for (index, (label_a, comp_a)) in sources.iter().enumerate() {
        for (label_b, comp_b) in &sources[index + 1..] {
            lines.push(String::new());
            for &key in keys {
                let key_name = format!("{key:?}");
                let diff = solids_fraction_diff_pp(
                    comp_a.get(key),
                    solids_denominator_for(key, comp_a),
                    comp_b.get(key),
                    solids_denominator_for(key, comp_b),
                );
                lines.push(format!("{key_name:<18} {diff:>6.2} pp  ({label_a} vs {label_b})"));
            }
        }
    }

    lines.join("\n")
}

/// Pairs a source label with the named ingredient's composition, embedded or test-only, for the
/// cross-source `compare_specs` suites that line up labelled sources of one conceptual ingredient.
pub(crate) fn source_str_to_comp(names: (&'static str, &str)) -> (&'static str, Composition) {
    (names.0, get_embedded_or_variant_comp_by_name(names.1))
}

/// Returns true if the given `alias` resolves to an [`AliasSpec`] whose `for_name` matches `name`.
pub(crate) fn is_alias_for(alias: &str, name: &str) -> bool {
    if let Ok(SpecEntry::Alias(AliasSpec { for_name, .. })) = get_spec_entry_by_name(alias) {
        for_name == name
    } else {
        false
    }
}

#[cfg(test)]
mod tests {
    use crate::tests::asserts::shadow_asserts::assert_eq;
    use crate::tests::asserts::{assert_eq_flt, assert_true};

    use super::{
        AssertKeys, EPSILON_6DP, FAT_SWAP_KCAL_PER_G, KeyCeiling, assert_comp_eq_percent,
        assert_compositions_consistent, assert_f64_fields_eq_zero, assert_f64_fields_ne_zero, compare_compositions,
        field_modifiers, literal, relative_diff_percent, relative_error_percent, root_mean_square,
        solids_denominator_for, solids_fraction_diff_pp,
    };
    use crate::{
        composition::{CompKey, Composition, Micro, MilkProteins, RatioKey, Solids, SolidsBreakdown},
        properties::MixProperties,
    };

    /// Builds a stub composition with [`CompKey::TotalSolids`] equal to `ts`, all under
    /// `milk.proteins`. Used by the assertion tests below that compare [`CompKey::TotalSolids`]
    /// itself, so the metric reduces to a direct percentage-point diff.
    fn comp_ts(ts: f64) -> Composition {
        Composition::new().solids(Solids::new().milk(SolidsBreakdown::new().proteins(MilkProteins::new().casein(ts))))
    }

    /// Energy alone over an empty, all-water composition, so only `Energy` and `Water` are nonzero
    fn comp() -> Composition {
        Composition::new().energy(50.0)
    }

    // --- relative_diff_percent ---

    #[test]
    fn relative_diff_percent_is_zero_for_equal_values() {
        assert_eq_flt!(relative_diff_percent(50.0, 50.0), 0.0);
    }

    #[test]
    fn relative_diff_percent_treats_two_zeroes_as_zero() {
        assert_eq_flt!(relative_diff_percent(0.0, 0.0), 0.0);
    }

    #[test]
    fn relative_diff_percent_uses_larger_magnitude_as_denominator() {
        // An absolute difference of 10 over a larger magnitude of 110.
        assert_eq_flt!(relative_diff_percent(100.0, 110.0), 10.0 / 110.0 * 100.0);
    }

    #[test]
    fn relative_diff_percent_is_independent_of_argument_order() {
        assert_eq_flt!(relative_diff_percent(100.0, 110.0), relative_diff_percent(110.0, 100.0));
    }

    #[test]
    fn relative_diff_percent_is_100_when_one_side_is_zero() {
        assert_eq_flt!(relative_diff_percent(0.0, 5.0), 100.0);
        assert_eq_flt!(relative_diff_percent(5.0, 0.0), 100.0);
    }

    // --- relative_error_percent ---

    #[test]
    fn relative_error_percent_is_zero_for_equal_values() {
        assert_eq_flt!(relative_error_percent(50.0, 50.0), 0.0);
    }

    #[test]
    fn relative_error_percent_uses_baseline_as_denominator() {
        // The same difference of 10 reads against whichever side is the baseline.
        assert_eq_flt!(relative_error_percent(110.0, 100.0), 10.0);
        assert_eq_flt!(relative_error_percent(100.0, 110.0), -10.0 / 110.0 * 100.0);
    }

    #[test]
    fn relative_error_percent_is_positive_above_the_baseline() {
        assert_eq_flt!(relative_error_percent(6.0, 5.0), 20.0);
        assert_eq_flt!(relative_error_percent(4.0, 5.0), -20.0);
        assert_eq_flt!(relative_error_percent(-4.0, -5.0), 20.0);
    }

    // --- root_mean_square ---

    #[test]
    fn root_mean_square_of_empty_is_zero() {
        assert_eq_flt!(root_mean_square(&[]), 0.0);
    }

    #[test]
    fn root_mean_square_of_single_value_is_its_magnitude() {
        assert_eq_flt!(root_mean_square(&[7.0]), 7.0);
        assert_eq_flt!(root_mean_square(&[-7.0]), 7.0);
    }

    #[test]
    fn root_mean_square_of_equal_values_is_that_value() {
        assert_eq_flt!(root_mean_square(&[5.0, 5.0, 5.0]), 5.0);
    }

    #[test]
    fn root_mean_square_combines_squares() {
        // sqrt((3² + 4²) / 2) = sqrt(12.5)
        assert_eq_flt!(root_mean_square(&[3.0, 4.0]), 12.5_f64.sqrt());
    }

    #[test]
    fn root_mean_square_ignores_sign() {
        assert_eq_flt!(root_mean_square(&[-3.0, 4.0]), root_mean_square(&[3.0, 4.0]));
    }

    // --- solids_fraction_diff_pp ---

    #[test]
    fn solids_fraction_diff_pp_is_zero_for_equal_fractions() {
        // Same value at same TS → 0; same fraction at different absolute values also → 0.
        assert_eq_flt!(solids_fraction_diff_pp(5.0, 10.0, 5.0, 10.0), 0.0);
        assert_eq_flt!(solids_fraction_diff_pp(5.0, 10.0, 50.0, 100.0), 0.0);
    }

    #[test]
    fn solids_fraction_diff_pp_reports_fraction_gap_times_100() {
        // 0.5 / 10 - 0.4 / 10 = 0.01 fraction gap → 1.00 pp
        assert_eq_flt!(solids_fraction_diff_pp(0.5, 10.0, 0.4, 10.0), 1.0);
    }

    #[test]
    fn solids_fraction_diff_pp_is_independent_of_argument_order() {
        let forward = solids_fraction_diff_pp(0.5, 10.0, 0.4, 10.0);
        let reverse = solids_fraction_diff_pp(0.4, 10.0, 0.5, 10.0);
        assert_eq_flt!(forward, reverse);
    }

    #[test]
    fn solids_fraction_diff_pp_tames_near_zero_degeneracy() {
        // Old relative metric reports 100% for 0 vs 0.08; the solids-fraction view at TS=9
        // correctly says "0.89 pp of solids" — small, as it should be.
        assert_eq_flt!(solids_fraction_diff_pp(0.0, 9.0, 0.08, 9.0), 0.08 / 9.0 * 100.0);
    }

    #[test]
    fn solids_fraction_diff_pp_treats_zero_ts_as_zero_fraction() {
        // Guards against div-by-zero; a source with zero TotalSolids contributes 0 to the
        // solids fraction, so the diff is the other side's fraction.
        assert_eq_flt!(solids_fraction_diff_pp(0.0, 0.0, 5.0, 50.0), 10.0);
        assert_eq_flt!(solids_fraction_diff_pp(5.0, 50.0, 0.0, 0.0), 10.0);
        assert_eq_flt!(solids_fraction_diff_pp(0.0, 0.0, 0.0, 0.0), 0.0);
    }

    // --- solids_denominator_for ---

    #[test]
    fn solids_denominator_for_reads_energy_as_solids_moved_to_fat() {
        // 2.5 g of 20 g solids moving to fat → 12.5 pp, as the fat key reads the move
        let (lhs, rhs) = (comp_ts(20.0), comp_ts(20.0).energy(2.5 * FAT_SWAP_KCAL_PER_G));
        let diff = solids_fraction_diff_pp(
            lhs.energy,
            solids_denominator_for(CompKey::Energy, &lhs),
            rhs.energy,
            solids_denominator_for(CompKey::Energy, &rhs),
        );
        assert_eq_flt!(diff, 12.5);
    }

    // --- KeyCeiling ---

    #[test]
    fn key_ceiling_returns_default_for_unoverridden_key() {
        assert_eq_flt!(KeyCeiling::new(25.0).for_key(CompKey::Energy), 25.0);
    }

    #[test]
    fn key_ceiling_override_applies_only_to_its_key() {
        let ceiling = KeyCeiling::new(25.0).with(CompKey::MilkProteins, 60.0);
        assert_eq_flt!(ceiling.for_key(CompKey::MilkProteins), 60.0);
        assert_eq_flt!(ceiling.for_key(CompKey::Energy), 25.0);
    }

    #[test]
    fn key_ceiling_source_override_applies_only_to_pairs_with_its_source() {
        let ceiling = KeyCeiling::new(25.0).with_source("A", CompKey::Energy, 60.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "A", "B"), 60.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "B", "A"), 60.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "B", "C"), 25.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::MilkProteins, "A", "B"), 25.0);
    }

    #[test]
    fn key_ceiling_source_keys_override_each_key_only_for_its_source() {
        let ceiling =
            KeyCeiling::new(25.0).with_source_keys("A", &[(CompKey::Energy, 60.0), (CompKey::MilkProteins, 40.0)]);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "A", "B"), 60.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::MilkProteins, "B", "A"), 40.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "B", "C"), 25.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::MilkFat, "A", "B"), 25.0);
    }

    #[test]
    fn key_ceiling_source_override_replaces_the_key_override() {
        let ceiling = KeyCeiling::new(25.0)
            .with(CompKey::Energy, 40.0)
            .with_source("A", CompKey::Energy, 30.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "A", "B"), 30.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "B", "C"), 40.0);
    }

    #[test]
    fn key_ceiling_pair_takes_the_larger_of_its_source_overrides() {
        let ceiling = KeyCeiling::new(25.0)
            .with_source("A", CompKey::Energy, 60.0)
            .with_source("B", CompKey::Energy, 40.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "A", "B"), 60.0);
        assert_eq_flt!(ceiling.for_pair(CompKey::Energy, "B", "C"), 40.0);
    }

    // --- assert_comp_eq_percent ---

    #[test]
    fn assert_comp_eq_percent_passes_within_tolerance() {
        let lhs = Composition::new().energy(100.0);
        let rhs = Composition::new().energy(105.0);
        // A 5% difference, allowed up to 10%.
        assert_comp_eq_percent(&lhs, &rhs, CompKey::Energy, 10.0);
    }

    #[test]
    #[should_panic(expected = "differ by")]
    fn assert_comp_eq_percent_panics_outside_tolerance() {
        let lhs = Composition::new().energy(100.0);
        let rhs = Composition::new().energy(130.0);
        // A 30% difference, allowed only 10%.
        assert_comp_eq_percent(&lhs, &rhs, CompKey::Energy, 10.0);
    }

    // --- assert_f64_fields_eq_zero / assert_f64_fields_ne_zero ---

    #[test]
    fn assert_f64_fields_eq_zero_passes_when_all_fields_zero() {
        assert_f64_fields_eq_zero(&[0.0, 0.0]);
    }

    #[test]
    #[should_panic(expected = "assertion failed")]
    fn assert_f64_fields_eq_zero_panics_on_nonzero_field() {
        assert_f64_fields_eq_zero(&[0.0, 1.0]);
    }

    #[test]
    fn assert_f64_fields_ne_zero_passes_when_all_fields_nonzero() {
        assert_f64_fields_ne_zero(&[1.0, 2.0]);
    }

    #[test]
    #[should_panic(expected = "assertion failed")]
    fn assert_f64_fields_ne_zero_panics_on_zero_field() {
        assert_f64_fields_ne_zero(&[1.0, 0.0]);
    }

    // --- count_fields ---

    #[test]
    fn count_fields_counts_the_listed_fields() {
        const MICRO_FIELDS: usize = count_fields! { Micro { salt, stabilizers, emulsifiers } };

        assert_eq!(MICRO_FIELDS, 3);
        assert_eq!(count_fields! { MilkProteins { casein, whey } }, 2);
    }

    // --- field_modifiers ---

    #[test]
    fn field_modifiers_add_to_their_own_field_only() {
        let modified: Vec<MilkProteins> = field_modifiers(MilkProteins::to_array, MilkProteins::from_array)
            .map(|field_modifier| {
                let mut proteins = MilkProteins::new().casein(1.0).whey(2.0);
                field_modifier(&mut proteins, 0.5);
                proteins
            })
            .collect();

        assert_eq!(
            modified,
            vec![
                MilkProteins::new().casein(1.5).whey(2.0),
                MilkProteins::new().casein(1.0).whey(2.5)
            ]
        );
    }

    // --- AssertKeys ---

    #[test]
    fn literal_rounds_to_six_decimals() {
        assert_eq!(literal(352.0), "352.0");
        assert_eq!(literal(4.3), "4.3");
        assert_eq!(literal(2.61225), "2.61225");
        assert_eq!(literal(5.821_267_626_8), "5.821_268");
        assert_eq!(literal(1e-9), "1e-9");
        assert_eq!(literal(f64::NAN), "NaN");
    }

    #[test]
    fn assert_all_keys_passes_a_complete_table() {
        comp().assert_all_keys(&[(CompKey::Energy, 50.0), (CompKey::Water, 100.0)]);
    }

    #[test]
    fn assert_all_keys_tolerates_epsilon_6dp() {
        comp().assert_all_keys(&[(CompKey::Energy, 50.0 + 0.9 * EPSILON_6DP), (CompKey::Water, 100.0)]);
    }

    #[test]
    #[should_panic(expected = "(CompKey::Energy, 50.0), // expected 50.0000006")]
    fn assert_all_keys_rejects_a_value_past_epsilon_6dp() {
        comp().assert_all_keys(&[(CompKey::Energy, 50.000_000_6), (CompKey::Water, 100.0)]);
    }

    #[test]
    #[should_panic(expected = "(CompKey::Energy, 50.0), // unlisted")]
    fn assert_all_keys_rejects_an_unlisted_nonzero_key() {
        comp().assert_all_keys(&[(CompKey::Water, 100.0)]);
    }

    #[test]
    #[should_panic(expected = "Table mismatch in 2 of")]
    fn assert_all_keys_reports_every_mismatch() {
        comp().assert_all_keys(&[(CompKey::Energy, 60.0)]);
    }

    #[test]
    fn assert_keys_leaves_unlisted_keys_unchecked() {
        comp().assert_keys(&[(CompKey::Energy, 50.0)]);
    }

    #[test]
    #[should_panic(expected = "Table mismatch in 1 of 1 listed keys")]
    fn assert_keys_rejects_a_listed_mismatch() {
        comp().assert_keys(&[(CompKey::Water, 90.0)]);
    }

    #[test]
    #[should_panic(expected = "Energy must come before Water, in declaration order")]
    fn rows_follow_declaration_order() {
        comp().assert_keys(&[(CompKey::Water, 100.0), (CompKey::Energy, 50.0)]);
    }

    #[test]
    #[should_panic(expected = "Water is listed twice")]
    fn rows_do_not_repeat() {
        comp().assert_keys(&[(CompKey::Water, 100.0), (CompKey::Water, 100.0)]);
    }

    #[test]
    #[should_panic(expected = "(Energy.into(), 0.0), // expected 50.0")]
    fn mix_properties_rows_print_as_into() {
        MixProperties::empty().assert_keys(&[(CompKey::Energy.into(), 50.0)]);
    }

    #[test]
    #[should_panic(expected = "Comp(Water) must come before Ratio(AbsPAC), in declaration order")]
    fn mix_properties_rows_put_comp_keys_before_ratios() {
        MixProperties::empty().assert_keys(&[(RatioKey::AbsPAC.into(), 0.0), (CompKey::Water.into(), 0.0)]);
    }

    // --- assert_compositions_consistent ---

    #[test]
    fn assert_compositions_consistent_passes_within_ceiling() {
        // 10pp vs 12pp TotalSolids → 2 pp diff, well within the 25 pp ceiling.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(12.0))];
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &KeyCeiling::new(25.0));
    }

    #[test]
    fn assert_compositions_consistent_passes_for_three_sources() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(12.0)), ("C", comp_ts(8.0))];
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &KeyCeiling::new(25.0));
    }

    #[test]
    #[should_panic(expected = "differ by")]
    fn assert_compositions_consistent_panics_above_ceiling() {
        // 10 vs 40 → 30 pp diff, exceeds the 25 pp ceiling.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(40.0))];
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &KeyCeiling::new(25.0));
    }

    #[test]
    #[should_panic(expected = "differ by")]
    fn assert_compositions_consistent_checks_non_adjacent_pairs() {
        // A-B (12.5 pp) and B-C (20 pp) are within the 25 pp ceiling; only the non-adjacent A-C
        // pair (32.5 pp) exceeds it, so it must still be compared.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(22.5)), ("C", comp_ts(42.5))];
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &KeyCeiling::new(25.0));
    }

    #[test]
    fn assert_compositions_consistent_honors_per_key_override() {
        // 50 pp difference would fail the 25 pp default, but the per-key override permits it.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(60.0))];
        let ceiling = KeyCeiling::new(25.0).with(CompKey::TotalSolids, 60.0);
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &ceiling);
    }

    #[test]
    fn assert_compositions_consistent_honors_per_source_override() {
        // C misses A and B by 50 and 48 pp, which its override permits; A-B stay within 25 pp.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(12.0)), ("C", comp_ts(60.0))];
        let ceiling = KeyCeiling::new(25.0).with_source("C", CompKey::TotalSolids, 60.0);
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &ceiling);
    }

    #[test]
    #[should_panic(expected = "differ by")]
    fn assert_compositions_consistent_keeps_the_key_ceiling_for_other_pairs() {
        // A-B (30 pp) exceed the 25 pp ceiling, which C's override doesn't loosen.
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(40.0)), ("C", comp_ts(20.0))];
        let ceiling = KeyCeiling::new(25.0).with_source("C", CompKey::TotalSolids, 60.0);
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &ceiling);
    }

    #[test]
    #[should_panic(expected = "matches none of the sources")]
    fn assert_compositions_consistent_panics_on_override_for_unknown_source() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(12.0))];
        let ceiling = KeyCeiling::new(25.0).with_source("C", CompKey::TotalSolids, 60.0);
        assert_compositions_consistent(&sources, &[CompKey::TotalSolids], &ceiling);
    }

    // --- compare_compositions ---

    #[test]
    fn compare_compositions_lists_header_and_every_key() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(10.0))];
        let report = compare_compositions(&sources, &[CompKey::TotalSolids, CompKey::Water]);
        assert_true!(report.contains("sources: A, B"));
        assert_true!(report.contains("TotalSolids"));
        assert_true!(report.contains("Water"));
    }

    #[test]
    fn compare_compositions_lists_pair_even_when_values_match() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(10.0))];
        let report = compare_compositions(&sources, &[CompKey::TotalSolids]);
        // Identical values still produce a line, reported as a 0.00 pp difference.
        assert_true!(report.contains("(A vs B)"));
        assert_true!(report.contains("0.00 pp"));
    }

    #[test]
    fn compare_compositions_annotates_pair_when_values_differ() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(15.0))];
        let report = compare_compositions(&sources, &[CompKey::TotalSolids]);
        assert_true!(report.contains("(A vs B)"));
    }

    #[test]
    fn compare_compositions_lists_every_source_pair() {
        let sources = [("A", comp_ts(10.0)), ("B", comp_ts(12.0)), ("C", comp_ts(20.0))];
        let report = compare_compositions(&sources, &[CompKey::TotalSolids]);
        // All three combinations of the three sources are reported, not just the widest.
        assert_true!(report.contains("(A vs B)"));
        assert_true!(report.contains("(A vs C)"));
        assert_true!(report.contains("(B vs C)"));
    }
}
