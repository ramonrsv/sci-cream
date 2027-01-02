/**
 * The parts of an open ingredient that take turns on a phone, one tab each, in order. Each value is
 * its tab's label. Apart from the component so that the browser tests can import it.
 */
export enum IngredientTab {
  Spec = "Spec",
  Composition = "Composition",
  Comments = "Comments",
}
