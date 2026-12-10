import { PropKey } from "./prop-key";

/**
 * An issue's severity, mirroring the Rust `Severity` with its labels as values: `Error` makes the
 * result unsound, `Warning` makes it suspect, and `Info` is an advisory note, such as balancing's
 * over-determination, that blocks nothing.
 */
export enum Severity {
  Error = "error",
  Warning = "warning",
  Info = "information",
}

/**
 * A single issue, flattened for rendering, mirroring the Rust `IssueView`
 *
 * The JS-facing view of the Rust `BalancingIssue` and `ProfileIssue` enums: rather than mirroring
 * every variant in TypeScript, the WASM boundary returns each issue's `severity`, the `PropKey`s
 * it concerns, and a human-readable `message` (from the Rust `Display` impl). New issue kinds
 * therefore need no TypeScript changes — they surface here automatically.
 */
export interface IssueView {
  /** Only balancing's issues are ever `Info` */
  severity: Severity;
  /** The keys the issue concerns; a profile's issue has one */
  keys: PropKey[];
  message: string;
}
