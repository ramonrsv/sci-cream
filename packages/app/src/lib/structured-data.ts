/**
 * Structured data for search engines: schema.org objects, rendered as JSON-LD by `JsonLd`.
 * Their URLs are absolute, as JSON-LD has no base to resolve a relative one against.
 */

import type { BlogAuthor } from "@/lib/blog";
import { DOCS_TITLE, docsHref, findDocsTrail, type DocsNavNode } from "@/lib/docs";
import { absoluteUrl, OG_IMAGE, SITE_NAME } from "@/lib/site";
import { verifyDefined } from "@/lib/util";

/** A schema.org object, as JSON-LD carries it. */
export type JsonLdObject = Record<string, unknown>;

/** The vocabulary every object here is drawn from. */
const CONTEXT = "https://schema.org";

/** The site, as the publisher of its posts. */
const PUBLISHER = { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") };

/** The site itself, for its home page: search results take the site name from this. */
export function websiteJsonLd(): JsonLdObject {
  return { "@context": CONTEXT, "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") };
}

/** The app at `path`, free to use in any browser. */
export function webApplicationJsonLd(description: string, path: string): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "WebApplication",
    name: SITE_NAME,
    description,
    url: absoluteUrl(path),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  };
}

/** One step of a breadcrumb trail: a page's name and route. */
export interface Crumb {
  name: string;
  path: string;
}

/** A trail of pages, from the top of a section down to the current one. */
export function breadcrumbJsonLd(crumbs: Crumb[]): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}

/** The trail to the docs page at `slug`, through the contents, which must list it. */
export function docsBreadcrumbJsonLd(nav: DocsNavNode[], slug: string): JsonLdObject {
  const trail = findDocsTrail(nav, slug);
  verifyDefined(trail, `content/docs/_nav.json does not list "${slug}"`);
  return breadcrumbJsonLd([
    { name: DOCS_TITLE, path: "/docs" },
    ...trail.map((node) => ({ name: node.title, path: docsHref(node.slug) })),
  ]);
}

/** What a post says about itself, from its frontmatter, and its route. */
export interface PostProps {
  title: string;
  description?: string;
  /** Publication date, `YYYY-MM-DD`. */
  date?: string;
  /** Last substantive revision, `YYYY-MM-DD`, if any. */
  updated?: string;
  author: BlogAuthor;
  path: string;
}

/** A blog post by its author, published by the site, with the image its link preview shows. */
export function blogPostingJsonLd(post: PostProps): JsonLdObject {
  const { title, description, date, updated, author, path } = post;
  return {
    "@context": CONTEXT,
    "@type": "BlogPosting",
    headline: title,
    description,
    datePublished: date,
    // A post never revised was last modified when it was published
    dateModified: updated ?? date,
    url: absoluteUrl(path),
    mainEntityOfPage: absoluteUrl(path),
    image: absoluteUrl(OG_IMAGE.url),
    author: { "@type": "Person", name: author.name, url: author.url },
    publisher: PUBLISHER,
  };
}
