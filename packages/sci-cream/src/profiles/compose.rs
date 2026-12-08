//! [`compose_ranges`]: a [`Profile`]'s ranges, folded from its entries' rules.

use std::ops::RangeInclusive;

use serde::Serialize;

use crate::{
    balancing::Severity,
    error::{Error, Result},
    profiles::{Facet, Profile, PropRange, RangeOp, RangeRule},
    properties::PropKey,
};

#[cfg(doc)]
use crate::validate::Validate;

/// A key's composed range
#[derive(PartialEq, Serialize, Clone, Debug)]
pub struct ComposedRange {
    /// The key graded by the range
    pub key: PropKey,
    /// The range, sound by [`Validate::validate`]
    pub range: PropRange,
}

/// What doesn't reconcile among a profile's entries, reported with the facets behind it
#[derive(PartialEq, Serialize, Clone, Debug)]
pub enum ProfileIssue {
    /// The rules on `key` leave its acceptable range empty, its start above its end, so it has none
    ///
    /// Severity: [`Severity::Error`].
    EmptyRange {
        /// The key whose range is empty
        key: PropKey,
        /// The acceptable range the rules leave
        range: RangeInclusive<f64>,
        /// The facets of every rule on the key
        facets: Vec<Facet>,
    },
    /// The operations on `key` leave its ideal band outside its range, so it has none
    ///
    /// Severity: [`Severity::Warning`].
    EmptyIdeal {
        /// The key whose ideal band is gone
        key: PropKey,
        /// The facets of every rule on the key
        facets: Vec<Facet>,
    },
}

impl ProfileIssue {
    /// The [`Severity`] of this issue: [`Severity::Error`] where a range is empty, and
    /// [`Severity::Warning`] where only its ideal band is
    #[must_use]
    pub const fn severity(&self) -> Severity {
        match self {
            Self::EmptyRange { .. } => Severity::Error,
            Self::EmptyIdeal { .. } => Severity::Warning,
        }
    }
}

/// A profile's composed ranges, and the issues found composing them
#[derive(PartialEq, Serialize, Clone, Debug, Default)]
pub struct ComposedRanges {
    /// The ranges, in the order their keys first appear in the entries
    ///
    /// A key whose rules leave its range empty has an [`ProfileIssue::EmptyRange`] instead.
    pub ranges: Vec<ComposedRange>,
    /// The issues, in the order of the ranges they concern
    pub issues: Vec<ProfileIssue>,
}

impl ComposedRanges {
    /// The composed range of `key`, or `None` if the profile leaves it ungraded or its range empty
    #[must_use]
    pub fn get(&self, key: PropKey) -> Option<&ComposedRange> {
        self.ranges.iter().find(|range| range.key == key)
    }
}

/// Composes the acceptable ranges of `profile` from its facets' entries
///
/// The entries apply in layers: the style, its tier, its base, then its flavors, aggregated. Within
/// a layer, a key's operations apply as `Set`, `Scale`, `Shift`, then `Clamp`, so among flavors the
/// factors multiply, the offsets add, and the clamps intersect, and their order doesn't matter. The
/// ideal band takes the same operations, then every range is
/// clipped to its key's [domain](PropKey::target_domain).
///
/// What doesn't reconcile is reported in [`ComposedRanges::issues`], not settled silently.
///
/// # Errors
///
/// Returns [`Error::InvalidProfile`] for a profile that fails [validation](Profile::validate), or
/// whose entries adjust a key no earlier entry sets, or set a key twice in one layer.
///
/// # Example
///
/// ```
/// # fn main() -> Result<(), Box<dyn std::error::Error>> {
/// use sci_cream::{
///     CompKey,
///     profiles::{Flavor, IceCreamBase, IceCreamTier, Profile, StyleProfile, compose_ranges},
/// };
///
/// let style = StyleProfile::IceCream {
///     tier: Some(IceCreamTier::Premium),
///     base: IceCreamBase::Normal,
/// };
/// let profile = Profile::new(style).with_flavors(&[Flavor::Chocolate]);
/// let ranges = compose_ranges(&profile)?;
/// let acceptable = |key: CompKey| ranges.get(key.into()).map(|got| &got.range.acceptable);
///
/// // The tier sets total fat
/// assert_eq!(acceptable(CompKey::TotalFats), Some(&(12.0..=14.0)));
///
/// // Chocolate raises ice cream's POD, 12-22%, by 1-7 points
/// assert_eq!(acceptable(CompKey::POD), Some(&(13.0..=29.0)));
/// # Ok(()) }
/// ```
pub fn compose_ranges(profile: &Profile) -> Result<ComposedRanges> {
    let facets = profile.facets()?;

    let entries: Vec<(Facet, &[RangeRule])> = facets.iter().map(|&facet| (facet, facet.rules())).collect();
    let layers: Vec<&[(Facet, &[RangeRule])]> = entries.chunk_by(|a, b| layer(a.0) == layer(b.0)).collect();

    compose_layers(&layers)
}

/// The layer a facet's entry applies in: the style's, the tier's, the base's, or the flavors'
const fn layer(facet: Facet) -> u8 {
    match facet {
        Facet::Style(_) => 0,
        Facet::Tier(..) => 1,
        Facet::Base(_) => 2,
        Facet::Flavor(_) => 3,
    }
}

/// A key's range as the fold builds it, with the facets of the rules on it
struct KeyFold {
    key: PropKey,
    range: PropRange,
    facets: Vec<Facet>,
}

/// Composes ranges from layers of entries, as [`compose_ranges`] describes
fn compose_layers(layers: &[&[(Facet, &[RangeRule])]]) -> Result<ComposedRanges> {
    let mut composed = ComposedRanges::default();

    for KeyFold {
        key,
        mut range,
        mut facets,
    } in fold(layers)?
    {
        let dropped_ideal = range.clip(&key.target_domain());
        facets.sort_unstable();

        if range.acceptable.is_empty() {
            let range = range.acceptable;
            composed.issues.push(ProfileIssue::EmptyRange { key, range, facets });
            continue;
        }
        if dropped_ideal {
            composed.issues.push(ProfileIssue::EmptyIdeal { key, facets });
        }
        composed.ranges.push(ComposedRange { key, range });
    }

    Ok(composed)
}

/// Folds each layer's rules into the keys' ranges, in order
fn fold(layers: &[&[(Facet, &[RangeRule])]]) -> Result<Vec<KeyFold>> {
    let mut folds: Vec<KeyFold> = Vec::new();

    for layer in layers {
        let mut rules: Vec<(Facet, &RangeRule)> = layer
            .iter()
            .flat_map(|&(facet, rules)| rules.iter().map(move |rule| (facet, rule)))
            .collect();
        rules.sort_by_key(|(_, rule)| rule.op.rank());

        let mut set_in_layer = Vec::new();
        for (facet, rule) in rules {
            if let RangeOp::Set(_) = rule.op {
                if set_in_layer.contains(&rule.key) {
                    return Err(Error::InvalidProfile(format!("{facet:?} sets {:?} twice in a layer", rule.key)));
                }
                set_in_layer.push(rule.key);
            }

            match (folds.iter_mut().find(|fold| fold.key == rule.key), &rule.op) {
                (Some(fold), op) => {
                    fold.range = op.apply(&fold.range);
                    if !fold.facets.contains(&facet) {
                        fold.facets.push(facet);
                    }
                }
                (None, RangeOp::Set(range)) => folds.push(KeyFold {
                    key: rule.key,
                    range: range.clone(),
                    facets: vec![facet],
                }),
                (None, _) => {
                    return Err(Error::InvalidProfile(format!(
                        "{facet:?} adjusts {:?}, which no earlier entry sets",
                        rule.key
                    )));
                }
            }
        }
    }

    Ok(folds)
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
        composition::CompKey::{self, CocoaButter, MSNF, POD},
        profiles::{Flavor, IceCreamTier, Style, StyleProfile, Tier},
    };

    const STYLE: Facet = Facet::Style(Style::IceCream);
    const TIER: Facet = Facet::Tier(Tier::IceCream(IceCreamTier::Premium));
    const CHOCOLATE: Facet = Facet::Flavor(Flavor::Chocolate);
    const NUT: Facet = Facet::Flavor(Flavor::Nut);

    const fn rule(key: CompKey, op: RangeOp) -> RangeRule {
        RangeRule {
            key: PropKey::Comp(key),
            op,
        }
    }

    const fn set(key: CompKey, acceptable: RangeInclusive<f64>) -> RangeRule {
        rule(key, RangeOp::Set(PropRange::new(acceptable)))
    }

    fn compose(layers: &[&[(Facet, &[RangeRule])]]) -> ComposedRanges {
        compose_layers(layers).unwrap()
    }

    fn range(ranges: &ComposedRanges, key: CompKey) -> PropRange {
        ranges.get(key.into()).unwrap().range.clone()
    }

    #[test]
    fn later_layers_set_over_earlier_ones() {
        let ranges = compose(&[
            &[(STYLE, &[set(POD, 10.0..=20.0)])],
            &[(TIER, &[set(POD, 14.0..=16.0)])],
        ]);
        assert_eq!(range(&ranges, POD), PropRange::new(14.0..=16.0));
    }

    #[test]
    fn within_a_layer_set_applies_first_then_scale_shift_and_clamp() {
        let rules = [
            rule(POD, RangeOp::Clamp(None, Some(23.0))),
            rule(POD, RangeOp::Shift(1.0, 4.0)),
            rule(POD, RangeOp::Scale(0.5, 1.0)),
            set(POD, 10.0..=20.0),
        ];
        let ranges = compose(&[&[(STYLE, &rules)]]);
        assert_eq!(range(&ranges, POD), PropRange::new(6.0..=23.0));
    }

    #[test]
    fn flavors_aggregate_in_any_order() {
        let chocolate = [set(CocoaButter, 0.0..=5.0), rule(POD, RangeOp::Shift(1.0, 3.0))];
        let nut = [
            rule(POD, RangeOp::Clamp(Some(13.0), Some(18.0))),
            rule(POD, RangeOp::Scale(0.8, 1.0)),
            rule(POD, RangeOp::Shift(0.5, 0.0)),
            rule(POD, RangeOp::Clamp(None, Some(17.0))),
        ];
        let style = [set(POD, 10.0..=20.0)];

        let ranges = |flavors: &[(Facet, &[RangeRule])]| compose(&[&[(STYLE, &style)], flavors]).ranges;

        let forward = ranges(&[(CHOCOLATE, &chocolate), (NUT, &nut)]);
        assert_eq!(forward, ranges(&[(NUT, &nut), (CHOCOLATE, &chocolate)]));

        // Factors multiply, offsets add, and clamps intersect: 10 * 0.8 + 1.5, and 20 + 3 then 17
        assert_eq!(
            forward[0],
            ComposedRange {
                key: POD.into(),
                range: PropRange::new(13.0..=17.0),
            }
        );
    }

    #[test]
    fn ideal_band_takes_the_operations_and_is_clipped_to_the_range() {
        let rules = [
            rule(POD, RangeOp::Set(PropRange::new(10.0..=20.0).with_ideal(12.0..=18.0))),
            rule(POD, RangeOp::Shift(0.0, -4.0)),
        ];
        let ranges = compose(&[
            &[(STYLE, &rules)],
            &[(TIER, &[rule(POD, RangeOp::Clamp(Some(13.0), None))])],
        ]);
        assert_eq!(range(&ranges, POD), PropRange::new(13.0..=16.0).with_ideal(13.0..=14.0));
        assert_eq!(ranges.issues, []);
    }

    #[test]
    fn an_ideal_band_outside_its_range_is_dropped_and_reported() {
        let rules = [
            rule(POD, RangeOp::Set(PropRange::new(10.0..=20.0).with_ideal(17.0..=19.0))),
            rule(POD, RangeOp::Clamp(None, Some(16.0))),
        ];
        let ranges = compose(&[&[(STYLE, &rules[..1])], &[(CHOCOLATE, &rules[1..])]]);
        assert_eq!(range(&ranges, POD), PropRange::new(10.0..=16.0));
        assert_eq!(
            ranges.issues,
            [ProfileIssue::EmptyIdeal {
                key: POD.into(),
                facets: vec![STYLE, CHOCOLATE],
            }]
        );
        assert_eq!(ranges.issues[0].severity(), Severity::Warning);
    }

    #[test]
    fn an_empty_range_is_left_out_as_an_error_naming_its_bounds_and_facets() {
        let ranges = compose(&[
            &[(STYLE, &[set(POD, 10.0..=20.0)])],
            &[
                (CHOCOLATE, &[rule(POD, RangeOp::Shift(6.0, 6.0))]),
                (NUT, &[rule(POD, RangeOp::Clamp(None, Some(15.0)))]),
            ],
        ]);
        assert_eq!(ranges.get(POD.into()), None);
        assert_eq!(
            ranges.issues,
            [ProfileIssue::EmptyRange {
                key: POD.into(),
                range: 16.0..=15.0,
                facets: vec![STYLE, CHOCOLATE, NUT],
            }]
        );
        assert_eq!(ranges.issues[0].severity(), Severity::Error);
    }

    #[test]
    fn ranges_clip_to_their_domain() {
        let ranges = compose(&[
            &[(STYLE, &[set(MSNF, 0.0..=0.5)])],
            &[(CHOCOLATE, &[rule(MSNF, RangeOp::Shift(-2.0, 0.0))])],
        ]);
        assert_eq!(range(&ranges, MSNF), PropRange::new(0.0..=0.5));
        assert_eq!(ranges.issues, []);
    }

    #[test]
    fn adjusting_a_key_no_entry_sets_is_an_error() {
        let result = compose_layers(&[&[(CHOCOLATE, &[rule(POD, RangeOp::Shift(1.0, 1.0))])]]);
        assert!(matches!(result, Err(Error::InvalidProfile(_))));
    }

    #[test]
    fn setting_a_key_twice_in_a_layer_is_an_error() {
        let result = compose_layers(&[&[(CHOCOLATE, &[set(POD, 1.0..=2.0)]), (NUT, &[set(POD, 1.0..=2.0)])]]);
        assert!(matches!(result, Err(Error::InvalidProfile(_))));
    }

    #[test]
    fn compose_ranges_rejects_an_invalid_profile() {
        let profile = Profile::new(StyleProfile::Sorbet).with_flavors(&[Flavor::Nut, Flavor::Nut]);
        assert!(matches!(compose_ranges(&profile), Err(Error::InvalidProfile(_))));
    }

    #[test]
    fn composed_ranges_get_a_key_or_none() {
        let ranges = compose(&[&[(STYLE, &[set(POD, 10.0..=20.0)])]]);
        assert_eq!(ranges.get(POD.into()).unwrap().key, POD.into());
        assert_eq!(ranges.get(MSNF.into()), None);
    }
}
