import { PropKey } from "./prop-key";

/**
 * Severity of an issue: `error` makes the result unsound, `warning` makes it suspect, and
 * `information` is an advisory note, such as balancing's over-determination, that blocks nothing.
 */
export type IssueSeverity = "error" | "warning" | "information";

/**
 * A single issue, flattened for rendering, mirroring the Rust `IssueView`
 *
 * The JS-facing view of the Rust `BalancingIssue` and `ProfileIssue` enums: rather than mirroring
 * every variant in TypeScript, the WASM boundary returns each issue's `severity`, the `PropKey`s
 * it concerns, and a human-readable `message` (from the Rust `Display` impl). New issue kinds
 * therefore need no TypeScript changes — they surface here automatically.
 */
export interface IssueView {
  /** Only balancing's issues are ever `information` */
  severity: IssueSeverity;
  /** The keys the issue concerns; a profile's issue has one */
  keys: PropKey[];
  message: string;
}
