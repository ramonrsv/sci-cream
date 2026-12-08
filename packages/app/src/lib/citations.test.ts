import { fromHtml } from "hast-util-from-html";
import rehypeStringify from "rehype-stringify";
import { unified } from "unified";
import { describe, expect, it } from "vitest";

import { citationStart, rehypeCitations } from "@/lib/citations";

/** Fragment `html`, its citations wrapped. */
function wrapped(html: string): string {
  const processor = unified().use(rehypeCitations).use(rehypeStringify);
  return processor.stringify(processor.runSync(fromHtml(html, { fragment: true })));
}

/** Footnote ref `n`, in rustdoc's shape. */
const ref = (n: number) => `<sup id="fnref${n}"><a href="#fn${n}">${n}</a></sup>`;

/** Footnote ref `n`, in GFM's shape. */
const gfmRef = (n: number) =>
  `<sup><a href="#user-content-fn-${n}" id="user-content-fnref-${n}" data-footnote-ref="">${n}</a></sup>`;

/** `text`, wrapped as a citation. */
const cite = (text: string) => `<span class="citation">${text}</span>`;

describe("citationStart", () => {
  it("finds the parenthetical the text ends in", () => {
    expect(citationStart("Sucrose (Goff, 2013, p. 67)", false)).toBe(8);
  });

  it("balances parentheses nested in it", () => {
    const text = "cocoa solids (Directive 2000/36/EC, 2000, Article 3(3))";
    expect(citationStart(text, false)).toBe(text.indexOf("(Directive"));
  });

  it("takes only the last parenthetical", () => {
    const text = "sugars (sucrose) by weight (Goff, 2013)";
    expect(citationStart(text, false)).toBe(text.indexOf("(Goff"));
  });

  it("finds none where the text doesn't end in `)`", () => {
    expect(citationStart("Sucrose (Goff, 2013).", false)).toBeUndefined();
  });

  it("finds none where the text holds no `(` to balance it", () => {
    expect(citationStart(", 2013, p. 67)", false)).toBeUndefined();
  });

  it("takes in a separator after a citation", () => {
    expect(citationStart(", (Cree, 2017)", true)).toBe(0);
    expect(citationStart(";\n(Cree, 2017)", true)).toBe(0);
    expect(citationStart(" (Cree, 2017)", true)).toBe(0);
  });

  it("leaves out a separator after other text", () => {
    expect(citationStart(", (Cree, 2017)", false)).toBe(2);
  });

  it("leaves out prose after a citation", () => {
    expect(citationStart(", and in (Cree, 2017)", true)).toBe(9);
  });
});

describe("rehypeCitations", () => {
  it("wraps a citation, leaving its footnote ref outside", () => {
    expect(wrapped(`<p>Sucrose (Goff, 2013, p. 67)${ref(3)}.</p>`)).toBe(
      `<p>Sucrose ${cite("(Goff, 2013, p. 67)")}${ref(3)}.</p>`,
    );
  });

  it("wraps a citation before a footnote ref in GFM's shape", () => {
    expect(wrapped(`<p>Sucrose (Goff, 2013, p. 67)${gfmRef(3)}.</p>`)).toBe(
      `<p>Sucrose ${cite("(Goff, 2013, p. 67)")}${gfmRef(3)}.</p>`,
    );
  });

  it("wraps a run's separators with its citations", () => {
    const run = `(Clarke, 2004, p. 50)${ref(4)}, (Cree, 2017)${ref(6)};\n(Carl, 2024)${ref(43)}`;
    expect(wrapped(`<p>Gums ${run}.</p>`)).toBe(
      `<p>Gums ${cite("(Clarke, 2004, p. 50)")}${ref(4)}${cite(", (Cree, 2017)")}${ref(6)}` +
        `${cite(";\n(Carl, 2024)")}${ref(43)}.</p>`,
    );
  });

  it("leaves out prose between two citations", () => {
    expect(wrapped(`<p>Gums (Clarke, 2004)${ref(4)} and others (Cree, 2017)${ref(6)}.</p>`)).toBe(
      `<p>Gums ${cite("(Clarke, 2004)")}${ref(4)} and others ${cite("(Cree, 2017)")}${ref(6)}.</p>`,
    );
  });

  it("leaves out a separator after a footnote ref with no citation", () => {
    expect(wrapped(`<p>Gums${ref(4)}, (Cree, 2017)${ref(6)}.</p>`)).toBe(
      `<p>Gums${ref(4)}, ${cite("(Cree, 2017)")}${ref(6)}.</p>`,
    );
  });

  it("wraps a citation holding smart quotes and a line break", () => {
    expect(wrapped(`<p>Stabilizers (Williams, 2003,\n“Introduction”)${ref(39)}.</p>`)).toBe(
      `<p>Stabilizers ${cite("(Williams, 2003,\n“Introduction”)")}${ref(39)}.</p>`,
    );
  });

  it("wraps a citation at any depth", () => {
    expect(wrapped(`<ul><li><p>Gums (Clarke, 2004)${ref(4)}.</p></li></ul>`)).toBe(
      `<ul><li><p>Gums ${cite("(Clarke, 2004)")}${ref(4)}.</p></li></ul>`,
    );
  });

  it("leaves alone a parenthetical holding markup, and a footnote ref with nothing before it", () => {
    const html = `<p>(Goff, 2013, <em>Ice Cream</em>, p. 67)${ref(3)}</p><p>${ref(4)}</p>`;
    expect(wrapped(html)).toBe(html);
  });

  it("leaves alone a parenthetical before a superscript that isn't a footnote ref", () => {
    const html = "<p>(10)<sup>2</sup></p>";
    expect(wrapped(html)).toBe(html);
  });
});
