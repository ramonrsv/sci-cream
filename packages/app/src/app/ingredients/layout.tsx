import type { Metadata } from "next";

import { pageMetadata } from "@/lib/metadata";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

const { nonAliasIngredientCount } = getEmbeddedDataSummary();

/** The ingredients page's metadata, which its client-only page can't export. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Ingredients",
  description:
    `Look up the composition of ${nonAliasIngredientCount} ice cream ingredients, from dairy to ` +
    "stabilizers, each defined by hand from labels, data sheets, and the literature.",
  path: "/ingredients",
});

/** Renders the page as is; the layout exists for its metadata. */
export default function IngredientsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
