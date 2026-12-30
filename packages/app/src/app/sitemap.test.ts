import { describe, it, expect, vi, afterEach } from "vitest";

import { allRecipeEntries, allSpecEntries, specEntryName } from "@workspace/sci-cream";

import { getReferenceDocsSlugs, getReferenceSummaries } from "@/lib/docs-reference";
import { builtInAuthors } from "@/lib/entry-pages";
import { builtInIngredientPath, builtInRecipePath } from "@/lib/entry-paths";
import type { MarkdownPage } from "@/lib/markdown";

// The real docs and Reference, and the blog's posts where a test supplies them
vi.mock("@/lib/markdown", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/markdown")>();
  return { ...actual, getMarkdownSummaries: vi.fn(actual.getMarkdownSummaries) };
});

const { default: sitemap } = await import("./sitemap");
const { getMarkdownSlugs, getMarkdownSummaries } = await import("@/lib/markdown");
const actual = await vi.importActual<typeof import("@/lib/markdown")>("@/lib/markdown");

const SITE = "https://www.sci-cream.ca";

afterEach(() => vi.mocked(getMarkdownSummaries).mockImplementation(actual.getMarkdownSummaries));

/** Every URL the sitemap lists, in order. */
function urls(): string[] {
  return sitemap().map(({ url }) => url);
}

/** Serve `posts` as the blog's published posts, and the real content for any other section. */
function withBlogPosts(posts: MarkdownPage[]) {
  vi.mocked(getMarkdownSummaries).mockImplementation((section) =>
    section === "blog" ? posts : actual.getMarkdownSummaries(section),
  );
}

describe("sitemap", () => {
  it("lists the home page, the tools, and the indexes, as absolute URLs", () => {
    const paths = [
      "/",
      "/calculator",
      "/recipes",
      "/make-recipe",
      "/ingredients",
      "/docs",
      "/docs/reference",
      "/blog",
    ];
    expect(urls()).toEqual(expect.arrayContaining(paths.map((path) => `${SITE}${path}`)));
  });

  it("lists every docs page and every Reference chapter", () => {
    const listed = urls();
    for (const slug of getMarkdownSlugs("docs")) expect(listed).toContain(`${SITE}/docs/${slug}`);
    for (const slug of getReferenceDocsSlugs()) expect(listed).toContain(`${SITE}/docs/${slug}`);
  });

  it("dates every Reference chapter by its last revision", () => {
    const pages = sitemap();
    for (const { slug, frontmatter } of getReferenceSummaries()) {
      expect(pages).toContainEqual({
        url: `${SITE}/docs/${slug}`,
        lastModified: frontmatter.updated,
      });
    }
  });

  it("lists every built-in recipe author's page", () => {
    const listed = urls();
    expect(listed).toContain(`${SITE}/recipes/underbelly`);
    for (const { path } of builtInAuthors()) expect(listed).toContain(`${SITE}${path}`);
  });

  it("lists every built-in recipe's page", () => {
    const listed = urls();
    expect(listed).toContain(`${SITE}/recipes/underbelly/standard-base`);
    for (const recipe of allRecipeEntries) {
      expect(listed).toContain(`${SITE}${builtInRecipePath(recipe)}`);
    }
  });

  it("lists every built-in ingredient's page, aliases included", () => {
    const listed = urls();
    expect(listed).toContain(`${SITE}/ingredients/cocoa-powder-10-12-fat`);
    expect(listed).toContain(`${SITE}/ingredients/whole-milk`);
    for (const entry of allSpecEntries) {
      expect(listed).toContain(`${SITE}${builtInIngredientPath(specEntryName(entry))}`);
    }
  });

  it("lists the published blog posts, dated by their frontmatter", () => {
    withBlogPosts([{ slug: "first-post", frontmatter: { title: "First", date: "2026-05-01" } }]);
    expect(sitemap()).toContainEqual({
      url: `${SITE}/blog/first-post`,
      lastModified: "2026-05-01",
    });
  });

  it("dates a revised post by its revision", () => {
    const frontmatter = { title: "First", date: "2026-05-01", updated: "2026-06-15" };
    withBlogPosts([{ slug: "first-post", frontmatter }]);
    expect(sitemap()).toContainEqual({
      url: `${SITE}/blog/first-post`,
      lastModified: "2026-06-15",
    });
  });

  it("leaves out the pages kept from search indexes", () => {
    const listed = urls();
    for (const path of [
      "/share",
      "/share/embed",
      "/signin",
      "/signup",
      "/admin",
      "/admin/reports",
    ]) {
      expect(listed).not.toContain(`${SITE}${path}`);
    }
    expect(listed.filter((url) => url.startsWith(`${SITE}/share/`))).toEqual([]);
    expect(listed.filter((url) => url.startsWith(`${SITE}/rustdoc/`))).toEqual([]);
  });

  it("lists each page once", () => {
    const listed = urls();
    expect(new Set(listed).size).toBe(listed.length);
  });
});
