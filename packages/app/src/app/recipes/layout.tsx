import type { Metadata } from "next";

import { pageMetadata } from "@/lib/metadata";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

/** "A, B, and C", for the recipe authors. */
const LIST_FORMAT = new Intl.ListFormat("en", { type: "conjunction" });

const { recipeCount, recipeAuthors } = getEmbeddedDataSummary();

/** The recipes page's metadata, which its client-only page can't export. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Recipes",
  description:
    `Start from ${recipeCount} built-in ice cream recipes by ${LIST_FORMAT.format(recipeAuthors)}, ` +
    "or save and share your own.",
  path: "/recipes",
});

/** Renders the page as is; the layout exists for its metadata. */
export default function RecipesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
