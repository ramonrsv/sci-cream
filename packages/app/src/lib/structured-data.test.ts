import { describe, it, expect } from "vitest";

import type { DocsNavNode } from "@/lib/docs";
import {
  articleJsonLd,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  docsBreadcrumbJsonLd,
  webApplicationJsonLd,
  websiteJsonLd,
} from "@/lib/structured-data";

const SITE = "https://www.sci-cream.ca";

/** A nav node with no headings. */
function node(slug: string, title: string, children: DocsNavNode[] = []): DocsNavNode {
  return { slug, title, headings: [], children };
}

const NAV = [
  node("overview", "Overview"),
  node("reference", "Science Reference", [
    node("reference/sweeteners", "Sweeteners", [node("reference/sweeteners/sugars", "Sugars")]),
  ]),
];

describe("websiteJsonLd", () => {
  it("names the site at its home page", () => {
    expect(websiteJsonLd()).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Sci-Cream",
      url: `${SITE}/`,
    });
  });
});

describe("webApplicationJsonLd", () => {
  it("describes the app at its route, free to use in any browser", () => {
    expect(webApplicationJsonLd("Builds recipes.", "/calculator")).toEqual({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Sci-Cream",
      description: "Builds recipes.",
      url: `${SITE}/calculator`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
    });
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers the crumbs from 1, each at its absolute URL", () => {
    expect(
      breadcrumbJsonLd([
        { name: "Documentation", path: "/docs" },
        { name: "Overview", path: "/docs/overview" },
      ]),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Documentation", item: `${SITE}/docs` },
        { "@type": "ListItem", position: 2, name: "Overview", item: `${SITE}/docs/overview` },
      ],
    });
  });
});

describe("docsBreadcrumbJsonLd", () => {
  it("leads from the docs, through the contents, to the page", () => {
    expect(docsBreadcrumbJsonLd(NAV, "reference/sweeteners/sugars")).toEqual(
      breadcrumbJsonLd([
        { name: "Documentation", path: "/docs" },
        { name: "Science Reference", path: "/docs/reference" },
        { name: "Sweeteners", path: "/docs/reference/sweeteners" },
        { name: "Sugars", path: "/docs/reference/sweeteners/sugars" },
      ]),
    );
  });

  it("throws for a page the contents don't list", () => {
    expect(() => docsBreadcrumbJsonLd(NAV, "unlisted")).toThrow(
      'content/docs/_nav.json does not list "unlisted"',
    );
  });
});

describe("articleJsonLd", () => {
  it("credits an article to its author, published by the site, with only the dates it has", () => {
    expect(
      articleJsonLd({
        title: "Sugars",
        description: "Sweet.",
        updated: "2026-06-15",
        author: { name: "Jane Doe", url: "https://example.com/jane" },
        path: "/docs/reference/sweeteners/sugars",
      }),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "Sugars",
      description: "Sweet.",
      dateModified: "2026-06-15",
      url: `${SITE}/docs/reference/sweeteners/sugars`,
      mainEntityOfPage: `${SITE}/docs/reference/sweeteners/sugars`,
      image: `${SITE}/opengraph-image?v=1`,
      author: { "@type": "Person", name: "Jane Doe", url: "https://example.com/jane" },
      publisher: { "@type": "Organization", name: "Sci-Cream", url: `${SITE}/` },
    });
  });
});

describe("blogPostingJsonLd", () => {
  const jane = { name: "Jane Doe", url: "https://example.com/jane" };
  const post = { title: "Hello", description: "Hi.", author: jane, path: "/blog/hello" };

  it("credits the post to its author, published by the site, at its URL, with its image", () => {
    expect(blogPostingJsonLd({ ...post, date: "2026-05-01", updated: "2026-06-15" })).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Hello",
      description: "Hi.",
      datePublished: "2026-05-01",
      dateModified: "2026-06-15",
      url: `${SITE}/blog/hello`,
      mainEntityOfPage: `${SITE}/blog/hello`,
      image: `${SITE}/opengraph-image?v=1`,
      author: { "@type": "Person", name: "Jane Doe", url: "https://example.com/jane" },
      publisher: { "@type": "Organization", name: "Sci-Cream", url: `${SITE}/` },
    });
  });

  it("dates a post never revised as last modified when published", () => {
    expect(blogPostingJsonLd({ ...post, date: "2026-05-01" })).toMatchObject({
      datePublished: "2026-05-01",
      dateModified: "2026-05-01",
    });
  });

  it("gives an author without a page no URL", () => {
    const { author } = blogPostingJsonLd({ ...post, author: { name: "Anonymous" } });
    expect(author).toEqual({ "@type": "Person", name: "Anonymous" });
  });
});
