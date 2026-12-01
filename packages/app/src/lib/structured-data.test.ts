import { describe, it, expect } from "vitest";

import type { DocsNavNode } from "@/lib/docs";
import {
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

describe("blogPostingJsonLd", () => {
  it("credits the post to the site, dated, at its URL, with its preview image", () => {
    const post = { title: "Hello", description: "Hi.", date: "2026-05-01", path: "/blog/hello" };
    const publisher = { "@type": "Organization", name: "Sci-Cream", url: `${SITE}/` };
    expect(blogPostingJsonLd(post)).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Hello",
      description: "Hi.",
      datePublished: "2026-05-01",
      url: `${SITE}/blog/hello`,
      mainEntityOfPage: `${SITE}/blog/hello`,
      image: `${SITE}/opengraph-image?v=1`,
      author: publisher,
      publisher,
    });
  });
});
