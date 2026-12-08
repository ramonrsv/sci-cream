import type { fromHtml } from "hast-util-from-html";
import type { Plugin } from "unified";

type HtmlRoot = ReturnType<typeof fromHtml>;
type HtmlNode = HtmlRoot | HtmlRoot["children"][number];
type HtmlElement = Extract<HtmlNode, { type: "element" }>;
type HtmlText = Extract<HtmlNode, { type: "text" }>;

/** Class of the `<span>` wrapping a citation, which `globals.css` and rustdoc's header style. */
const CITATION_CLASS = "citation";

/** Text between two citations of a run: a `,` or `;`, and whitespace. */
const SEPARATOR = /^\s*[,;]?\s*$/;

/**
 * Where the citation that `text` ends in starts, or `undefined` if it ends in none: the
 * parenthetical closing it, back to its balancing `(`. Where `text` follows a citation and holds
 * only a separator before it, all of `text`, so a run's separators go with its citations.
 */
export function citationStart(text: string, followsCitation: boolean): number | undefined {
  if (!text.endsWith(")")) return undefined;
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ")") depth++;
    else if (text[i] === "(" && --depth === 0) {
      return followsCitation && SEPARATOR.test(text.slice(0, i)) ? 0 : i;
    }
  }
  return undefined;
}

/**
 * Whether `node` is a footnote ref, in rustdoc's shape, `sup#fnref4`, or GFM's,
 * `sup > a[data-footnote-ref]`, as `globals.css` selects them.
 */
function isFootnoteRef(node: HtmlElement): boolean {
  if (node.tagName !== "sup") return false;
  const { id } = node.properties;
  return (
    (typeof id === "string" && id.startsWith("fnref")) ||
    node.children.some(
      (child) =>
        child.type === "element" &&
        child.tagName === "a" &&
        child.properties.dataFootnoteRef !== undefined,
    )
  );
}

/** Wrap each citation among `parent`'s descendants in a `span.citation`. */
function wrapCitations(parent: HtmlRoot | HtmlElement): void {
  // An element's children can't hold a doctype, but none is put in
  const children: HtmlRoot["children"] = parent.children;
  // The footnote ref last wrapped, which a run's next citation follows
  let cited: HtmlElement | undefined;
  for (let i = 0; i < children.length; i++) {
    const node = children[i];
    if (node.type !== "element") continue;
    if (!isFootnoteRef(node)) {
      wrapCitations(node);
      continue;
    }
    const text = children[i - 1];
    if (i === 0 || text.type !== "text") continue;
    const start = citationStart(text.value, cited !== undefined && children[i - 2] === cited);
    if (start === undefined) continue;

    const prose: HtmlText = { type: "text", value: text.value.slice(0, start) };
    const span: HtmlElement = {
      type: "element",
      tagName: "span",
      properties: { className: [CITATION_CLASS] },
      children: [{ type: "text", value: text.value.slice(start) }],
    };
    const replacement = start > 0 ? [prose, span] : [span];
    children.splice(i - 1, 1, ...replacement);
    // On to the footnote ref, where the text's replacement left it
    i += replacement.length - 1;
    cited = node;
  }
}

/**
 * Rehype plugin wrapping each citation, `(Author, year, locator)` before its footnote ref, in a
 * `span.citation`, so a page can set it off from the prose. A run's separators go with it; the
 * footnote ref stays outside.
 */
export const rehypeCitations: Plugin<[], HtmlRoot> = () => wrapCitations;
