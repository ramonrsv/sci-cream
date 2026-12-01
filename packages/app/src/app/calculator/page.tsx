import type { Metadata } from "next";

import { CalculatorView } from "@/app/_components/calculator-view";
import { JsonLd } from "@/app/_elements/json-ld";
import { pageMetadata } from "@/lib/metadata";
import { webApplicationJsonLd } from "@/lib/structured-data";

/** What the calculator does, for search results and its structured data alike. */
const DESCRIPTION =
  "Build an ice cream recipe and auto-balance it, watching its composition, sweetness, and " +
  "freezing curves beside up to two references.";

/** Route metadata, titled for search. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Calculator",
  description: DESCRIPTION,
  path: "/calculator",
});

/** Calculator route: the drag-and-drop grid of the recipe and its display panels. */
export default function CalculatorPage() {
  return (
    <>
      <JsonLd data={webApplicationJsonLd(DESCRIPTION, "/calculator")} />
      <CalculatorView />
    </>
  );
}
