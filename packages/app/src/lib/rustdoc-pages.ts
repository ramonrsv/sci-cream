import fs from "fs";
import path from "path";

import { fromHtml } from "hast-util-from-html";
import rehypeStringify from "rehype-stringify";
import { unified } from "unified";

import { rehypeCitations } from "@/lib/citations";
import { SITE_URL } from "@/lib/site";
import { verifyDefined } from "@/lib/util";

/** The rustdoc files `copy-rustdoc.sh` copies in at build, served at `/rustdoc-files/`. */
export const RUSTDOC_FILES_DIR = path.join(process.cwd(), "public", "rustdoc-files");

type HtmlRoot = ReturnType<typeof fromHtml>;
type HtmlNode = HtmlRoot | HtmlRoot["children"][number];
type HtmlElement = Extract<HtmlNode, { type: "element" }>;

/** The elements of `node`'s tree, `node` included, in document order, added to `into`. */
function elementsIn(node: HtmlNode, into: HtmlElement[] = []): HtmlElement[] {
  if (node.type === "element") into.push(node);
  if ("children" in node) for (const child of node.children) elementsIn(child, into);
  return into;
}

/** Every page rustdoc wrote, as its path's segments under `/rustdoc-files/`. */
export function listRustdocPages(): string[][] {
  return fs
    .readdirSync(RUSTDOC_FILES_DIR, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.split(path.sep));
}

/**
 * Rehype plugin pointing each image on the site, as the crate's docs give it so docs.rs can load
 * it too, at this deployment's own copy, root-relative, as the Reference does.
 */
function rehypeSiteImages() {
  return (tree: HtmlRoot) => {
    for (const { tagName, properties } of elementsIn(tree)) {
      const { src } = properties;
      if (tagName === "img" && typeof src === "string" && src.startsWith(`${SITE_URL}/`)) {
        properties.src = src.slice(SITE_URL.length);
      }
    }
  };
}

/**
 * Page `html`, as rustdoc wrote it, as the app serves it: parsed, its citations wrapped as the
 * app's pages' are, its images on the site served by this deployment, and serialized again. Its
 * DOM is otherwise kept, but not rustdoc's encoding, so a reader of a served page parses it.
 */
export function rewriteRustdocPage(html: string): string {
  const processor = unified().use(rehypeCitations).use(rehypeSiteImages).use(rehypeStringify);
  return processor.stringify(processor.runSync(fromHtml(html)));
}

/** The title and description rustdoc gave page `html`, from its `<head>`; `page` names it. */
export function rustdocHead(html: string, page: string) {
  const head = elementsIn(fromHtml(html)).find(({ tagName }) => tagName === "head");
  const elements = head === undefined ? [] : elementsIn(head);
  const title = elements.find(({ tagName }) => tagName === "title");
  verifyDefined(title, () => `No <title> in rustdoc page ${page}`);
  const description = elements.find(
    ({ tagName, properties }) => tagName === "meta" && properties.name === "description",
  )?.properties.content;
  return {
    title: title.children.map((child) => (child.type === "text" ? child.value : "")).join(""),
    description: typeof description === "string" ? description : undefined,
  };
}

/** {@link rustdocHead} of the page at `segments`. */
export function readRustdocHead(segments: readonly string[]) {
  const html = fs.readFileSync(path.join(RUSTDOC_FILES_DIR, ...segments), "utf8");
  return rustdocHead(html, segments.join("/"));
}
