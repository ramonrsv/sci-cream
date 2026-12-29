import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { readJsonLd } from "@/__tests__/unit/json-ld";
import type { DocsNavNode } from "@/lib/docs";
import { articleMetadata, pageMetadata } from "@/lib/metadata";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/structured-data";

const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("next/navigation", () => ({ notFound: () => mockNotFound() }));

/** A nav node with no headings. */
function node(slug: string, title: string, children: DocsNavNode[] = []): DocsNavNode {
  return { slug, title, headings: [], children };
}

// The contents the breadcrumbs follow, holding the chapter these tests render
vi.mock("@/lib/docs-nav", () => ({
  getDocsNav: vi.fn(() =>
    Promise.resolve([
      node("reference", "Science Reference", [
        node("reference/sweeteners", "Sweeteners", [node("reference/sweeteners/sugars", "Sugars")]),
      ]),
    ]),
  ),
}));

const AUTHOR = vi.hoisted(() => ({ name: "Jane Doe", url: "https://example.com/jane" }));

// Each chapter is credited to the one author; `lib/docs-reference.test.ts` covers the lookup
vi.mock("@/lib/docs-reference", () => ({
  getChapterAuthor: vi.fn(() => AUTHOR),
  getReferencePage: vi.fn(),
  getReferenceChapterSlugs: vi.fn(),
}));

// The thread is a client island that reaches for the session and the database; these tests cover
// the chapter's rendering, so it is stubbed down to the subject it was handed.
vi.mock("@/app/_components/comment-thread", () => ({
  CommentThread: ({ subject }: { subject: { type: string; key: string } }) => (
    <div data-testid="comment-thread" data-subject={`${subject.type}/${subject.key}`} />
  ),
}));

const {
  default: ReferenceChapterPage,
  generateStaticParams,
  generateMetadata,
} = await import("./page");
const { getChapterAuthor, getReferencePage, getReferenceChapterSlugs } =
  await import("@/lib/docs-reference");

afterEach(() => cleanup());

/** The Sugars chapter, as `getReferencePage` renders it: under its docs slug. */
const SUGARS = {
  slug: "reference/sweeteners/sugars",
  frontmatter: {
    title: "Sugars",
    description: "Mono- and disaccharides.",
    author: "jane-doe",
    updated: "2026-06-15",
  },
  contentHtml: '<h1 id="sugars">Sugars</h1><p>Sweet.</p>',
  headings: [{ id: "sugars", text: "Sugars", level: 1 }],
};

/** The route's params for the Sugars chapter. */
const sugarsParams = () => ({ params: Promise.resolve({ slug: ["sweeteners", "sugars"] }) });

// ---------------------------------------------------------------------------
// generateStaticParams
// ---------------------------------------------------------------------------

describe("generateStaticParams", () => {
  it("returns a param object for each chapter, split into path segments", () => {
    vi.mocked(getReferenceChapterSlugs).mockReturnValue(["sweeteners", "sweeteners/sugars"]);
    expect(generateStaticParams()).toEqual([
      { slug: ["sweeteners"] },
      { slug: ["sweeteners", "sugars"] },
    ]);
  });
});

// ---------------------------------------------------------------------------
// generateMetadata
// ---------------------------------------------------------------------------

describe("generateMetadata", () => {
  it("describes the chapter as its author's article, joining nested segments back", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(SUGARS);
    const metadata = await generateMetadata(sugarsParams());
    const page = pageMetadata({
      title: "Sugars",
      description: "Mono- and disaccharides.",
      path: "/docs/reference/sweeteners/sugars",
    });
    expect(metadata).toEqual(articleMetadata(page, { author: AUTHOR, updated: "2026-06-15" }));
    expect(getReferencePage).toHaveBeenCalledWith("sweeteners/sugars");
  });

  it("returns an empty object for a slug no chapter has", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(undefined);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: ["missing"] }) });
    expect(metadata).toEqual({});
  });
});

// ---------------------------------------------------------------------------
// ReferenceChapterPage
// ---------------------------------------------------------------------------

describe("ReferenceChapterPage", () => {
  it("renders the chapter's HTML, and only that chapter", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(SUGARS);

    const { container } = render(await ReferenceChapterPage(sugarsParams()));
    expect(container.querySelectorAll("article")).toHaveLength(1);
    expect(screen.getByText("Sweet.")).toBeInTheDocument();
    expect(getReferencePage).toHaveBeenCalledWith("sweeteners/sugars");
  });

  it("credits the chapter's author, and dates its last revision, above it", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(SUGARS);

    render(await ReferenceChapterPage(sugarsParams()));
    const author = screen.getByRole("link", { name: "Jane Doe" });
    expect(author).toHaveAttribute("href", AUTHOR.url);
    expect(author.closest("p")).toHaveTextContent(/^By Jane Doe · Updated 2026-06-15$/);
    const position = author.compareDocumentPosition(screen.getByRole("article"));
    expect(position).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(getChapterAuthor).toHaveBeenCalledWith(SUGARS);
  });

  // Keyed on the docs slug, so the thread's sign-in link returns to the chapter's own route
  it("mounts the comment thread keyed on the chapter's docs slug", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(SUGARS);

    render(await ReferenceChapterPage(sugarsParams()));
    expect(screen.getByTestId("comment-thread")).toHaveAttribute(
      "data-subject",
      "docs/reference/sweeteners/sugars",
    );
  });

  it("gives search engines its breadcrumbs, through the contents, and its credit", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(SUGARS);

    const { container } = render(await ReferenceChapterPage(sugarsParams()));
    expect(readJsonLd(container)).toEqual([
      breadcrumbJsonLd([
        { name: "Documentation", path: "/docs" },
        { name: "Science Reference", path: "/docs/reference" },
        { name: "Sweeteners", path: "/docs/reference/sweeteners" },
        { name: "Sugars", path: "/docs/reference/sweeteners/sugars" },
      ]),
      articleJsonLd({
        title: "Sugars",
        description: "Mono- and disaccharides.",
        updated: "2026-06-15",
        author: AUTHOR,
        path: "/docs/reference/sweeteners/sugars",
      }),
    ]);
  });

  it("calls notFound for a slug no chapter has", async () => {
    vi.mocked(getReferencePage).mockResolvedValue(undefined);
    await expect(
      ReferenceChapterPage({ params: Promise.resolve({ slug: ["missing"] }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
  });
});
