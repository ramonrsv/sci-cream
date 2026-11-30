import type { Metadata } from "next";

import { CalculatorView } from "@/app/_components/calculator-view";
import { pageMetadata } from "@/lib/metadata";

/** Route metadata, titled for search. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Calculator",
  description:
    "Build an ice cream recipe and auto-balance it, watching its composition, sweetness, and " +
    "freezing curves beside up to two references.",
  path: "/calculator",
});

/** Calculator route: the drag-and-drop grid of the recipe and its display panels. */
export default function CalculatorPage() {
  return <CalculatorView />;
}
