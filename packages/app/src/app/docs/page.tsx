import type { Metadata } from "next";

import { DOCS_TITLE } from "@/lib/docs";
import { getDocsNav } from "@/lib/docs-nav";
import { pageMetadata } from "@/lib/metadata";
import { DocsIndex } from "@/app/_components/docs-index";

/** Static, the landing page having no markdown file of its own to take frontmatter from. */
export const metadata: Metadata = pageMetadata({
  title: DOCS_TITLE,
  description:
    "Sci-Cream's documentation: getting started with the calculator, a gentle introduction to ice " +
    "cream science, an in-depth Science Reference, and more.",
  path: "/docs",
});

/**
 * Docs landing page, generated from the nav manifest: the top-level pages only, as the sidebar
 * lists them outside any branch. A branch's pages are found from its own page.
 */
export default async function DocsPage() {
  // New nodes, as the layout's sidebar shares the cached tree
  const topLevel = (await getDocsNav()).map((node) => ({ ...node, children: [] }));
  return <DocsIndex title={DOCS_TITLE} nav={topLevel} />;
}
