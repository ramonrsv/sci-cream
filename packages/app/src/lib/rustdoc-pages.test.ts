import { fromHtml } from "hast-util-from-html";
import { describe, expect, it } from "vitest";

import { rewriteRustdocPage, rustdocHead } from "@/lib/rustdoc-pages";

/** A page as rustdoc writes one: its entities, a script, and a line break inside a tag. */
const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">\
<meta name="description" content="Adds two \`Option&#60;T&#62;\` values, Goff &amp; Hartel&#39;s">\
<title>add_option in sci_cream::util - Rust</title>\
<script>if (a < b && c) {}</script></head>
<body><h1>Module <span>docs</span>&nbsp;<button id="copy-path"
>Copy item path</button></h1>
<p>Sucrose (Goff &amp; Hartel, 2013, p. 67)<sup id="fnref3"><a href="#fn3">3</a></sup>.</p>
</body></html>`;

/** `html`'s DOM, without the source positions the parser records. */
function domOf(html: string): unknown {
  return JSON.parse(
    JSON.stringify(fromHtml(html), (key, value: unknown) =>
      key === "position" ? undefined : value,
    ),
  );
}

describe("rewriteRustdocPage", () => {
  it("keeps the page's DOM, but for its citations, which it wraps", () => {
    const cited = PAGE.replace(
      "(Goff &amp; Hartel, 2013, p. 67)",
      '<span class="citation">(Goff &amp; Hartel, 2013, p. 67)</span>',
    );
    expect(domOf(rewriteRustdocPage(PAGE))).toEqual(domOf(cited));
  });

  it("serves an image on the site from this deployment, and another site's from that site", () => {
    const github = '<img src="https://media.githubusercontent.com/x.png" alt="">';
    const withImages = (site: string) =>
      PAGE.replace("</body>", `<img src="${site}/images/reference/x.svg" alt="X">${github}</body>`);
    expect(domOf(rewriteRustdocPage(withImages("https://www.sci-cream.ca")))).toEqual(
      domOf(rewriteRustdocPage(withImages(""))),
    );
  });
});

describe("rustdocHead", () => {
  it("reads the title and description, decoding every entity", () => {
    const html = `<head><meta name="description" content="&#60;&lt;&#x26;&amp;&quot;&#39;">\
<title>Option&lt;T&gt; &#x26; more</title></head>`;
    expect(rustdocHead(html, "page.html")).toEqual({
      title: "Option<T> & more",
      description: `<<&&"'`,
    });
  });

  it("reads the same head from a page as from its rewrite", () => {
    const head = {
      title: "add_option in sci_cream::util - Rust",
      description: "Adds two `Option<T>` values, Goff & Hartel's",
    };
    expect(rustdocHead(PAGE, "page.html")).toEqual(head);
    expect(rustdocHead(rewriteRustdocPage(PAGE), "page.html")).toEqual(head);
  });

  it("leaves the description undefined when the page has none", () => {
    expect(rustdocHead("<head><title>Page</title></head>", "page.html")).toEqual({
      title: "Page",
      description: undefined,
    });
  });

  it("throws when the head has no title, even if the body does", () => {
    const html = "<head></head><body><svg><title>Icon</title></svg></body>";
    expect(() => rustdocHead(html, "sci_cream/page.html")).toThrow(
      "No <title> in rustdoc page sci_cream/page.html",
    );
  });
});
