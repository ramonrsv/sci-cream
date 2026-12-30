import type { MetadataRoute } from "next";

import { allRecipeEntries, allSpecEntries, specEntryName } from "@workspace/sci-cream";

import { docsHref } from "@/lib/docs";
import { getReferenceSummaries } from "@/lib/docs-reference";
import { builtInAuthors } from "@/lib/entry-pages";
import { builtInIngredientPath, builtInRecipePath } from "@/lib/entry-paths";
import { getMarkdownSummaries } from "@/lib/markdown";
import { absoluteUrl } from "@/lib/site";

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

/**
 * Every page meant for search. The `noindex` ones are left out, as are draft posts.
 *
 * Only the Reference's chapters and blog posts carry a `lastModified`, their last revision, or for
 * a post never revised its publication: a build time on every page would tell crawlers nothing.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...STATIC_PATHS.map((path) => ({ url: absoluteUrl(path) })),
    ...getMarkdownSummaries("docs").map(({ slug }) => ({ url: absoluteUrl(docsHref(slug)) })),
    ...getReferenceSummaries().map(({ slug, frontmatter }) => ({
      url: absoluteUrl(docsHref(slug)),
      lastModified: frontmatter.updated,
    })),
    ...builtInAuthors().map(({ path }) => ({ url: absoluteUrl(path) })),
    ...allRecipeEntries.map((recipe) => ({ url: absoluteUrl(builtInRecipePath(recipe)) })),
    ...allSpecEntries.map((entry) => ({
      url: absoluteUrl(builtInIngredientPath(specEntryName(entry))),
    })),
    ...getMarkdownSummaries("blog").map(({ slug, frontmatter }) => ({
      url: absoluteUrl(`/blog/${slug}`),
      lastModified: frontmatter.updated ?? frontmatter.date,
    })),
  ];
}
