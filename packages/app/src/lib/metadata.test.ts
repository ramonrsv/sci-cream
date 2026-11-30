import { describe, it, expect } from "vitest";

import { markdownPageMetadata, pageMetadata } from "@/lib/metadata";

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
          { url: "/opengraph-image?v=1", width: 1200, height: 630, alt: expect.any(String) },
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
