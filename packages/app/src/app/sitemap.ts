import type { MetadataRoute } from "next";

import { docsHref } from "@/lib/docs";
import { getReferenceDocsSlugs } from "@/lib/docs-reference";
import { getMarkdownSummaries } from "@/lib/markdown";
import { SITE_URL } from "@/lib/site";

/** The pages with no content file behind them: the home page, the tools, and the indexes. */
const STATIC_PATHS = [
  "/",
  "/calculator",
  "/recipes",
  "/make-recipe",
  "/ingredients",
  "/docs",
  "/docs/reference",
  "/blog",
];

/** An absolute URL on the site, as a sitemap requires. */
function siteUrl(path: string): string {
  return `${SITE_URL}${path}`;
}

/**
 * Every page meant for search. The `noindex` ones are left out, as are draft posts.
 *
 * Only blog posts carry a `lastModified`, their date: a build time on every page would tell
 * crawlers nothing.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...STATIC_PATHS.map((path) => ({ url: siteUrl(path) })),
    ...getMarkdownSummaries("docs").map(({ slug }) => ({ url: siteUrl(docsHref(slug)) })),
    ...getReferenceDocsSlugs().map((slug) => ({ url: siteUrl(docsHref(slug)) })),
    ...getMarkdownSummaries("blog").map(({ slug, frontmatter }) => ({
      url: siteUrl(`/blog/${slug}`),
      lastModified: frontmatter.date,
    })),
  ];
}
