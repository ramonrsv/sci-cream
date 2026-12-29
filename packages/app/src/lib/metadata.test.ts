import { describe, it, expect } from "vitest";

import {
  articleMetadata,
  blogPostMetadata,
  markdownPageMetadata,
  pageMetadata,
} from "@/lib/metadata";

describe("pageMetadata", () => {
  it("credits the page to its path, for search engines and link previews alike", () => {
    const metadata = pageMetadata({ title: "Sugars", description: "Sweet.", path: "/a/b" });
    expect(metadata).toEqual({
      title: "Sugars",
      description: "Sweet.",
      alternates: { canonical: "/a/b" },
      openGraph: {
        siteName: "Sci-Cream",
        type: "website",
        title: "Sugars",
        description: "Sweet.",
        url: "/a/b",
        images: [
          {
            url: "/opengraph-image?v=1",
            width: 1200,
            height: 630,
            alt: expect.any(String) as string,
          },
        ],
      },
    });
  });
});

describe("markdownPageMetadata", () => {
  it("takes the title and description from the frontmatter", () => {
    const page = { slug: "intro", frontmatter: { title: "Intro", description: "Start." } };
    expect(markdownPageMetadata("docs", page, "/docs/intro")).toEqual(
      pageMetadata({ title: "Intro", description: "Start.", path: "/docs/intro" }),
    );
  });

  it("throws, naming the file, when the frontmatter has no description", () => {
    const page = { slug: "other-resources/science", frontmatter: { title: "Science" } };
    expect(() => markdownPageMetadata("docs", page, "/docs/other-resources/science")).toThrow(
      "content/docs/other-resources/science.md has no description",
    );
  });

  it("keeps a draft out of search", () => {
    const frontmatter = { title: "Post", description: "Soon.", draft: true };
    const metadata = markdownPageMetadata("blog", { slug: "post", frontmatter }, "/blog/post");
    expect(metadata).toEqual({
      ...pageMetadata({ title: "Post", description: "Soon.", path: "/blog/post" }),
      robots: { index: false },
    });
  });
});

describe("articleMetadata", () => {
  it("credits a page to its author, with only the dates it has", () => {
    const page = pageMetadata({ title: "Sugars", description: "Sweet.", path: "/a/b" });
    const jane = { name: "Jane Doe", url: "https://example.com/jane" };
    expect(articleMetadata(page, { author: jane, updated: "2026-06-15" })).toEqual({
      ...page,
      authors: { name: "Jane Doe", url: "https://example.com/jane" },
      openGraph: {
        ...page.openGraph,
        type: "article",
        modifiedTime: "2026-06-15",
        authors: "https://example.com/jane",
      },
    });
  });
});

describe("blogPostMetadata", () => {
  const jane = { name: "Jane Doe", url: "https://example.com/jane" };
  const frontmatter = { title: "Post", description: "Hi.", date: "2026-05-01" };

  it("describes the post as an article by its author, with its dates", () => {
    const post = { slug: "post", frontmatter: { ...frontmatter, updated: "2026-06-15" } };
    const page = markdownPageMetadata("blog", post, "/blog/post");
    expect(blogPostMetadata(post, jane, "/blog/post")).toEqual({
      ...page,
      authors: { name: "Jane Doe", url: "https://example.com/jane" },
      openGraph: {
        ...page.openGraph,
        type: "article",
        publishedTime: "2026-05-01",
        modifiedTime: "2026-06-15",
        authors: "https://example.com/jane",
      },
    });
  });

  it("gives a post never revised no modified time", () => {
    const metadata = blogPostMetadata({ slug: "post", frontmatter }, jane, "/blog/post");
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime", expect.anything());
  });

  it("names an author without a page by name", () => {
    const anonymous = { name: "Anonymous" };
    const metadata = blogPostMetadata({ slug: "post", frontmatter }, anonymous, "/blog/post");
    expect(metadata.authors).toEqual({ name: "Anonymous" });
    expect(metadata.openGraph).toHaveProperty("authors", "Anonymous");
  });

  it("keeps a draft out of search", () => {
    const post = { slug: "post", frontmatter: { ...frontmatter, draft: true } };
    expect(blogPostMetadata(post, jane, "/blog/post").robots).toEqual({ index: false });
  });
});
