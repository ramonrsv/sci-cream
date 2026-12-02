import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";

import { getMarkdownSlugs } from "@/lib/markdown";
import { getReferenceDocsSlugs } from "@/lib/docs-reference";
import { REPO_URL } from "@/lib/home";
import { pageMetadata } from "@/lib/metadata";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { websiteJsonLd } from "@/lib/structured-data";
import { readJsonLd } from "@/__tests__/unit/json-ld";

// The real content, docs nav, and embedded data, but for the blog, whose only post is a draft
vi.mock("@/lib/markdown", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/markdown")>()),
  getMarkdownSummaries: vi.fn().mockReturnValue([]),
}));

// A client component on the session's WASM bridge, covered by its own test
vi.mock("@/app/_components/home-figure", () => ({
  HomeFigure: () => <figure data-testid="home-figure" />,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { default: HomePage, metadata } = await import("./page");
const { getMarkdownSummaries } = await import("@/lib/markdown");

afterEach(() => cleanup());

/** The `href` of the one link named `name`. */
function linkHref(name: string | RegExp): string | null {
  return screen.getByRole("link", { name }).getAttribute("href");
}

describe("metadata", () => {
  it("describes the site as a whole, as its canonical home", () => {
    expect(metadata).toEqual(
      pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
    );
  });
});

describe("HomePage", () => {
  it("names the site to search engines", async () => {
    const { container } = render(await HomePage());
    expect(readJsonLd(container)).toEqual([websiteJsonLd()]);
  });

  it("opens with what Sci-Cream does, and the way into the calculator", async () => {
    render(await HomePage());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/shows you the science/);
    expect(linkHref("Open the calculator")).toBe("/calculator");
    expect(linkHref("Get started")).toBe("/docs/getting-started");
  });

  it("names each tool as the sidebar does", async () => {
    render(await HomePage());
    const tools = within(screen.getByRole("region", { name: "Make ice cream" }));
    expect(tools.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/calculator",
      "/recipes",
      "/make-recipe",
      "/ingredients",
    ]);
  });

  // Docs links are written as slugs, so each must name a page the app serves
  it("links only to docs pages and Reference chapters that exist", async () => {
    render(await HomePage());
    const served = new Set([...getMarkdownSlugs("docs"), "reference", ...getReferenceDocsSlugs()]);
    const docs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "")
      .filter((href) => href.startsWith("/docs/"));

    expect(docs).toContain("/docs/getting-started");
    expect(docs).toContain("/docs/reference/freezing-point-depression");
    for (const href of docs) expect(served).toContain(href.replace(/^\/docs\//, ""));
  });

  it("shows the figure beside the opening", async () => {
    render(await HomePage());
    expect(screen.getByTestId("home-figure")).toBeInTheDocument();
  });

  it("leaves the blog out while there are no posts", async () => {
    render(await HomePage());
    expect(screen.queryByRole("region", { name: "From the blog" })).toBeNull();
    expect(screen.getByRole("region", { name: "Open source" })).toBeInTheDocument();
  });

  it("lists the newest posts, at most three", async () => {
    vi.mocked(getMarkdownSummaries).mockReturnValueOnce(
      ["d", "c", "b", "a"].map((slug) => ({ slug, frontmatter: { title: `Post ${slug}` } })),
    );
    render(await HomePage());
    const blog = within(screen.getByRole("region", { name: "From the blog" }));
    expect(blog.getAllByRole("link", { name: /^Post / }).map((link) => link.textContent)).toEqual([
      "Post d",
      "Post c",
      "Post b",
    ]);
    expect(blog.getByRole("link", { name: "All posts" })).toHaveAttribute("href", "/blog");
  });

  it("ends with a footer on the project: its code and releases, support, and contact", async () => {
    render(await HomePage());
    const footer = within(screen.getByRole("contentinfo"));
    const href = (name: string | RegExp) => footer.getByRole("link", { name }).getAttribute("href");

    expect(href("Source code on GitHub")).toBe(REPO_URL);
    expect(href("API documentation")).toBe("/rustdoc/sci_cream/index.html");
    // The app frames the API docs, so they open in place
    expect(footer.getByRole("link", { name: "API documentation" })).not.toHaveAttribute("target");
    // The crate's release alone, as a crates.io badge
    const releases = within(footer.getByRole("list", { name: "Latest releases" }));
    expect(releases.getAllByRole("listitem")).toHaveLength(1);
    expect(releases.getByRole("link", { name: /^crates\.io v\d+\.\d+\.\d+$/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/crates\.io\/crates\/sci-cream\/\d+\.\d+\.\d+$/),
    );
    expect(href("Patreon")).toBe("https://patreon.com/sci_cream");
    expect(href("Buy Me a Coffee")).toBe("https://buymeacoffee.com/sci.cream");
    expect(href("info@sci-cream.ca")).toBe("mailto:info@sci-cream.ca");
    expect(href(/^Report a bug/)).toBe(`${REPO_URL}/issues/new`);
    expect(href("MIT License")).toBe(`${REPO_URL}/blob/main/LICENSE`);
  });
});
