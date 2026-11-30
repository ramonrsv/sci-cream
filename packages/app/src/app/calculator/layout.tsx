import type { Metadata } from "next";

import { pageMetadata } from "@/lib/metadata";

/** The calculator's metadata, which its client-only page can't export. */
export const metadata: Metadata = pageMetadata({
  title: "Ice Cream Calculator",
  description:
    "Build an ice cream recipe and auto-balance it, watching its composition, sweetness, and " +
    "freezing curves beside up to two references.",
  path: "/calculator",
});

/** Renders the page as is; the layout exists for its metadata. */
export default function CalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
