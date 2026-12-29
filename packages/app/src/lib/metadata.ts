import type { Metadata } from "next";

import type { ArticleCredit, Author } from "@/lib/authors";
import type { MarkdownPage } from "@/lib/markdown";
import { OG_IMAGE, SITE_NAME } from "@/lib/site";
import { verifyDefined } from "@/lib/util";

/** What a page says about itself, and the path it is served at. */
export interface PageMetadataProps {
  title: string;
  /** Required: an indexed page needs its own, as an inherited one duplicates the site's. */
  description: string;
  /** The page's route, relative to the site's origin, e.g. `/docs/science`. */
  path: string;
}

/**
 * A page's metadata, with the canonical URL search engines credit it to. A page's `openGraph`
 * replaces its parent's rather than merging with it, image file included, so it states all of it.
 *
 * Never for the root layout: every page would inherit its canonical URL.
 */
export function pageMetadata({ title, description, path }: PageMetadataProps): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      siteName: SITE_NAME,
      type: "website",
      title,
      description,
      url: path,
      images: [OG_IMAGE],
    },
  };
}

/**
 * A markdown page's metadata, from frontmatter that must give a description.
 * A draft is served but listed nowhere, so it is kept out of search too.
 */
export function markdownPageMetadata(section: string, page: MarkdownPage, path: string): Metadata {
  const { title, description, draft } = page.frontmatter;
  verifyDefined(description, `content/${section}/${page.slug}.md has no description`);
  const metadata = pageMetadata({ title, description, path });
  return draft ? { ...metadata, robots: { index: false } } : metadata;
}

/** A page's `metadata` as an article's: by its author, with the dates it has. */
export function articleMetadata(
  metadata: Metadata,
  { author, date, updated }: ArticleCredit,
): Metadata {
  return {
    ...metadata,
    authors: { name: author.name, url: author.url },
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: date,
      modifiedTime: updated,
      // A profile's URL, as Facebook takes it; the name, for an author without one
      authors: author.url ?? author.name,
    },
  };
}

/** A blog post's metadata: a markdown page's, as an article by `author`, with its dates. */
export function blogPostMetadata(post: MarkdownPage, author: Author, path: string): Metadata {
  const { date, updated } = post.frontmatter;
  return articleMetadata(markdownPageMetadata("blog", post, path), { author, date, updated });
}
