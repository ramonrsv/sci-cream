import type { Metadata } from "next";

import { RecipesView } from "@/app/_components/recipes-view";
import { pageMetadata } from "@/lib/metadata";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

/** "A, B, and C", for the recipe authors. */
const LIST_FORMAT = new Intl.ListFormat("en", { type: "conjunction" });

const { recipeCount, recipeAuthors } = getEmbeddedDataSummary();

/** Route metadata, titled for search, counting the built-in recipes and naming their authors. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Recipes",
  description:
    `Start from ${recipeCount} built-in ice cream recipes by ${LIST_FORMAT.format(recipeAuthors)}, ` +
    "or save and share your own.",
  path: "/recipes",
});

/** Recipes route: the built-in and saved recipes, to load into the calculator. */
export default function RecipesPage() {
  return <RecipesView />;
}
