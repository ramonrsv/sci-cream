//! WASM/JS-facing view of an issue, shared by balancing's reports and profiles' composed ranges.

use serde::Serialize;

use crate::{balancing::BalancingIssue, profiles::ProfileIssue, properties::PropKey};

#[cfg(doc)]
use crate::balancing::Severity;

/// A [`BalancingIssue`] or [`ProfileIssue`], flattened for the WASM/JS boundary
///
/// Carries the issue's [`Severity`] as a string, the keys it concerns, and the human-readable text
/// from its [`Display`](std::fmt::Display) impl. Flattening here keeps the TS side from having to
/// mirror the Rust issue variants: it renders this view directly.
#[derive(Serialize, PartialEq, Eq, Debug)]
pub struct IssueView {
    /// The severity, as a string: "error", "warning", or, for balancing only, "information"
    pub severity: &'static str,
    /// The keys the issue concerns, `PropKey` strings on the JS side; a profile's issue has one
    pub keys: Vec<PropKey>,
    /// The human-readable message describing the issue
    pub message: String,
}

impl From<&BalancingIssue> for IssueView {
    fn from(issue: &BalancingIssue) -> Self {
        Self {
            severity: issue.severity().label(),
            keys: issue.affected_keys().into_iter().map(Into::into).collect(),
            message: issue.to_string(),
        }
    }
}

impl From<&ProfileIssue> for IssueView {
    fn from(issue: &ProfileIssue) -> Self {
        let key = match issue {
            ProfileIssue::EmptyRange { key, .. } | ProfileIssue::EmptyIdeal { key, .. } => *key,
        };
        Self {
            severity: issue.severity().label(),
            keys: vec![key],
            message: issue.to_string(),
        }
    }
}
