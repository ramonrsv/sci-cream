import { beforeAll, describe, expect, test } from "vitest";

import {
  type Reference,
  type ReferenceManifest,
  SITE_ORIGIN,
  buildReference,
  inAppPublic,
  readReference,
  referenceUrl,
  unownedAnchors,
} from "./reference";
import { docblockOf, footnotesOf } from "./rustdoc-html";

const PAGE = "sci_cream/docs/index.html";

/** The docs page cut down: a table of contents, then three sections, one nested in another. */
const DOCBLOCK = `
<h2 id="contents"><a class="doc-anchor" href="#contents">§</a>Contents</h2>
<ul><li><a href="index.html#sweet" title="mod sci_cream::docs">Sweet</a></li></ul>
<h2 id="sweet"><a class="doc-anchor" href="#sweet">§</a>Sweet</h2>
<p>Sweetness<sup id="fnref1"><a href="#fn1">1</a></sup>, unlike
<a href="index.html#sour" title="mod sci_cream::docs">Sour</a>, is in
<a href="../composition/struct.Sugars.html" title="struct sci_cream::composition::Sugars"><code>Sugars</code></a>.</p>
<h3 id="pod"><a class="doc-anchor" href="#pod">§</a>POD</h3>
<p><a id="sucrose"></a>Sucrose<sup id="fnref2"><a href="#fn2">2</a></sup><sup id="fnref1-2"><a href="#fn1">1</a></sup>
sets the <a href="index.html#pod" title="mod sci_cream::docs">POD</a>.</p>
<h3 id="sugar"><a class="doc-anchor" href="#sugar">§</a>Sugar</h3>
<p>See <a href="index.html#sweet" title="mod sci_cream::docs">Sweet</a> and
<a href="index.html#sucrose" title="mod sci_cream::docs">sucrose</a><sup id="fnref2-2"><a href="#fn2">2</a></sup>.</p>
<h4 id="cane"><a class="doc-anchor" href="#cane">§</a>Cane</h4>
<p>Cane.</p>
<h2 id="sour"><a class="doc-anchor" href="#sour">§</a>Sour</h2>
<p>Sour<!-- an aside --><sup id="fnref3"><a href="#fn3">3</a></sup>.</p>
<div class="footnotes"><hr><ol>
<li id="fn1"><p>One.&nbsp;<a href="#fnref1">↩&nbsp;<sup>1</sup></a>&nbsp;<sup><a href="#fnref1-2">2</a></sup></p></li>
<li id="fn2"><p>Two.&nbsp;<a href="#fnref2">↩&nbsp;<sup>1</sup></a>&nbsp;<sup><a href="#fnref2-2">2</a></sup></p></li>
<li id="fn3"><p><a href="https://example.org/three">Three</a>.&nbsp;<a href="#fnref3">↩</a></p></li>
</ol></div>`;

/** What credits and dates each chapter of {@link MANIFEST}. */
const CREDIT = { author: "jane-doe", updated: "2026-06-15" };

const MANIFEST: ReferenceManifest = {
  root: "/docs/reference",
  omit: ["contents"],
  chapters: [
    { id: "sweet", slug: "sweet", ...CREDIT, description: "Sweet things." },
    { id: "sugar", slug: "sweet/sugar", ...CREDIT, description: "Sugar." },
    { id: "sour", slug: "sour", ...CREDIT, description: "Sour things." },
  ],
};

/** The files a test's app serves from its `public/`. */
const PUBLIC_FILES = new Set(["/images/reference/scoop.svg", "/images/reference/cone.png"]);

/** Entries of a test's bibliography: two the page has, as its footnotes 2 and 3, and one it lacks. */
const BIBLIOGRAPHY = new Map([
  ["20", "Two."],
  ["34", "[_Three_](https://example.org/three)."],
  ["507", "[_Unlisted_](https://example.org/unlisted)."],
]);

/** {@link buildReference} for a module page whose docblock is `docblock`. */
function cut(manifest = MANIFEST, docblock = DOCBLOCK, entryUrls?: Map<string, string>) {
  const html = `<html><body><section id="main-content"><div class="docblock">${docblock}</div></section></body></html>`;
  const [nodes, footnotes] = [docblockOf(html, PAGE, { comments: true }), footnotesOf(html, PAGE)];
  return buildReference(manifest, PAGE, nodes, footnotes, entryUrls, BIBLIOGRAPHY, (src) =>
    PUBLIC_FILES.has(src),
  );
}

/** The HTML of the chapter Sour, once `html` opens its paragraph. */
function sourWith(html: string): string {
  return cut(MANIFEST, DOCBLOCK.replace("<p>Sour", `<p>${html}Sour`)).reference.chapters[2].html;
}

/** The HTML of the chapter at `slug`. */
function chapter(slug: string): string {
  return cut().reference.chapters.find((c) => c.slug === slug)?.html ?? "";
}

describe("buildReference", () => {
  test("cuts a chapter at each heading listed, leaving out the ones omitted", () => {
    const { chapters } = cut().reference;
    expect(chapters.map(({ slug, title, description }) => [slug, title, description])).toEqual([
      ["sweet", "Sweet", "Sweet things."],
      ["sweet/sugar", "Sugar", "Sugar."],
      ["sour", "Sour", "Sour things."],
    ]);
    expect(chapters.map(({ html }) => html).join("")).not.toContain("Contents");
  });

  test("gives each chapter the author and last revision the manifest does", () => {
    const [sweet, sugar, sour] = MANIFEST.chapters;
    const revised = { ...sugar, author: "john-doe", updated: "2026-07-01" };
    const { chapters } = cut({ ...MANIFEST, chapters: [sweet, revised, sour] }).reference;
    expect(chapters.map(({ author, updated }) => [author, updated])).toEqual([
      ["jane-doe", "2026-06-15"],
      ["john-doe", "2026-07-01"],
      ["jane-doe", "2026-06-15"],
    ]);
  });

  test("makes each chapter's heading its h1, shifting its subheadings to match", () => {
    const [sweet, sugar] = [chapter("sweet"), chapter("sweet/sugar")];
    expect(sweet).toMatch(/^<h1 id="sweet">Sweet<\/h1>.*<h2 id="pod">POD<\/h2>/s);
    expect(sugar).toMatch(/^<h1 id="sugar">Sugar<\/h1>.*<h2 id="cane">Cane<\/h2>/s);
  });

  test("drops rustdoc's permalinks and HTML comments", () => {
    const { chapters } = cut().reference;
    expect(chapters.map(({ html }) => html).join("")).not.toMatch(/doc-anchor|§|<!--/);
  });

  test("points a link between chapters at the route owning its anchor, without a title", () => {
    expect(chapter("sweet")).toContain('<a href="/docs/reference/sour">Sour</a>');
    expect(chapter("sweet/sugar")).toContain('<a href="/docs/reference/sweet">Sweet</a>');
    expect(chapter("sweet/sugar")).toContain('<a href="/docs/reference/sweet#sucrose">sucrose</a>');
  });

  test("keeps a link within its chapter on the page", () => {
    expect(chapter("sweet")).toContain('<a href="#pod">POD</a>');
  });

  test("points a link to the whole page at the Reference's root", () => {
    const link = '<a href="index.html" title="mod sci_cream::docs">the docs</a>';
    const docblock = DOCBLOCK.replace("<p>Sour", `<p>${link} Sour`);
    const sour = cut(MANIFEST, docblock).reference.chapters[2].html;
    expect(sour).toContain('<a href="/docs/reference">the docs</a>');
  });

  test("points an API link at the hosted rustdoc, keeping its title", () => {
    const { reference, apiLinks } = cut();
    const url = "/rustdoc/sci_cream/composition/struct.Sugars.html";
    expect(reference.chapters[0].html).toContain(
      `<a href="${url}" title="struct sci_cream::composition::Sugars">`,
    );
    expect(apiLinks).toEqual([{ text: "Sugars", url }]);
  });

  test("points a link to a built-in entry's section at the app's page for it, without a title", () => {
    const section = "/rustdoc/sci_cream/docs/ingredients/index.html#whole-milk";
    const link =
      '<a href="ingredients/index.html#whole-milk" title="mod sci_cream::docs::ingredients">Whole Milk</a>';
    const docblock = DOCBLOCK.replace("<p>Sour", `<p>${link} Sour`);
    const { reference, apiLinks } = cut(
      MANIFEST,
      docblock,
      new Map([[section, "/ingredients/whole-milk"]]),
    );
    expect(reference.chapters[2].html).toContain(
      '<a href="/ingredients/whole-milk">Whole Milk</a>',
    );
    // Its fragment is the entry's, so there is none left for rustdoc to have missed
    expect(apiLinks.map(({ url }) => url)).not.toContain(section);
  });

  test("keeps a link to a section of a data page that is no entry's an API link", () => {
    const section = "/rustdoc/sci_cream/docs/ingredients/index.html#dairy";
    const link =
      '<a href="ingredients/index.html#dairy" title="mod sci_cream::docs::ingredients">dairy</a>';
    const docblock = DOCBLOCK.replace("<p>Sour", `<p>${link} Sour`);
    const { apiLinks } = cut(MANIFEST, docblock, new Map());
    expect(apiLinks).toContainEqual({ text: "dairy", url: section });
  });

  test("gives every id a chapter defines its URL, a chapter's own heading its route", () => {
    expect(cut().reference.anchors).toEqual({
      sweet: "/docs/reference/sweet",
      pod: "/docs/reference/sweet#pod",
      sucrose: "/docs/reference/sweet#sucrose",
      sugar: "/docs/reference/sweet/sugar",
      cane: "/docs/reference/sweet/sugar#cane",
      sour: "/docs/reference/sour",
    });
  });

  test("numbers a chapter's footnotes from 1, listing only those it cites", () => {
    const sugar = chapter("sweet/sugar");
    expect(sugar).toContain('<sup id="fnref1"><a href="#fn1">1</a></sup>');
    expect(sugar).toContain('<ol><li id="fn1"><p>Two.\u00a0<a href="#fnref1">↩</a></p></li></ol>');
    expect(chapter("sour")).toContain(
      '<li id="fn1"><p><a href="https://example.org/three">Three</a>.\u00a0<a href="#fnref1">↩</a>',
    );
  });

  test("links a footnote back to each of its chapter's citations, as rustdoc does", () => {
    const sweet = chapter("sweet");
    expect(sweet).toContain('<sup id="fnref1-2"><a href="#fn1">1</a></sup>');
    // Plain spaces between backrefs, not rustdoc's no-break ones, let a long run wrap
    expect(sweet).toContain(
      '<li id="fn1"><p>One.\u00a0<a href="#fnref1">↩\u00a0<sup>1</sup></a>' +
        ' <sup><a href="#fnref1-2">2</a></sup></p></li>',
    );
    // Cited twice on the page, but once in this chapter
    expect(sweet).toContain('<li id="fn2"><p>Two.\u00a0<a href="#fnref2">↩</a></p></li>');
  });

  test("throws for a heading listed but not on the page", () => {
    const manifest = {
      ...MANIFEST,
      chapters: [
        ...MANIFEST.chapters,
        { id: "salty", slug: "salty", ...CREDIT, description: "Salt." },
      ],
    };
    expect(() => cut(manifest)).toThrow(/#salty isn't on the page/);
  });

  test("throws for an h2 neither listed nor omitted", () => {
    expect(() => cut({ ...MANIFEST, omit: [] })).toThrow(/#contents is neither listed nor omitted/);
  });

  test("throws for chapters listed out of page order", () => {
    const [sweet, sugar, sour] = MANIFEST.chapters;
    const manifest = { ...MANIFEST, chapters: [sweet, sour, sugar] };
    expect(() => cut(manifest)).toThrow(/out of page order, which is sweet, sugar, sour/);
  });

  test("throws for a slug nested under no chapter", () => {
    const [sweet, sugar, sour] = MANIFEST.chapters;
    const manifest = { ...MANIFEST, chapters: [sweet, { ...sugar, slug: "sweets/sugar" }, sour] };
    expect(() => cut(manifest)).toThrow(/sweets\/sugar nests under sweets, which isn't a chapter/);
  });

  test("throws for a chapter without an author", () => {
    const [sweet, sugar, sour] = MANIFEST.chapters;
    const manifest = { ...MANIFEST, chapters: [sweet, { ...sugar, author: "" }, sour] };
    expect(() => cut(manifest)).toThrow(/sweet\/sugar has no author/);
  });

  test("throws for a chapter without the date of its last revision", () => {
    const [sweet, sugar, sour] = MANIFEST.chapters;
    for (const updated of ["", "June 15, 2026", "2026-6-15"]) {
      const manifest = { ...MANIFEST, chapters: [sweet, { ...sugar, updated }, sour] };
      expect(() => cut(manifest), updated).toThrow(/sweet\/sugar has no "updated" date/);
    }
  });

  test("throws for an id two chapters define", () => {
    const docblock = DOCBLOCK.replace("<p>Sour", '<p><a id="pod"></a>Sour');
    expect(() => cut(MANIFEST, docblock)).toThrow(/#pod is defined in both sweet and sour/);
  });

  test("throws for a link to an anchor no chapter owns", () => {
    const link = '<a href="index.html#contents" title="mod sci_cream::docs">Contents</a>';
    const docblock = DOCBLOCK.replace("<p>Sour", `<p>${link} Sour`);
    expect(() => cut(MANIFEST, docblock)).toThrow(/sour links to #contents, which no chapter owns/);
  });

  test("points an image on the site at the app's copy", () => {
    const img = `<img src="${SITE_ORIGIN}/images/reference/scoop.svg" alt="A scoop" data-inline>`;
    expect(sourWith(img)).toContain(
      '<img src="/images/reference/scoop.svg" alt="A scoop" data-inline="">',
    );
  });

  test("keeps another site's image, and a data URI, as they are", () => {
    const github = '<img src="https://media.githubusercontent.com/x/cone.png" alt="">';
    const data = '<img src="data:image/png;base64,AAAA" alt="">';
    expect(sourWith(github + data)).toContain(github + data);
  });

  test("throws for an image only rustdoc's own page could load", () => {
    for (const src of ["images/scoop.svg", "/images/reference/scoop.svg", ""]) {
      const img = `<img src="${src}" alt="">`;
      expect(() => sourWith(img), src).toThrow(`sour shows "${src}", which docs.rs can't load`);
    }
  });

  test("throws for an image on the site that isn't in the app's public/", () => {
    const img = `<img src="${SITE_ORIGIN}/images/reference/missing.svg" alt="">`;
    expect(() => sourWith(img)).toThrow(
      "sour shows /images/reference/missing.svg, which isn't in the app's public/",
    );
  });

  test("shows the HTML an app-only comment holds, in place of the comment", () => {
    const figure = '<img src="/images/reference/scoop.svg" alt="A scoop" data-inline="">';
    const sour = sourWith(`<!-- app-only: ${figure} --><!-- an aside -->`);
    expect(sour).toContain(`<p>${figure}Sour`);
    expect(sour).not.toMatch(/<!--|app-only|an aside/);
  });

  test("shows an app-only comment that rustdoc renders between blocks", () => {
    const figure = '<img src="/images/reference/scoop.svg" alt="A scoop">';
    const docblock = DOCBLOCK.replace("<p>Sour", `<!-- app-only: ${figure} -->\n<p>Sour`);
    const sour = cut(MANIFEST, docblock).reference.chapters[2].html;
    expect(sour).toMatch(new RegExp(`</h1>${figure}\\s*<p>Sour`));
  });

  test("checks the images an app-only comment holds, on the site or root-relative", () => {
    const onSite = `<img src="${SITE_ORIGIN}/images/reference/cone.png" alt="">`;
    expect(sourWith(`<!-- app-only: ${onSite} -->`)).toContain(
      '<img src="/images/reference/cone.png" alt="">',
    );
    const missing = '<img src="/images/reference/missing.svg" alt="">';
    expect(() => sourWith(`<!-- app-only: ${missing} -->`)).toThrow(
      "sour shows /images/reference/missing.svg, which isn't in the app's public/",
    );
    const relative = '<img src="images/reference/scoop.svg" alt="">';
    expect(() => sourWith(`<!-- app-only: ${relative} -->`)).toThrow(
      `sour shows "images/reference/scoop.svg", which docs.rs can't load`,
    );
  });

  test("throws for an app-only comment that holds no element", () => {
    expect(() => sourWith("<!-- app-only: just words -->")).toThrow(
      "sour has an app-only comment that holds no HTML element",
    );
  });

  test("cites a bibliography entry an app-only comment names by number", () => {
    const sour = sourWith("<!-- app-only: <em>A cone (Two, 2020, Fig. 1)[^20], cut</em> -->");
    // Ahead of the paragraph's own citation, so it takes the chapter's first number
    expect(sour).toContain(
      '<em>A cone (Two, 2020, Fig. 1)<sup id="fnref1"><a href="#fn1">1</a></sup>, cut</em>Sour',
    );
    expect(sour).toContain('<li id="fn1"><p>Two.\u00a0<a href="#fnref1">↩</a></p></li>');
    expect(sour).toContain('<sup id="fnref2"><a href="#fn2">2</a></sup>');
  });

  test("shares a footnote between an app-only comment and the prose citing the same entry", () => {
    const sour = sourWith("<!-- app-only: <em>A cone[^34][^20]</em> -->");
    expect(sour).toContain(
      '<em>A cone<sup id="fnref1"><a href="#fn1">1</a></sup><sup id="fnref2"><a href="#fn2">2</a></sup></em>',
    );
    expect(sour).toContain('Sour<sup id="fnref1-2"><a href="#fn1">1</a></sup>');
    expect(sour.match(/<li id="fn/g)).toHaveLength(2);
  });

  test("throws for an app-only citation the bibliography or the page lacks", () => {
    const sour = (label: string) => () => sourWith(`<!-- app-only: <em>A[^${label}]</em> -->`);
    for (const label of ["99", "my-note"]) {
      expect(sour(label), label).toThrow(
        `sour cites [^${label}] in an app-only comment, which isn't in the bibliography`,
      );
    }
    expect(sour("507")).toThrow(
      "sour cites [^507] in an app-only comment, which the docs page lacks; " +
        "include docs/references/index/507.md in src/docs.rs",
    );
  });

  test("throws for a citation of a footnote with no definition", () => {
    const docblock = DOCBLOCK.replace("<p>Sour", '<p><sup id="fnref9"><a href="#fn9">9</a></sup>');
    expect(() => cut(MANIFEST, docblock)).toThrow(/sour cites footnote 9, which has no definition/);
  });
});

describe("inAppPublic", () => {
  test("finds a file the app serves, without its query or fragment", () => {
    expect(inAppPublic("/logo.svg")).toBe(true);
    expect(inAppPublic("/logo.svg?v=2#top")).toBe(true);
  });

  test("finds no file that's missing, a folder, or outside public/", () => {
    expect(inAppPublic("/missing.svg")).toBe(false);
    expect(inAppPublic("/images")).toBe(false);
    expect(inAppPublic("/../package.json")).toBe(false);
  });
});

describe("referenceUrl", () => {
  /** Two anchors of one chapter: its heading's, at its route, and a subheading's. */
  const reference = {
    root: "/docs/reference",
    anchors: { sweet: "/docs/reference/sweet", pod: "/docs/reference/sweet#pod" },
  };
  const docsPage = `/rustdoc/${PAGE}`;

  test("sends a link to an anchor on the docs page to the chapter owning it", () => {
    expect(referenceUrl(`${docsPage}#pod`, reference)).toBe("/docs/reference/sweet#pod");
    expect(referenceUrl(`${docsPage}#sweet`, reference)).toBe("/docs/reference/sweet");
  });

  test("sends a link to the docs page itself to the root", () => {
    expect(referenceUrl(docsPage, reference)).toBe("/docs/reference");
  });

  test("leaves a link to any other page as it is", () => {
    for (const url of [
      "/rustdoc/sci_cream/composition/struct.Sugars.html",
      "/rustdoc/sci_cream/docs/ingredients/index.html#pod",
      "https://example.org/docs/index.html#pod",
    ]) {
      expect(referenceUrl(url, reference)).toBe(url);
    }
  });

  test("throws for an anchor no chapter owns", () => {
    expect(() => referenceUrl(`${docsPage}#contents`, reference)).toThrow(
      `No chapter of the Reference owns the anchor of ${docsPage}#contents`,
    );
  });
});

describe("unownedAnchors", () => {
  /** Two anchors of one chapter: its heading's, at its route, and a subheading's. */
  const anchors = { sweet: "/docs/reference/sweet", pod: "/docs/reference/sweet#pod" };
  const docsPage = `/rustdoc/${PAGE}`;

  test("names each anchor on the docs page linked to that no chapter owns", () => {
    const urls = ["pod", "pac", "sweet", "contents"].map((id) => `${docsPage}#${id}`);
    expect(unownedAnchors(urls, anchors)).toEqual(["pac", "contents"]);
  });

  test("ignores a link to the docs page itself, or to any other page", () => {
    const urls = [
      docsPage,
      "/rustdoc/sci_cream/docs/ingredients/index.html#pac",
      "https://example.org/docs/index.html#pac",
    ];
    expect(unownedAnchors(urls, anchors)).toEqual([]);
  });
});

describe("the crate's Reference", () => {
  /** The Reference cut from the rendered docs, which `pnpm doc:site` writes. */
  let reference: Reference;

  // Reading every rendered page can outlast the default timeout when the suite runs in parallel
  beforeAll(() => {
    reference = readReference();
  }, 30_000);

  test("has a titled chapter with content for each one listed", () => {
    for (const { slug, title, html } of reference.chapters) {
      expect(title, slug).not.toBe("");
      expect(html, slug).toMatch(/^<h1 id="[^"]+">/);
    }
  });

  test("leaves no link relative to rustdoc's page", () => {
    for (const { slug, html } of reference.chapters) {
      for (const [, href] of html.matchAll(/href="([^"]*)"/g)) {
        expect(href, slug).toMatch(
          /^(\/docs\/reference(\/|$)|\/rustdoc\/|\/ingredients\/|\/recipes\/|#|https?:\/\/)/,
        );
      }
    }
  });

  test("shows only images the app serves, or another site's", () => {
    for (const { slug, html } of reference.chapters) {
      for (const [, src] of html.matchAll(/<img[^>]* src="([^"]*)"/g)) {
        expect(src.startsWith("/") ? inAppPublic(src) : /^(https?|data):/.test(src), slug).toBe(
          true,
        );
      }
    }
  });

  test("sends a link naming a built-in entry to the app's page for it", () => {
    const cocoa = reference.chapters.find(({ slug }) => slug === "cocoa")?.html ?? "";
    expect(cocoa).toContain('<a href="/ingredients/cocoa-powder-10-12-fat">Cocoa Powder, 10/12%');
  });

  test("points each link into the Reference at an anchor a chapter defines", () => {
    const urls = new Set(Object.values(reference.anchors));
    for (const { slug, html } of reference.chapters) {
      for (const [, href] of html.matchAll(/href="(\/docs\/reference\/[^"]*)"/g)) {
        expect(urls.has(href), `${slug} links to ${href}`).toBe(true);
      }
    }
  });

  test("defines the anchors the app's spec-docs links to", () => {
    /** Mirrors `REFERENCE_CHAPTERS` in the app's `lib/sci-cream/spec-docs.ts`. */
    const anchors = [
      "sweeteners",
      "sugars",
      "polyols",
      "artificial-sweeteners",
      "fibers",
      "glucose-syrups-and-powders",
      "dairy",
      "freezing-point-depression",
      "pac-afp-fpdf-se",
      "absolute-pac",
      "stabilizers",
      "emulsifiers",
      "cocoa",
    ];
    expect(anchors.filter((anchor) => reference.anchors[anchor] === undefined)).toEqual([]);
  });

  test("numbers each chapter's footnotes from 1, defining each it cites", () => {
    for (const { slug, html } of reference.chapters) {
      const cited = new Set([...html.matchAll(/<a href="#fn(\d+)">/g)].map(([, n]) => Number(n)));
      const defined = [...html.matchAll(/<li id="fn(\d+)">/g)].map(([, n]) => Number(n));
      expect(defined, slug).toEqual(Array.from({ length: cited.size }, (_, i) => i + 1));
      const sorted = [...cited].sort((a, b) => a - b);
      expect(sorted, slug).toEqual(defined);
    }
  });
});
