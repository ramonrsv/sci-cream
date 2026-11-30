import type { Metadata } from "next";

import { IngredientsView } from "@/app/_components/ingredients-view";
import { pageMetadata } from "@/lib/metadata";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

const { nonAliasIngredientCount } = getEmbeddedDataSummary();

/** Route metadata, titled for search, counting the built-in ingredients. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Ingredients",
  description:
    `Look up the composition of ${nonAliasIngredientCount} ice cream ingredients, from dairy to ` +
    "stabilizers, each defined by hand from labels, data sheets, and the literature.",
  path: "/ingredients",
});

/** Ingredients route: the built-in and saved ingredient specs. */
export default function IngredientsPage() {
  return <IngredientsView />;
}
