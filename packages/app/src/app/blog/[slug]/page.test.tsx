import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { readJsonLd } from "@/__tests__/unit/json-ld";
import { blogPostMetadata } from "@/lib/metadata";
import { blogPostingJsonLd } from "@/lib/structured-data";

const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("next/navigation", () => ({ notFound: () => mockNotFound() }));

vi.mock("@/lib/markdown", () => ({ getMarkdownPage: vi.fn(), getMarkdownSlugs: vi.fn() }));

const AUTHOR = vi.hoisted(() => ({ name: "Jane Doe", url: "https://example.com/jane" }));

// Each post is credited to the one author; the lookup itself is covered by `lib/blog.test.ts`
vi.mock("@/lib/blog", () => ({ getPostAuthor: vi.fn(() => AUTHOR) }));

// The thread is a client island that reaches for the session and the database; these tests cover
// the page's markdown rendering, so it is stubbed down to the subject it was handed.
vi.mock("@/app/_components/comment-thread", () => ({
  CommentThread: ({ subject }: { subject: { type: string; key: string } }) => (
    <div data-testid="comment-thread" data-subject={`${subject.type}/${subject.key}`} />
  ),
}));

const { default: BlogSlugPage, generateStaticParams, generateMetadata } = await import("./page");
const { getMarkdownPage, getMarkdownSlugs } = await import("@/lib/markdown");
const { getPostAuthor } = await import("@/lib/blog");

// ---------------------------------------------------------------------------
// generateStaticParams
// ---------------------------------------------------------------------------

describe("generateStaticParams", () => {
  it("returns a param object for each slug", async () => {
    vi.mocked(getMarkdownSlugs).mockReturnValue(["post-a", "post-b"]);
    expect(await generateStaticParams()).toEqual([{ slug: "post-a" }, { slug: "post-b" }]);
    expect(getMarkdownSlugs).toHaveBeenCalledWith("blog");
  });
});

// ---------------------------------------------------------------------------
// generateMetadata
// ---------------------------------------------------------------------------

describe("generateMetadata", () => {
  it("describes the post, by its author, from frontmatter, credited to its route", async () => {
    const page = {
      slug: "my-post",
      frontmatter: { title: "My Post", description: "A great post", date: "2026-05-01" },
    };
    vi.mocked(getMarkdownPage).mockResolvedValue(page);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "my-post" }) });
    expect(metadata).toEqual(blogPostMetadata(page, AUTHOR, "/blog/my-post"));
  });

  it("keeps a draft post out of search", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "my-post",
      frontmatter: { title: "My Post", description: "A great post", draft: true },
    });
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "my-post" }) });
    expect(metadata.robots).toEqual({ index: false });
  });

  it("throws, naming the file, when the frontmatter has no description", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "my-post",
      frontmatter: { title: "My Post" },
    });
    await expect(
      generateMetadata({ params: Promise.resolve({ slug: "my-post" }) }),
    ).rejects.toThrow("content/blog/my-post.md has no description");
  });

  it("returns an empty object when getMarkdownPage throws", async () => {
    vi.mocked(getMarkdownPage).mockRejectedValue(new Error("not found"));
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "missing" }) });
    expect(metadata).toEqual({});
  });
});

// ---------------------------------------------------------------------------
// BlogSlugPage
// ---------------------------------------------------------------------------

describe("BlogSlugPage", () => {
  afterEach(() => cleanup());

  it("renders the post's HTML content", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "hello",
      frontmatter: { title: "Hello" },
      contentHtml: "<p>Hello world</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "hello" }) }));
    expect(screen.getByText("Hello world")).toBeInTheDocument();
  });

  it("describes the post to search engines, from its frontmatter", async () => {
    const frontmatter = { title: "Hello", description: "Hi.", date: "2026-05-01" };
    const page = { slug: "hello", frontmatter: { ...frontmatter, updated: "2026-06-15" } };
    vi.mocked(getMarkdownPage).mockResolvedValue({ ...page, contentHtml: "<p>Hello world</p>" });
    const { container } = render(
      await BlogSlugPage({ params: Promise.resolve({ slug: "hello" }) }),
    );
    expect(getPostAuthor).toHaveBeenCalledWith(expect.objectContaining(page));
    expect(readJsonLd(container)).toEqual([
      blogPostingJsonLd({ ...page.frontmatter, author: AUTHOR, path: "/blog/hello" }),
    ]);
  });

  it("credits the post's author in its byline", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "hello",
      frontmatter: { title: "Hello" },
      contentHtml: "<p>Hello world</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "hello" }) }));
    expect(screen.getByRole("link", { name: "Jane Doe" })).toHaveAttribute("href", AUTHOR.url);
  });

  it("renders the date when present in frontmatter", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "dated",
      frontmatter: { title: "Dated", date: "2026-03-10" },
      contentHtml: "<p>Content</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "dated" }) }));
    expect(screen.getByText("2026-03-10")).toBeInTheDocument();
  });

  it("renders the revision date when present in frontmatter", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "revised",
      frontmatter: { title: "Revised", date: "2026-03-10", updated: "2026-04-02" },
      contentHtml: "<p>Content</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "revised" }) }));
    expect(screen.getByText("2026-04-02")).toBeInTheDocument();
  });

  it("omits the date element when date is absent from frontmatter", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "no-date",
      frontmatter: { title: "No Date" },
      contentHtml: "<p>Content</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "no-date" }) }));
    expect(screen.queryByRole("time")).not.toBeInTheDocument();
  });

  it("mounts the comment thread keyed on the post's slug", async () => {
    vi.mocked(getMarkdownPage).mockResolvedValue({
      slug: "hello",
      frontmatter: { title: "Hello" },
      contentHtml: "<p>Hello world</p>",
    });
    render(await BlogSlugPage({ params: Promise.resolve({ slug: "hello" }) }));
    expect(screen.getByTestId("comment-thread")).toHaveAttribute("data-subject", "blog/hello");
  });

  it("calls notFound when getMarkdownPage throws", async () => {
    vi.mocked(getMarkdownPage).mockRejectedValue(new Error("not found"));
    await expect(BlogSlugPage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(mockNotFound).toHaveBeenCalled();
  });
});
