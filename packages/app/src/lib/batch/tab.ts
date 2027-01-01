/**
 * The parts of a batch that take turns in the editor's tabs, in order; only a phone has Setup, as a
 * wider screen always shows it. Each value is its tab's label. Apart from the component so that the
 * browser tests can import it.
 */
export enum BatchTab {
  Setup = "Setup",
  Checklist = "Checklist",
  Notes = "Notes",
}
