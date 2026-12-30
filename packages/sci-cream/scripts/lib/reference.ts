/**
 * The Reference: the crate's `sci_cream::docs` page, cut into the chapters the app serves.
 *
 * Rustdoc renders the docs as one page, from `docs/*.md`, with every intra-doc link resolved.
 * `docs/_chapters.json` lists the headings that start a chapter, by id, with each chapter's route,
 * author, last revision, and description. {@link buildReference} cuts the page there and rewrites
 * what only works on rustdoc's page:
 *
 * - A link between chapters goes to the route of the chapter that owns its anchor. A link to a
 *   built-in entry's section on a data page goes to the app's page for it (`entry-links.ts`).
 *   Any other relative link, as to an API item, goes to the hosted rustdoc at `/rustdoc/`, keeping
 *   the title rustdoc gives it.
 * - Footnotes are renumbered per chapter, which lists only those it cites.
 * - A chapter's heading becomes its page's `h1`, its subheadings shifting to match, and rustdoc's
 *   `§` permalinks and HTML comments go.
 * - An image on the site, `https://www.sci-cream.ca/images/…`, the only kind of URL docs.rs and
 *   the hosted rustdoc can both load, is made root-relative, so the app serves its own copy, and
 *   must be in the app's `public/`. Another site's image is kept as it is.
 * - A comment `<!-- app-only: <img …> -->` is replaced by the HTML it holds, which rustdoc and
 *   GitHub keep hidden, so a figure can show in the app alone. Its images name the file under
 *   `public/` root-relative, or by its URL on the site. Its `[^34]`, which rustdoc leaves as text,
 *   cites the bibliography as it would in the prose, so a caption can.
 *
 * Anything the cut can't account for is a hard error: a listed heading that's missing, an `h2`
 * neither listed nor omitted, an id two chapters define, a citation of a footnote the page lacks,
 * or a link to an anchor no chapter owns, from the docs page or any other.
 */
import fs from "node:fs";
import path from "node:path";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { marked } from "marked";

import { type Bibliography, CITATION } from "../../src/ts/citations";
import { readBibliography } from "./bibliography";
import { DATA_PAGES, type EntryUrls, readEntryUrls } from "./entry-links";
import {
  type HtmlNode,
  type RenderedLink,
  SITE_ROOT,
  brokenAnchors,
  classesOf,
  comparable,
  readDocblock,
  readFootnotes,
  readLinkUrls,
  renderedPages,
  siteUrl,
  splitSections,
  textOf,
} from "./rustdoc-html";

const PKG_ROOT = path.resolve(import.meta.dirname, "../..");

/** The rendered page the Reference is cut from, relative to rustdoc's output. */
export const REFERENCE_PAGE = "sci_cream/docs/index.html";

/** Where the chapters are listed. */
const MANIFEST_FILE = path.join(PKG_ROOT, "docs", "_chapters.json");

/** `docs/_chapters.json`: where the page is cut, and what each chapter is called. */
export interface ReferenceManifest {
  /** The route the chapters are served under, such as `/docs/reference`. */
  root: string;
  /** Ids of the `h2` sections left out, such as the crate's own table of contents. */
  omit: string[];
  /** The chapters, in page order. */
  chapters: ManifestChapter[];
}

/** A chapter as the manifest lists it. */
export interface ManifestChapter {
  /** The id of the heading that starts it. */
  id: string;
  /** Its route under the root, such as `sweeteners/sugars`, nested under its parent chapter's. */
  slug: string;
  /** Its author, by their key in the app's `content/_authors.json`. */
  author: string;
  /** The date of its last substantive revision, `YYYY-MM-DD`. */
  updated: string;
  /** One line on what it covers. */
  description: string;
}

/** A chapter, as the app renders it. */
export interface ReferenceChapter {
  /** Its route under the root. */
  slug: string;
  /** Its heading's text. */
  title: string;
  /** Its author, by their key in the app's `content/_authors.json`. */
  author: string;
  /** The date of its last substantive revision, `YYYY-MM-DD`. */
  updated: string;
  /** One line on what it covers. */
  description: string;
  /** Its HTML, from its heading, as an `h1`, to its footnotes. */
  html: string;
}

/** The app's Reference. */
export interface Reference {
  /** The route the chapters are served under. */
  root: string;
  chapters: ReferenceChapter[];
  /** The URL of every id a chapter defines, by id; a chapter's own heading's is its route. */
  anchors: Record<string, string>;
}

/** A citation's id, `fnref3`, or `fnref3-2` for footnote 3's second, capturing its footnote. */
const CITATION_ID = /^fnref(\d+)(?:-\d+)?$/;

/** A footnote's id, or a citation's, which each chapter numbers anew rather than shares. */
const FOOTNOTE_ID = /^fn(?:ref)?\d+(?:-\d+)?$/;

/** The app's site, where an image in the docs is hosted for every rendering of them. */
export const SITE_ORIGIN = "https://www.sci-cream.ca";

/** The app's `public/`, which serves the images the docs show. */
export const APP_PUBLIC_ROOT = path.resolve(PKG_ROOT, "../app/public");

/** A date as the manifest gives it, `YYYY-MM-DD`. */
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What opens a comment holding HTML for the app alone, the HTML following it. */
const APP_ONLY = /^\s*app-only:/;

/** A URL with a scheme, `https:` or `data:`, or protocol-relative: another site's, or no site's. */
const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/**
 * Whether the app's `public/` holds the file that `src`, a root-relative URL, names, as the app
 * serves it: without its query or fragment, and percent-decoded.
 */
export function inAppPublic(src: string): boolean {
  const file = path.resolve(APP_PUBLIC_ROOT, `.${decodeURI(src.split(/[?#]/)[0])}`);
  return (
    file.startsWith(APP_PUBLIC_ROOT + path.sep) &&
    fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true
  );
}

/** A hast element. */
function element(
  tagName: string,
  properties: Record<string, unknown>,
  children: HtmlNode[],
): HtmlNode {
  return { type: "element", tagName, properties, children };
}

/** A hast text node. */
function text(value: string): HtmlNode {
  return { type: "text", value };
}

/** The `id` of `node`, if it has one. */
function idOf(node: HtmlNode): string | undefined {
  const id = node.properties?.id;
  return typeof id === "string" ? id : undefined;
}

/** The level of heading `node`, `2` for an `h2`, or `undefined` for any other node. */
function headingLevel(node: HtmlNode): number | undefined {
  const match = /^h([1-6])$/.exec(node.tagName ?? "");
  return match ? Number(match[1]) : undefined;
}

/** Every id in `nodes` and their descendants, in document order. */
function idsIn(nodes: HtmlNode[]): string[] {
  return nodes.flatMap((node) => {
    const id = idOf(node);
    return [...(id === undefined ? [] : [id]), ...idsIn(node.children ?? [])];
  });
}

/** Whether `node` is a footnote's link back to a citation, or the superscript holding one. */
function isBackref(node: HtmlNode): boolean {
  const href = node.properties?.href;
  if (node.tagName === "a") return typeof href === "string" && href.startsWith("#fnref");
  return node.tagName === "sup" && (node.children ?? []).some(isBackref);
}

/** Footnote `item`'s content without its backrefs, which end its last paragraph. */
function withoutBackrefs(item: HtmlNode): HtmlNode[] {
  const children = item.children ?? [];
  const last = children.map(({ tagName }) => tagName).lastIndexOf("p");
  return children.map((child, i) => {
    if (i !== last) return child;
    const content = child.children ?? [];
    const cut = content.findIndex(isBackref);
    const kept = cut === -1 ? content : content.slice(0, cut);
    const tail = kept.at(-1);
    // Rustdoc puts a no-break space before the first backref
    if (tail?.type !== "text") return { ...child, children: kept };
    return { ...child, children: [...kept.slice(0, -1), text((tail.value ?? "").trimEnd())] };
  });
}

/**
 * Links back from footnote `n` to its `count` citations, as rustdoc writes them but for plain
 * spaces between them, so a long run can wrap.
 */
function backrefs(n: number, count: number): HtmlNode[] {
  if (count === 1) return [text("\u00a0"), element("a", { href: `#fnref${n}` }, [text("↩")])];
  const rest = Array.from({ length: count - 1 }, (_, i) => [
    text(" "),
    element("sup", {}, [element("a", { href: `#fnref${n}-${i + 2}` }, [text(String(i + 2))])]),
  ]);
  return [
    text("\u00a0"),
    element("a", { href: `#fnref${n}` }, [text("↩\u00a0"), element("sup", {}, [text("1")])]),
    ...rest.flat(),
  ];
}

/**
 * The number on the page of each `bibliography` entry among its `footnotes`, by the entry's own.
 *
 * Rustdoc numbers footnotes in the order it meets them, and keeps no label, so an entry is found by
 * its text. The page's footnotes include every definition in its source, cited or not.
 */
function pageNumbers(
  footnotes: ReadonlyMap<string, HtmlNode>,
  bibliography: Bibliography,
): Map<string, string> {
  const byText = new Map(
    [...footnotes].map(([id, item]) => [
      comparable(withoutBackrefs(item).map(textOf).join("")),
      id.replace(/^fn/, ""),
    ]),
  );
  return new Map(
    [...bibliography].flatMap(([entry, definition]) => {
      const html = marked.parseInline(definition, { async: false });
      const number = byText.get(comparable(textOf(fromHtml(html, { fragment: true }))));
      return number === undefined ? [] : [[entry, number] as const];
    }),
  );
}

/**
 * What's wrong with the manifest on its own: an id or slug listed twice, an orphaned slug, or a
 * chapter without an author or the date of its last revision.
 */
function manifestErrors({ omit, chapters }: ReferenceManifest): string[] {
  const repeated = (values: string[]) => values.filter((value, i) => values.indexOf(value) !== i);
  const slugs = chapters.map(({ slug }) => slug);
  return [
    ...repeated([...chapters.map(({ id }) => id), ...omit]).map((id) => `#${id} is listed twice`),
    ...repeated(slugs).map((slug) => `The slug ${slug} is listed twice`),
    ...slugs
      .filter((slug) => slug.includes("/") && !slugs.includes(path.posix.dirname(slug)))
      .map((slug) => `${slug} nests under ${path.posix.dirname(slug)}, which isn't a chapter`),
    ...chapters.filter(({ author }) => !author).map(({ slug }) => `${slug} has no author`),
    ...chapters
      .filter(({ updated }) => !DATE.test(updated))
      .map(({ slug }) => `${slug} has no "updated" date, as YYYY-MM-DD`),
  ];
}

/** Throw `errors`, naming the page they're about. */
function fail(page: string, errors: string[]): never {
  const list = errors.map((error) => `  - ${error}`).join("\n");
  throw new Error(`Can't cut the Reference from ${page}:\n${list}`);
}

/**
 * Cut the top-level `nodes` of rendered page `page`, which cite `footnotes`, into the chapters
 * `manifest` lists, sending a link to a built-in entry's section, as `entryUrls` lists them, to the
 * app's page for it, finding what an app-only comment cites in `bibliography`, and checking each
 * image on the site with `hasPublicFile`. Also returns the API links the chapters keep, whose
 * fragments rustdoc doesn't check.
 */
export function buildReference(
  manifest: ReferenceManifest,
  page: string,
  nodes: HtmlNode[],
  footnotes: ReadonlyMap<string, HtmlNode>,
  entryUrls: EntryUrls = new Map(),
  bibliography: Bibliography = new Map(),
  hasPublicFile: (src: string) => boolean = inAppPublic,
): { reference: Reference; apiLinks: RenderedLink[] } {
  const errors = manifestErrors(manifest);
  const listed = new Map(manifest.chapters.map((chapter) => [chapter.id, chapter]));
  /** Whether `node` is a heading the manifest lists or omits, which starts a section. */
  const starts = (node: HtmlNode) => {
    const id = idOf(node) ?? "";
    return headingLevel(node) !== undefined && (listed.has(id) || manifest.omit.includes(id));
  };

  for (const node of nodes) {
    if (node.tagName === "h2" && !starts(node)) {
      errors.push(`The h2 #${idOf(node)} is neither listed nor omitted`);
    }
  }
  const first = nodes.find(({ type }) => type === "element");
  if (first !== undefined && !starts(first)) {
    errors.push("The page has content before its first listed or omitted heading");
  }
  const sections = splitSections(nodes, starts);
  const found = sections.map(({ heading }) => idOf(heading) ?? "");
  for (const id of [...listed.keys(), ...manifest.omit]) {
    if (!found.includes(id)) errors.push(`The listed heading #${id} isn't on the page`);
  }
  const order = found.filter((id) => listed.has(id));
  if (order.length === listed.size && order.some((id, i) => id !== manifest.chapters[i].id)) {
    errors.push(`The chapters are listed out of page order, which is ${order.join(", ")}`);
  }
  if (errors.length > 0) fail(page, errors);

  const chapters = sections.flatMap((section) => {
    const chapter = listed.get(idOf(section.heading) ?? "");
    const level = headingLevel(section.heading);
    return chapter === undefined || level === undefined ? [] : [{ ...section, chapter, level }];
  });

  // Every id a chapter defines, other than footnotes', is an anchor it owns
  const owners = new Map<string, ManifestChapter>();
  const anchors: Record<string, string> = {};
  for (const { heading, nodes: content, chapter } of chapters) {
    const route = `${manifest.root}/${chapter.slug}`;
    for (const id of idsIn([heading, ...content]).filter((id) => !FOOTNOTE_ID.test(id))) {
      const owner = owners.get(id);
      if (owner !== undefined) {
        const twice = owner === chapter ? "twice in" : `in both ${owner.slug} and`;
        errors.push(`#${id} is defined ${twice} ${chapter.slug}`);
        continue;
      }
      owners.set(id, chapter);
      anchors[id] = id === chapter.id ? route : `${route}#${id}`;
    }
  }

  const entryNumbers = pageNumbers(footnotes, bibliography);
  const apiLinks: RenderedLink[] = [];
  const built = chapters.map(({ heading, title, nodes: content, chapter, level }) => {
    const shift = level - 1;
    /** The footnotes it cites, by page number: each one's number in the chapter, and citations. */
    const cited = new Map<string, { n: number; count: number }>();

    const cite = (number: string): HtmlNode => {
      if (!footnotes.has(`fn${number}`)) {
        errors.push(`${chapter.slug} cites footnote ${number}, which has no definition`);
      }
      const footnote = cited.get(number) ?? { n: cited.size + 1, count: 0 };
      footnote.count += 1;
      cited.set(number, footnote);
      const { n, count } = footnote;
      const id = count === 1 ? `fnref${n}` : `fnref${n}-${count}`;
      return element("sup", { id }, [element("a", { href: `#fn${n}` }, [text(String(n))])]);
    };

    /** The text `value` of an app-only comment, each `[^34]` in it a citation. */
    const citeEntries = (value: string): HtmlNode[] =>
      value.split(CITATION).flatMap((part, i) => {
        if (i % 2 === 0) return part === "" ? [] : [text(part)]; // Between two labels
        const number = entryNumbers.get(part);
        if (number !== undefined) return [cite(number)];
        const why = bibliography.has(part)
          ? `which the docs page lacks; include docs/references/index/${part}.md in src/docs.rs`
          : "which isn't in the bibliography";
        errors.push(`${chapter.slug} cites [^${part}] in an app-only comment, ${why}`);
        return [];
      });

    const relink = (properties: Record<string, unknown>, node: HtmlNode) => {
      const href = String(properties.href);
      if (/^[a-z][a-z\d+.-]*:/i.test(href)) return; // Another site's
      const url = siteUrl(page, href);
      const [target, fragment] = url.split("#");
      const entry = entryUrls.get(url);
      if (entry !== undefined) {
        properties.href = entry;
        delete properties.title; // Only names the data page's module, which the link leaves
        return;
      }
      if (target !== `${SITE_ROOT}/${page}`) {
        // Another rustdoc page, such as an API item's, keeping the title that names the item
        properties.href = url;
        if (properties.title !== undefined) apiLinks.push({ text: textOf(node), url });
        return;
      }
      delete properties.title; // Only names this page's module, `sci_cream::docs`
      if (fragment === undefined) {
        properties.href = manifest.root;
        return;
      }
      const owner = owners.get(fragment);
      if (owner === undefined) {
        errors.push(`${chapter.slug} links to #${fragment}, which no chapter owns`);
      } else {
        properties.href = owner === chapter ? `#${fragment}` : anchors[fragment];
      }
    };

    /**
     * Point image `properties` on the site at the app's copy, which must exist. A root-relative
     * `src` is allowed only where an app-only comment `revealed` it, as docs.rs can't load it.
     */
    const rehost = (properties: Record<string, unknown>, revealed: boolean) => {
      const src = typeof properties.src === "string" ? properties.src : "";
      const onSite = src.startsWith(`${SITE_ORIGIN}/`);
      if (!onSite && ABSOLUTE_URL.test(src)) return; // Another site's, or a `data:` URI
      if (!onSite && !(revealed && src.startsWith("/"))) {
        errors.push(
          `${chapter.slug} shows "${src}", which docs.rs can't load; use ${SITE_ORIGIN}/…`,
        );
        return;
      }
      const local = onSite ? src.slice(SITE_ORIGIN.length) : src;
      properties.src = local;
      if (!hasPublicFile(local)) {
        errors.push(`${chapter.slug} shows ${local}, which isn't in the app's public/`);
      }
    };

    /** The HTML an app-only `comment` holds, as the Reference shows it. */
    const reveal = (comment: HtmlNode): HtmlNode[] => {
      const value = comment.value ?? "";
      if (!APP_ONLY.test(value)) return [];
      const html = value.replace(APP_ONLY, "").trim();
      const nodes = (fromHtml(html, { fragment: true }).children ?? []) as HtmlNode[];
      if (!nodes.some(({ type }) => type === "element")) {
        errors.push(`${chapter.slug} has an app-only comment that holds no HTML element`);
      }
      return nodes.flatMap((child) => rewrite(child, true));
    };

    /** `node` as the Reference shows it; `revealed` is whether an app-only comment held it. */
    const rewrite = (node: HtmlNode, revealed = false): HtmlNode[] => {
      if (node.type === "comment") return revealed ? [] : reveal(node);
      if (node.type === "text" && revealed) return citeEntries(node.value ?? "");
      if (node.type !== "element") return [node];
      if (classesOf(node).includes("doc-anchor")) return []; // Rustdoc's `§` permalink
      const citation = CITATION_ID.exec(idOf(node) ?? "");
      if (node.tagName === "sup" && citation) return [cite(citation[1])];
      const properties = { ...node.properties };
      if (node.tagName === "a" && properties.href !== undefined) relink(properties, node);
      if (node.tagName === "img") rehost(properties, revealed);
      const level = headingLevel(node);
      const tagName = level === undefined ? node.tagName : `h${level - shift}`;
      const children = (node.children ?? []).flatMap((child) => rewrite(child, revealed));
      return [{ ...node, tagName, properties, children }];
    };

    const html = [heading, ...content].flatMap((node) => rewrite(node));
    const items = [...cited].flatMap(([number, { n, count }]) => {
      const item = footnotes.get(`fn${number}`);
      if (item === undefined) return []; // Reported where it's cited
      const children = withoutBackrefs(item).flatMap((node) => rewrite(node));
      const last = children.map(({ tagName }) => tagName).lastIndexOf("p");
      if (last === -1) {
        errors.push(`Footnote ${number} has no paragraph for its backrefs`);
        return [];
      }
      const end = children[last];
      const ends = [...(end.children ?? []), ...backrefs(n, count)];
      children[last] = { ...end, children: ends };
      return [element("li", { id: `fn${n}` }, children)];
    });
    if (items.length > 0) {
      const list = [element("hr", {}, []), element("ol", {}, items)];
      html.push(element("div", { className: ["footnotes"] }, list));
    }
    const tree = { type: "root", children: html } as unknown as Parameters<typeof toHtml>[0];
    const { slug, author, updated, description } = chapter;
    return { slug, title, author, updated, description, html: toHtml(tree) };
  });

  if (errors.length > 0) fail(page, errors);
  return { reference: { root: manifest.root, chapters: built, anchors }, apiLinks };
}

/** The manifest, from `docs/_chapters.json`. */
export function readManifest(): ReferenceManifest {
  return JSON.parse(fs.readFileSync(MANIFEST_FILE, "utf8")) as ReferenceManifest;
}

/**
 * Where `url`, a site URL as {@link siteUrl} gives it, goes once the docs page is the Reference: a
 * link into that page goes to the route of the chapter owning its anchor, or without an anchor to
 * the root. Any other URL stays as it is, and an anchor no chapter owns is an error.
 */
export function referenceUrl(url: string, { root, anchors }: Omit<Reference, "chapters">): string {
  const [target, fragment] = url.split("#");
  if (target !== `${SITE_ROOT}/${REFERENCE_PAGE}`) return url;
  if (fragment === undefined) return root;
  const anchor = anchors[fragment];
  if (anchor === undefined) {
    throw new Error(`No chapter of the Reference owns the anchor of ${url}`);
  }
  return anchor;
}

/**
 * The anchors on the docs page that `urls`, site URLs as {@link siteUrl} gives them, link to but
 * no chapter owns, as `anchors` lists those it does.
 */
export function unownedAnchors(urls: string[], anchors: Reference["anchors"]): string[] {
  return urls.flatMap((url) => {
    const [target, fragment] = url.split("#");
    if (target !== `${SITE_ROOT}/${REFERENCE_PAGE}` || fragment === undefined) return [];
    return anchors[fragment] === undefined ? [fragment] : [];
  });
}

/**
 * Whether `url`, a site URL as {@link siteUrl} gives it, is to a section of a data page, other than
 * a footnote, whose backreferences to uncited definitions rustdoc leaves dangling.
 */
function intoDataPage(url: string): boolean {
  const [target, fragment] = url.split("#");
  return (
    !!fragment &&
    !FOOTNOTE_ID.test(fragment) &&
    Object.values(DATA_PAGES).some((page) => target === `${SITE_ROOT}/${page}`)
  );
}

/**
 * {@link buildReference} from the crate's rendered docs, checking its API links' fragments too,
 * and that a chapter owns each anchor the other pages link to, so a link from an API item into
 * the docs has a chapter to go to, and that each link into a data page's section, which sends a
 * reader to a built-in entry, names one that exists. Rustdoc checks the module a link names, not
 * its fragment.
 */
export function readReference(): Reference {
  const { reference, apiLinks } = buildReference(
    readManifest(),
    REFERENCE_PAGE,
    readDocblock(REFERENCE_PAGE, { comments: true }),
    readFootnotes(REFERENCE_PAGE),
    readEntryUrls(),
    readBibliography(),
  );
  const broken = brokenAnchors(apiLinks).map(({ url }) => `No anchor for ${url}`);
  const pages = renderedPages();
  const unowned = pages
    .filter((page) => page !== REFERENCE_PAGE)
    .flatMap((page) =>
      unownedAnchors(readLinkUrls(page), reference.anchors).map(
        (id) => `${page} links to #${id}, which no chapter owns`,
      ),
    );
  const dangling = pages.flatMap((page) =>
    brokenAnchors(
      readLinkUrls(page)
        .filter(intoDataPage)
        .map((url) => ({ text: "", url })),
    ).map(({ url }) => `${page} links to ${url}, which has no such section`),
  );
  const errors = [...broken, ...unowned, ...dangling];
  if (errors.length > 0) fail(REFERENCE_PAGE, errors);
  return reference;
}
