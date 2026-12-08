import "@testing-library/jest-dom/vitest";

import type { ComponentProps } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { MarkdownArticle } from "@/app/_elements/markdown-article";

// Marks what it renders, so a test can tell a `Link` from a plain anchor
vi.mock("next/link", () => ({
  default: (props: ComponentProps<"a">) => <a {...props} data-next-link="" />,
}));

/** Render `html` as a page's article. */
function renderArticle(html: string) {
  return render(
    <MarkdownArticle page={{ slug: "page", frontmatter: { title: "Page" }, contentHtml: html }} />,
  );
}

afterEach(() => cleanup());

describe("MarkdownArticle links", () => {
  it("opens a link to a page of the app in place, as a Next Link", () => {
    renderArticle('<p>See <a href="/ingredients/whole-milk" title="An entry">Whole Milk</a>.</p>');

    const link = screen.getByRole("link", { name: "Whole Milk" });
    expect(link).toHaveAttribute("data-next-link");
    expect(link).toHaveAttribute("href", "/ingredients/whole-milk");
    expect(link).toHaveAttribute("title", "An entry");
  });

  it("opens a link to another chapter's section in place, anchor and all", () => {
    renderArticle('<p>See <a href="/docs/reference/sweeteners#pod">POD</a>.</p>');

    const link = screen.getByRole("link", { name: "POD" });
    expect(link).toHaveAttribute("data-next-link");
    expect(link).toHaveAttribute("href", "/docs/reference/sweeteners#pod");
  });

  it("leaves a link to a section of the page, as a footnote's, to the browser", () => {
    renderArticle('<p>Sweet<sup id="fnref1"><a href="#fn1">1</a></sup>.</p>');

    const link = screen.getByRole("link", { name: "1" });
    expect(link).not.toHaveAttribute("data-next-link");
    expect(link).toHaveAttribute("href", "#fn1");
  });

  it("leaves a link to another site to the browser, in the new tab it asks for", () => {
    renderArticle(
      '<p><a href="https://example.com/" target="_blank" rel="noopener noreferrer">out</a></p>',
    );

    const link = screen.getByRole("link", { name: "out" });
    expect(link).not.toHaveAttribute("data-next-link");
    expect(link).toHaveAttribute("href", "https://example.com/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("MarkdownArticle markup", () => {
  it("keeps the HTML's ids and classes", () => {
    renderArticle(
      '<h2 id="my-section">My Section<a class="heading-permalink" ' +
        'aria-label="Permalink to this section" href="#my-section">#</a></h2>',
    );

    expect(screen.getByRole("heading", { level: 2 })).toHaveAttribute("id", "my-section");
    const permalink = screen.getByRole("link", { name: "Permalink to this section" });
    expect(permalink).toHaveClass("heading-permalink");
    expect(permalink).toHaveAttribute("href", "#my-section");
  });

  it("keeps an inline SVG's attributes, in the case SVG gives them", () => {
    const { container } = renderArticle(
      '<svg viewBox="0 0 256 256" width="90" height="90">' +
        '<path d="M 0 0 L 1 1 Z" stroke-linejoin="round"></path></svg>',
    );

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 256 256");
    expect(svg).toHaveAttribute("width", "90");
    expect(svg).toHaveAttribute("height", "90");
    expect(container.querySelector("path")).toHaveAttribute("stroke-linejoin", "round");
  });
});
