import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";
import fs from "fs";
import path from "path";

import { bibliography } from "@workspace/sci-cream/bibliography";

import { jpegHead, pngHead, webpLossy } from "@/__tests__/image-heads";
import { GUIDE_SCREENSHOT_SCALE } from "@/lib/guide-screenshots";

import {
  getMarkdownSlugs,
  sortMarkdownPages,
  filterOutDrafts,
  getMarkdownSummaries,
  getMarkdownPage,
  renderHtml,
  ALLOW_UNCAPTURED_SHOTS_ENV,
  UNCAPTURED_SHOT_SIZE,
  type MarkdownPage,
} from "./markdown";
import { getEmbeddedDataSummary } from "./sci-cream/embedded-data";
import { verifyDefined } from "./util";

const existsSyncSpy = vi.spyOn(fs, "existsSync");
const readdirSyncSpy = vi.spyOn(fs, "readdirSync") as unknown as MockInstance<() => string[]>;
const readFileSyncSpy = vi.spyOn(fs, "readFileSync");

beforeEach(() => {
  vi.resetAllMocks();
});

// ---------------------------------------------------------------------------
// getMarkdownSlugs
// ---------------------------------------------------------------------------

describe("getMarkdownSlugs", () => {
  it("throws when the directory does not exist", () => {
    existsSyncSpy.mockReturnValue(false);
    expect(() => getMarkdownSlugs("blog")).toThrow('Content section not found: "blog"');
  });

  it("returns slugs for all .md files in the directory", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["foo.md", "bar.md"]);
    expect(getMarkdownSlugs("blog")).toEqual(["foo", "bar"]);
  });

  it("ignores non-.md files", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["post.md", "image.png", "draft.txt"]);
    expect(getMarkdownSlugs("blog")).toEqual(["post"]);
  });

  it("returns an empty array when directory exists but has no .md files", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["README.txt"]);
    expect(getMarkdownSlugs("blog")).toEqual([]);
  });

  it("returns nested files as slash-separated slugs, skipping the directories", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue([
      "other-resources.md",
      "other-resources",
      "other-resources/science.md",
    ]);
    expect(getMarkdownSlugs("docs")).toEqual(["other-resources", "other-resources/science"]);
  });
});

// ---------------------------------------------------------------------------
// sortMarkdownPages
// ---------------------------------------------------------------------------

describe("sortMarkdownPages", () => {
  it("sorts pages by date descending", () => {
    const pages: MarkdownPage[] = [
      { slug: "older", frontmatter: { title: "A", date: "2025-06-01" } },
      { slug: "newest", frontmatter: { title: "B", date: "2026-01-10" } },
      { slug: "middle", frontmatter: { title: "C", date: "2025-12-01" } },
    ];
    const sorted = sortMarkdownPages([...pages]);
    expect(sorted.map((p) => p.slug)).toEqual(["newest", "middle", "older"]);
  });

  it("pages without a date are sorted last and stably among themselves", () => {
    const pages: MarkdownPage[] = [
      { slug: "no-meta-1", frontmatter: { title: "Z" } },
      { slug: "dated", frontmatter: { title: "A", date: "2025-01-01" } },
      { slug: "no-meta-2", frontmatter: { title: "Y" } },
    ];
    const sorted = sortMarkdownPages([...pages]);
    expect(sorted.map((p) => p.slug)).toEqual(["dated", "no-meta-1", "no-meta-2"]);
  });

  it("returns an empty array when given an empty array", () => {
    expect(sortMarkdownPages([])).toEqual([]);
  });

  it("returns a single item unchanged", () => {
    const page: MarkdownPage = { slug: "only", frontmatter: { title: "Only" } };
    expect(sortMarkdownPages([page])).toEqual([page]);
  });
});

// ---------------------------------------------------------------------------
// filterOutDrafts
// ---------------------------------------------------------------------------

describe("filterOutDrafts", () => {
  it("removes pages with draft: true", () => {
    const pages: MarkdownPage[] = [
      { slug: "published", frontmatter: { title: "Published" } },
      { slug: "draft", frontmatter: { title: "Draft", draft: true } },
    ];
    expect(filterOutDrafts(pages).map((p) => p.slug)).toEqual(["published"]);
  });

  it("keeps pages with draft: false", () => {
    const pages: MarkdownPage[] = [{ slug: "a", frontmatter: { title: "A", draft: false } }];
    expect(filterOutDrafts(pages)).toHaveLength(1);
  });

  it("keeps pages with no draft field", () => {
    const pages: MarkdownPage[] = [{ slug: "a", frontmatter: { title: "A" } }];
    expect(filterOutDrafts(pages)).toHaveLength(1);
  });

  it("returns an empty array when all pages are drafts", () => {
    const pages: MarkdownPage[] = [
      { slug: "a", frontmatter: { title: "A", draft: true } },
      { slug: "b", frontmatter: { title: "B", draft: true } },
    ];
    expect(filterOutDrafts(pages)).toEqual([]);
  });

  it("returns an empty array when given an empty array", () => {
    expect(filterOutDrafts([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// getMarkdownSummaries
// ---------------------------------------------------------------------------

describe("getMarkdownSummaries", () => {
  it("excludes pages with draft: true", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["post.md", "wip.md"]);
    readFileSyncSpy.mockImplementation((filePath: unknown) => {
      if (String(filePath).includes("wip")) {
        return "---\ntitle: WIP\ndraft: true\n---\nNot ready";
      }
      return "---\ntitle: Published\n---\nReady";
    });

    const summaries = getMarkdownSummaries("blog");
    expect(summaries).toHaveLength(1);
    expect(summaries[0].slug).toBe("post");
  });

  it("returns summaries sorted by date, newest first", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["older.md", "newer.md"]);
    readFileSyncSpy.mockImplementation((filePath: unknown) => {
      if (String(filePath).includes("newer")) {
        return '---\ntitle: Newer\ndate: "2026-02-01"\n---\nContent B';
      }
      return '---\ntitle: Older\ndate: "2026-01-01"\n---\nContent A';
    });

    const summaries = getMarkdownSummaries("blog");
    expect(summaries.map((s) => s.frontmatter.title)).toEqual(["Newer", "Older"]);
  });

  it("throws when the directory does not exist", () => {
    existsSyncSpy.mockReturnValue(false);
    expect(() => getMarkdownSummaries("missing")).toThrow('Content section not found: "missing"');
  });

  it("parses frontmatter correctly and omits contentHtml", () => {
    existsSyncSpy.mockReturnValue(true);
    readdirSyncSpy.mockReturnValue(["post.md"]);
    readFileSyncSpy.mockReturnValue(
      '---\ntitle: My Post\ndate: "2026-01-10"\ndescription: Hello\n---\nBody text',
    );

    const [summary] = getMarkdownSummaries("blog");
    expect(summary.slug).toBe("post");
    expect(summary.frontmatter.title).toBe("My Post");
    expect(summary.frontmatter.date).toBe("2026-01-10");
    expect(summary.frontmatter.description).toBe("Hello");
    expect(summary.contentHtml).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// getMarkdownPage
// ---------------------------------------------------------------------------

describe("getMarkdownPage", () => {
  it("parses frontmatter and returns the slug", async () => {
    readFileSyncSpy.mockReturnValue(
      '---\ntitle: Welcome\ndate: "2026-01-10"\n---\n# Welcome\n\nHello world.',
    );

    const page = await getMarkdownPage("blog", "welcome");
    expect(page.slug).toBe("welcome");
    expect(page.frontmatter.title).toBe("Welcome");
    expect(page.frontmatter.date).toBe("2026-01-10");
  });

  it("converts markdown body to HTML", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Test\n---\n# Heading\n\nA paragraph.");

    const page = await getMarkdownPage("blog", "test");
    expect(page.contentHtml).toContain("<h1 id=");
    expect(page.contentHtml).toContain("Heading");
    expect(page.contentHtml).toContain("<p>");
    expect(page.contentHtml).toContain("A paragraph.");
  });

  it("returns an empty contentHtml string for files with no body", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Empty\n---\n");

    const page = await getMarkdownPage("blog", "empty");
    expect(page.contentHtml).toBe("");
  });

  it("handles files with no frontmatter", async () => {
    readFileSyncSpy.mockReturnValue("Just plain markdown, no frontmatter.");

    const page = await getMarkdownPage("blog", "no-frontmatter");
    expect(page.slug).toBe("no-frontmatter");
    expect(page.contentHtml).toContain("Just plain markdown");
  });

  it("adds id attributes to headings", async () => {
    readFileSyncSpy.mockReturnValue(
      "---\ntitle: Test\n---\n## My Section Title\n\n### Sub Section",
    );

    const page = await getMarkdownPage("blog", "test");
    expect(page.contentHtml).toContain('<h2 id="my-section-title">');
    expect(page.contentHtml).toContain('<h3 id="sub-section">');
  });

  it("leaves links untouched, every page being served on its own route", async () => {
    readFileSyncSpy.mockReturnValue(
      "---\ntitle: Test\n---\n# Title\n\n[Other](/docs/other) " +
        "[Deep](/docs/other-resources/science#underbelly) [Blog](/blog/post) " +
        "[Ext](https://example.com/docs/recipes)",
    );

    const page = await getMarkdownPage("docs", "test");
    expect(page.contentHtml).toContain('<h1 id="title">');
    expect(page.contentHtml).toContain('href="/docs/other"');
    expect(page.contentHtml).toContain('href="/docs/other-resources/science#underbelly"');
    expect(page.contentHtml).toContain('href="/blog/post"');
    expect(page.contentHtml).toContain('href="https://example.com/docs/recipes"');
  });

  it("appends a permalink to every heading", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Test\n---\n## My Section\n\n### Sub Section");

    const page = await getMarkdownPage("docs", "test");
    expect(page.contentHtml).toContain('<a class="heading-permalink"');
    expect(page.contentHtml).toContain('href="#my-section"');
    expect(page.contentHtml).toContain('href="#sub-section"');
  });

  it("rejects a slug that escapes the content root", async () => {
    await expect(getMarkdownPage("docs", "../../../etc/passwd")).rejects.toThrow(
      "escapes the content root",
    );
    expect(readFileSyncSpy).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// getMarkdownPage: collected headings
// ---------------------------------------------------------------------------

describe("getMarkdownPage headings", () => {
  it("collects every heading level, in document order", async () => {
    readFileSyncSpy.mockReturnValue(
      "---\ntitle: Test\n---\n# One\n\n## Two\n\n### Three\n\n#### Four\n\n##### Five\n\n###### Six",
    );

    const page = await getMarkdownPage("docs", "test");
    expect(page.headings).toEqual([
      { id: "one", text: "One", level: 1 },
      { id: "two", text: "Two", level: 2 },
      { id: "three", text: "Three", level: 3 },
      { id: "four", text: "Four", level: 4 },
      { id: "five", text: "Five", level: 5 },
      { id: "six", text: "Six", level: 6 },
    ]);
  });

  it("flattens inline markup in the heading text", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Test\n---\n## `sci-cream` **crate**");

    const page = await getMarkdownPage("docs", "test");
    expect(page.headings).toEqual([{ id: "sci-cream-crate", text: "sci-cream crate", level: 2 }]);
  });

  it("returns an empty array for a body with no headings", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Test\n---\nJust a paragraph.");

    const page = await getMarkdownPage("docs", "test");
    expect(page.headings).toEqual([]);
  });

  // Pins the collector's pipeline slot from both sides: the ids must be the rendered ones, and the
  // permalink `#` must not have been appended yet when the text is read.
  it("collects the ids the HTML carries, without the permalink marker in the text", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: Test\n---\n## My Section");

    const page = await getMarkdownPage("docs", "test");
    // Ids match the rendered attributes, so collection runs after `rehype-slug`
    expect(page.contentHtml).toContain('<h2 id="my-section">');
    expect(page.headings).toEqual([{ id: "my-section", text: "My Section", level: 2 }]);
    // The permalink is in the HTML, but its `#` never reached the text: collection ran first
    expect(page.contentHtml).toContain('<a class="heading-permalink"');
    expect(page.headings?.every((heading) => !heading.text.includes("#"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// getMarkdownPage: placeholders
// ---------------------------------------------------------------------------

describe("getMarkdownPage placeholders", () => {
  const { recipeCount, ingredientCount, nonAliasIngredientCount } = getEmbeddedDataSummary();

  it("fills a docs page's placeholders with counts of the crate's embedded data", async () => {
    readFileSyncSpy.mockReturnValue(
      "---\ntitle: T\n---\n{{recipeCount}} recipes, {{ingredientCount}} entries, " +
        "{{nonAliasIngredientCount}} ingredients.",
    );

    const page = await getMarkdownPage("docs", "test");
    expect(page.contentHtml).toContain(
      `${recipeCount} recipes, ${ingredientCount} entries, ${nonAliasIngredientCount} ingredients.`,
    );
  });

  it("fills placeholders in headings before their ids are made", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\n## {{recipeCount}} recipes");

    const page = await getMarkdownPage("docs", "test");
    const text = `${recipeCount} recipes`;
    expect(page.headings).toEqual([{ id: `${recipeCount}-recipes`, text, level: 2 }]);
  });

  // So a page can show the syntax itself
  it("leaves placeholders in code as written", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nWrite `{{recipeCount}}`.");

    const page = await getMarkdownPage("docs", "test");
    expect(page.contentHtml).toContain("<code>{{recipeCount}}</code>");
  });

  it("fails on a docs page naming an unknown placeholder, rather than showing it", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nAbout {{recipeCnt}} recipes.");

    await expect(getMarkdownPage("docs", "test")).rejects.toThrow(
      "Unknown placeholder {{recipeCnt}}",
    );
  });

  // A post records what was true when it was written, so its counts stay as written
  it("leaves a blog post's text as written", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nAbout {{recipeCount}} recipes.");

    const page = await getMarkdownPage("blog", "test");
    expect(page.contentHtml).toContain("About {{recipeCount}} recipes.");
  });
});

// ---------------------------------------------------------------------------
// getMarkdownPage: citations
// ---------------------------------------------------------------------------

describe("getMarkdownPage citations", () => {
  it("appends the crate bibliography's entry for a numbered footnote", async () => {
    const entry = bibliography.get("1");
    verifyDefined(entry, "The bibliography has no [^1]");
    const url = /\]\((\S+)\)/.exec(entry)?.[1];
    verifyDefined(url, "[^1] links no title");
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nSweet[^1].");

    const page = await getMarkdownPage("blog", "test");
    expect(page.contentHtml).toContain("data-footnotes");
    expect(page.contentHtml).toContain(`href="${url}"`);
  });

  it("wraps a citation before a numbered footnote", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nSweet (Raphaelson, 2019, July)[^1].");

    const page = await getMarkdownPage("blog", "test");
    expect(page.contentHtml).toContain(
      'Sweet <span class="citation">(Raphaelson, 2019, July)</span><sup>',
    );
  });

  it("renders a named footnote as the page defines it", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nSweet[^note].\n\n[^note]: Our own.");

    const page = await getMarkdownPage("docs", "test");
    expect(page.contentHtml).toContain("Our own.");
  });

  it("fails on a number the bibliography lacks, rather than showing it as text", async () => {
    readFileSyncSpy.mockReturnValue("---\ntitle: T\n---\nSweet[^99999].");

    await expect(getMarkdownPage("docs", "test")).rejects.toThrow(
      "'docs/test' misuses the bibliography: cites [^99999], not in it",
    );
  });
});

// ---------------------------------------------------------------------------
// renderHtml
// ---------------------------------------------------------------------------

/** The permalink `renderHtml` appends to the heading with id `id`. */
const permalink = (id: string) =>
  `<a class="heading-permalink" aria-label="Permalink to this section" href="#${id}">#</a>`;

describe("renderHtml", () => {
  // Links between the Reference's chapters land on the ids rustdoc gave their headings
  it("keeps the ids headings carry, and collects them", async () => {
    const { contentHtml, headings } = await renderHtml(
      '<h1 id="sugars">Sugars</h1><h2 id="pod">Potere Dolcificante (POD)</h2>',
    );

    expect(contentHtml).toBe(
      `<h1 id="sugars">Sugars${permalink("sugars")}</h1>` +
        `<h2 id="pod">Potere Dolcificante (POD)${permalink("pod")}</h2>`,
    );
    expect(headings).toEqual([
      { id: "sugars", text: "Sugars", level: 1 },
      { id: "pod", text: "Potere Dolcificante (POD)", level: 2 },
    ]);
  });

  it("gives a heading without an id one, as for markdown", async () => {
    const { contentHtml, headings } = await renderHtml("<h2>My Section</h2>");

    expect(contentHtml).toBe(`<h2 id="my-section">My Section${permalink("my-section")}</h2>`);
    expect(headings).toEqual([{ id: "my-section", text: "My Section", level: 2 }]);
  });

  it("flattens inline markup in the heading text", async () => {
    const { headings } = await renderHtml(
      '<h2 id="sweetness-values">Sweetness <code>Values</code></h2>',
    );

    expect(headings).toEqual([{ id: "sweetness-values", text: "Sweetness Values", level: 2 }]);
  });

  it("leaves the rest of the markup as it was", async () => {
    const html =
      '<p>Tracked in <a href="/rustdoc/sci_cream/x.html" title="struct sci_cream::X">' +
      '<code>X</code></a>, cited<sup id="fnref1"><a href="#fn1">1</a></sup>.</p>';

    expect(await renderHtml(html)).toEqual({ contentHtml: html, headings: [] });
  });

  it("wraps a citation, as a Reference chapter's", async () => {
    const ref = '<sup id="fnref1"><a href="#fn1">1</a></sup>';
    const { contentHtml } = await renderHtml(`<p>Sweet (Raphaelson, 2019, July)${ref}.</p>`);

    expect(contentHtml).toBe(
      `<p>Sweet <span class="citation">(Raphaelson, 2019, July)</span>${ref}.</p>`,
    );
  });

  it("returns empty HTML for an empty fragment, adding no document around it", async () => {
    expect(await renderHtml("")).toEqual({ contentHtml: "", headings: [] });
  });
});

// ---------------------------------------------------------------------------
// rehypeInlineSvg
// ---------------------------------------------------------------------------

/** A stand-in mark: small, and carrying a comment plus a `currentColor` stroke to assert on. */
const MARK =
  '<svg viewBox="0 0 8 8" width="8" height="8">' +
  "<!-- carrier note -->" +
  '<path d="M 0 0 L 8 8" style="stroke: currentColor"></path>' +
  "</svg>";

/** Serve `body` as the page and {@link MARK} as every `.svg` the plugin reaches for. */
function mockPageWithSvg(body: string) {
  readFileSyncSpy.mockImplementation((file) =>
    String(file).endsWith(".svg") ? MARK : `---\ntitle: T\n---\n\n${body}`,
  );
}

const pageHtml = async (body: string) => {
  mockPageWithSvg(body);
  return (await getMarkdownPage("docs", "page")).contentHtml!;
};

describe("rehypeInlineSvg", () => {
  it("splices a marked svg into the page in place of the tag", async () => {
    const html = await pageHtml('<img src="/logo-inline.svg" data-inline alt="" />');
    expect(html).toContain('<svg viewBox="0 0 8 8"');
    expect(html).toContain('d="M 0 0 L 8 8"');
    expect(html).not.toContain("<img");
  });

  it("forwards the tag's own attributes onto the svg root, marker excluded", async () => {
    // Authored as raw HTML, so this also pins that `rehype-raw` runs before the plugin: without it
    // the tag is one opaque string, and neither the marker nor these attributes reach the tree.
    const html = await pageHtml(
      '<img src="/m.svg" data-inline width="48" height="48" style="color: red" />',
    );
    expect(html).toMatch(/<svg[^>]*width="48"/);
    expect(html).toMatch(/<svg[^>]*height="48"/);
    expect(html).toMatch(/<svg[^>]*style="color: red"/);
    expect(html).not.toContain("data-inline");
    // The tag's own size wins over the file's.
    expect(html).not.toMatch(/<svg[^>]*width="8"/);
  });

  it("forwards a custom property, which is how a carrier's own knobs are retuned", async () => {
    // `logo-inline.svg` declares its stroke weight as a custom property with a fallback; setting
    // that property on the tag is the whole override path, so the `style` must survive intact.
    const html = await pageHtml('<img src="/m.svg" data-inline style="--logo-stroke-width: 14" />');
    expect(html).toMatch(/<svg[^>]*style="--logo-stroke-width: 14"/);
  });

  it("names the graphic from alt, and marks an empty alt decorative", async () => {
    expect(await pageHtml('<img src="/m.svg" data-inline alt="Sci-Cream" />')).toMatch(
      /<svg[^>]*role="img"[^>]*aria-label="Sci-Cream"/,
    );
    expect(await pageHtml('<img src="/m.svg" data-inline alt="" />')).toMatch(
      /<svg[^>]*aria-hidden="true"/,
    );
  });

  it("drops the carrier's own comments", async () => {
    expect(await pageHtml('<img src="/m.svg" data-inline alt="" />')).not.toContain("carrier note");
  });

  it("leaves a local svg alone when the tag does not ask to be inlined", async () => {
    const html = await pageHtml('<img src="/icons/github.svg" alt="GitHub" />');
    expect(html).toContain('<img src="/icons/github.svg"');
    expect(html).not.toContain("<svg");
  });

  it("leaves markdown image syntax alone, which cannot carry the marker", async () => {
    expect(await pageHtml("![x](/m.svg)")).toContain('<img src="/m.svg"');
  });

  it("leaves the badge rows alone, being remote and unmarked", async () => {
    const html = await pageHtml("![CI](https://img.shields.io/badge.svg)");
    expect(html).toContain('<img src="https://img.shields.io/badge.svg"');
    expect(html).not.toContain("<svg");
  });

  it("rejects a marked tag naming something remote", async () => {
    mockPageWithSvg('<img src="https://img.shields.io/badge.svg" data-inline />');
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "data-inline wants a root-relative .svg src",
    );
  });

  it("rejects a marked tag naming a protocol-relative url, it being remote too", async () => {
    mockPageWithSvg('<img src="//cdn.example.com/m.svg" data-inline />');
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "data-inline wants a root-relative .svg src",
    );
  });

  it("rejects a marked tag naming a file that is not an svg", async () => {
    mockPageWithSvg('<img src="/images/photo.png" data-inline />');
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "data-inline wants a root-relative .svg src",
    );
  });

  it("rejects a src climbing out of the public root", async () => {
    mockPageWithSvg('<img src="/../../secret.svg" data-inline />');
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Image path escapes the public root",
    );
  });
});

// ---------------------------------------------------------------------------
// rehypeGuideScreenshots
// ---------------------------------------------------------------------------

/** Serve `body` as the page and `captures`, by file name, as the only files under `public/`. */
function mockPageWithCaptures(body: string, captures: Record<string, Buffer<ArrayBuffer>>) {
  const capture = (file: unknown) => captures[path.basename(String(file))];
  existsSyncSpy.mockImplementation((file) => capture(file) !== undefined);
  readFileSyncSpy.mockImplementation((file) => capture(file) ?? `---\ntitle: T\n---\n\n${body}`);
}

const SHOT = "![The editor](/images/guide/calculator/editor.png)";

const guidePageHtml = async (body: string, captures: Record<string, Buffer<ArrayBuffer>>) => {
  mockPageWithCaptures(body, captures);
  return (await getMarkdownPage("docs", "page")).contentHtml!;
};

describe("rehypeGuideScreenshots", () => {
  const both = { "editor.light.png": pngHead(960, 600), "editor.dark.png": pngHead(960, 600) };

  it("renders a shot as its two captures, each shown only under its own theme", async () => {
    const html = await guidePageHtml(SHOT, both);
    expect(html).toMatch(
      /<img[^>]*src="\/images\/guide\/calculator\/editor\.light\.png"[^>]*class="guide-shot dark:hidden"/,
    );
    expect(html).toMatch(
      /<img[^>]*src="\/images\/guide\/calculator\/editor\.dark\.png"[^>]*class="guide-shot hidden dark:block"/,
    );
    expect(html).not.toContain('src="/images/guide/calculator/editor.png"');
  });

  it("sizes both in CSS pixels, at the capture scale", async () => {
    const html = await guidePageHtml(SHOT, both);
    expect(html.match(/width="480" height="300"/g)).toHaveLength(2);
  });

  it("loads both lazily, so the hidden one isn't fetched", async () => {
    const html = await guidePageHtml(SHOT, both);
    expect(html.match(/loading="lazy"/g)).toHaveLength(2);
  });

  it("keeps the alt text on both", async () => {
    const html = await guidePageHtml(SHOT, both);
    expect(html.match(/alt="The editor"/g)).toHaveLength(2);
  });

  it("leaves images outside the guide's screenshots alone", async () => {
    const html = await guidePageHtml("![x](/images/blog/x.png)", { "x.png": pngHead(8, 4) });
    expect(html).toContain('<img src="/images/blog/x.png"');
    expect(html).not.toContain("guide-shot");
  });

  it("fails on a shot missing a capture, rather than showing a broken image", async () => {
    mockPageWithCaptures(SHOT, { "editor.light.png": pngHead(960, 600) });
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Guide screenshot not captured: /images/guide/calculator/editor.dark.png",
    );
  });

  it("names the command that captures a missing shot", async () => {
    mockPageWithCaptures(SHOT, {});
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow("run `pnpm test:guide:new`");
  });

  describe("in a build allowing uncaptured shots", () => {
    const [width, height] = [UNCAPTURED_SHOT_SIZE.width, UNCAPTURED_SHOT_SIZE.height].map(
      (pixels) => pixels / GUIDE_SCREENSHOT_SCALE,
    );
    const standIn = `width="${width}" height="${height}"`;

    beforeEach(() => {
      vi.stubEnv(ALLOW_UNCAPTURED_SHOTS_ENV, "1");
      vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("shows a shot with no captures at the stand-in size, under both themes", async () => {
      const html = await guidePageHtml(SHOT, {});
      expect(html.match(new RegExp(standIn, "g"))).toHaveLength(2);
      expect(html).toContain('src="/images/guide/calculator/editor.light.png"');
      expect(html).toContain('src="/images/guide/calculator/editor.dark.png"');
    });

    it("shows a shot missing one capture at the stand-in size", async () => {
      const html = await guidePageHtml(SHOT, { "editor.light.png": pngHead(960, 600) });
      expect(html.match(new RegExp(standIn, "g"))).toHaveLength(2);
    });

    it("names the missing captures in the build's output", async () => {
      await guidePageHtml(SHOT, { "editor.light.png": pngHead(960, 600) });
      expect(console.warn).toHaveBeenCalledWith(
        "Guide screenshot not captured yet: /images/guide/calculator/editor.dark.png",
      );
    });

    it("still sizes a captured shot from its files, and says nothing of it", async () => {
      const html = await guidePageHtml(SHOT, both);
      expect(html.match(/width="480" height="300"/g)).toHaveLength(2);
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("still fails on captures of different sizes", async () => {
      mockPageWithCaptures(SHOT, { ...both, "editor.dark.png": pngHead(960, 602) });
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
        "Guide screenshot's captures differ in size",
      );
    });

    it("allows them only when the variable is 1", async () => {
      vi.stubEnv(ALLOW_UNCAPTURED_SHOTS_ENV, "true");
      mockPageWithCaptures(SHOT, {});
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
        "Guide screenshot not captured",
      );
    });
  });

  it("fails on captures of different sizes", async () => {
    mockPageWithCaptures(SHOT, { ...both, "editor.dark.png": pngHead(960, 602) });
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Guide screenshot's captures differ in size",
    );
  });

  it("fails on a capture that isn't whole CSS pixels at the capture scale", async () => {
    const odd = pngHead(961, 600);
    mockPageWithCaptures(SHOT, { "editor.light.png": odd, "editor.dark.png": odd });
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Guide screenshot isn't whole CSS pixels at its capture scale",
    );
  });

  it("fails on a capture that isn't a PNG, such as an unfetched Git LFS pointer", async () => {
    const pointer = Buffer.from("version https://git-lfs.github.com/spec/v1\n");
    mockPageWithCaptures(SHOT, { "editor.light.png": pointer, "editor.dark.png": pointer });
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Not a PNG, or a Git LFS pointer left unfetched",
    );
  });

  it("fails on an image naming one capture, as the page picks the theme", async () => {
    mockPageWithCaptures("![x](/images/guide/calculator/editor.dark.png)", both);
    await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
      "Name the guide shot without its theme",
    );
  });

  describe("guide figures", () => {
    const LEGEND = "- **A**: the editor";
    const figure = (body: string) => `<div class="guide-figure">\n\n${body}\n\n</div>`;

    it("renders one as a figure: the shot's captures, then its legend as the caption", async () => {
      const html = await guidePageHtml(figure(`${SHOT}\n\n${LEGEND}`), both);
      expect(html).toMatch(
        new RegExp(
          '<figure class="guide-figure"><img[^>]*editor\\.light\\.png[^>]*><img[^>]*editor\\.dark' +
            "\\.png[^>]*><figcaption><ul>\\s*<li><strong>A</strong>: the editor</li>\\s*</ul>" +
            "</figcaption></figure>",
        ),
      );
      expect(html).not.toMatch(/<div|<p>/);
    });

    it("takes an ordered legend too", async () => {
      const html = await guidePageHtml(figure(`${SHOT}\n\n1. the editor`), both);
      expect(html).toMatch(/<figcaption><ol>\s*<li>the editor<\/li>\s*<\/ol><\/figcaption>/);
    });

    it("leaves a list after a shot outside one alone", async () => {
      const html = await guidePageHtml(`${SHOT}\n\n${LEGEND}`, both);
      expect(html).not.toMatch(/<figure|<figcaption/);
    });

    it("fails on one without its legend", async () => {
      mockPageWithCaptures(figure(SHOT), both);
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
        "A guide figure holds its shot's paragraph, then its legend list, each set off by blank " +
          "lines; found p",
      );
    });

    it("fails on one holding more than its shot and legend", async () => {
      mockPageWithCaptures(figure(`${SHOT}\n\n${LEGEND}\n\nMore.`), both);
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow("found p, ul, p");
    });

    it("fails on one missing its blank lines, which leaves its markdown unparsed", async () => {
      mockPageWithCaptures(`<div class="guide-figure">\n${SHOT}\n\n${LEGEND}\n</div>`, both);
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
        "A guide figure holds its shot's paragraph, then its legend list",
      );
    });

    it("fails on one whose image isn't a guide shot", async () => {
      mockPageWithCaptures(figure(`![x](/images/blog/x.png)\n\n${LEGEND}`), both);
      await expect(getMarkdownPage("docs", "page")).rejects.toThrow(
        "A guide figure's paragraph holds only its guide shot",
      );
    });
  });
});

// ---------------------------------------------------------------------------
// rehypeImageSizes
// ---------------------------------------------------------------------------

/** The HTML a page renders, `body` its markdown and `files` the images under `public/`. */
const imagePageHtml = (body: string, files: Record<string, Buffer<ArrayBuffer>>) =>
  guidePageHtml(body, files);

describe("rehypeImageSizes", () => {
  it("sizes an image the app serves from its file, when the tag gives no size", async () => {
    const html = await imagePageHtml("![x](/images/blog/x.png)", { "x.png": pngHead(800, 400) });
    expect(html).toMatch(/<img src="\/images\/blog\/x\.png"[^>]*width="800" height="400"/);
  });

  it("keeps the file's aspect ratio for the side the tag leaves out", async () => {
    const files = { "x.png": pngHead(800, 300) };
    expect(await imagePageHtml('<img src="/images/blog/x.png" width="400">', files)).toMatch(
      /width="400" height="150"/,
    );
    expect(await imagePageHtml('<img src="/images/blog/x.png" height="100">', files)).toMatch(
      /height="100" width="267"/,
    );
  });

  it("keeps the size the tag gives", async () => {
    const html = await imagePageHtml('<img src="/images/blog/x.png" width="50" height="60">', {
      "x.png": pngHead(800, 400),
    });
    expect(html).toMatch(/width="50" height="60"/);
  });

  it("sizes a JPEG and a WebP too", async () => {
    const files = { "x.jpg": jpegHead(640, 480), "x.webp": webpLossy(640, 480) };
    for (const file of Object.keys(files)) {
      const html = await imagePageHtml(`![x](/images/docs/${file})`, files);
      expect(html, file).toMatch(/width="640" height="480"/);
    }
  });

  it("leaves alone an image next/image doesn't serve, reading no file", async () => {
    for (const src of [
      "/images/docs/x.svg",
      "/images/docs/x.gif",
      "https://example.com/x.png",
      "/images/blog/x.png?v=2",
    ]) {
      const html = await imagePageHtml(`<img src="${src}" alt="x">`, {});
      expect(html, src).not.toMatch(/width=|height=/);
    }
  });

  it("fails on an image missing from public/, rather than showing a broken one", async () => {
    await expect(imagePageHtml("![x](/images/blog/x.png)", {})).rejects.toThrow(
      "Image not found in public/: /images/blog/x.png",
    );
  });

  it("fails on a file that isn't an image, such as an unfetched Git LFS pointer", async () => {
    const pointer = Buffer.from("version https://git-lfs.github.com/spec/v1\n");
    await expect(imagePageHtml("![x](/images/blog/x.png)", { "x.png": pointer })).rejects.toThrow(
      "Not a PNG, JPEG, or WebP, or a Git LFS pointer left unfetched: /images/blog/x.png",
    );
  });

  it("fails on a size the tag gives in other than whole pixels", async () => {
    const files = { "x.png": pngHead(800, 400) };
    await expect(
      imagePageHtml('<img src="/images/blog/x.png" width="50%">', files),
    ).rejects.toThrow("Give /images/blog/x.png's width in whole pixels");
  });
});
