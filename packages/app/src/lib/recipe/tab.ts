/**
 * The parts of an open recipe that take turns on a phone, one tab each, in order. Each value is
 * its tab's label. Apart from the recipe's component so that the browser tests can import it.
 */
export enum RecipeTab {
  Ingredients = "Ingredients",
  Properties = "Properties",
  Comments = "Comments",
}
