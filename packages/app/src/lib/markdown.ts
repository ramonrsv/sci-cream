import fs from "fs";
import path from "path";

import matter from "gray-matter";
import { fromHtml } from "hast-util-from-html";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import { remarkAlert } from "remark-github-blockquote-alert";
import remarkRehype from "remark-rehype";
import { unified, type PluggableList } from "unified";

import { bibliography, citeBibliography } from "@workspace/sci-cream/bibliography";

import { isOptimizedImageSrc } from "@/lib/article-images";
import { rehypeCitations } from "@/lib/citations";
import { DOCS_SECTION } from "@/lib/docs";
import {
  GUIDE_SCREENSHOT_SCALE,
  GUIDE_THEMES,
  guideScreenshotTheme,
  guideScreenshotVariant,
  isGuideScreenshotSrc,
  type GuideTheme,
} from "@/lib/guide-screenshots";
import { pngSize, rasterSize, type ImageSize } from "@/lib/image-size";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";
import { verify, verifyDefined } from "@/lib/util";

/** Root of the authored content tree; `docs`/`blog` sections live directly beneath it. */
export const CONTENT_ROOT = path.join(process.cwd(), "content");

/** Root a root-relative image `src` resolves against: `/logo.svg` is `public/logo.svg`. */
const PUBLIC_ROOT = path.join(process.cwd(), "public");

export interface Frontmatter {
  title: string;
  description?: string;
  /** A blog post's publication date, `YYYY-MM-DD`. */
  date?: string;
  /** The last substantive revision, `YYYY-MM-DD`, of a Reference chapter or a revised post. */
  updated?: string;
  /** A blog post's or Reference chapter's author, by their key in `content/_authors.json`. */
  author?: string;
  [key: string]: unknown;
}

/** A heading a page renders, addressable on that page's route as `#{id}`. */
export interface MarkdownHeading {
  /** The `id` `rehype-slug` generated from the heading text. */
  id: string;
  /** Heading text, inline markup flattened and the permalink marker excluded. */
  text: string;
  /** Heading level: `1` for `h1` through `6` for `h6`. */
  level: number;
}

export interface MarkdownPage {
  slug: string;
  frontmatter: Frontmatter;
  contentHtml?: string;
  /** Headings in document order; present whenever `contentHtml` is. */
  headings?: MarkdownHeading[];
}

/** A page's body as HTML, and the headings it holds, in document order. */
export interface RenderedContent {
  contentHtml: string;
  headings: MarkdownHeading[];
}

/**
 * Minimal structural view of the hast and mdast nodes this module inspects.
 *
 * The `unist`/`hast` types are not direct dependencies, so these fields are declared locally.
 */
interface ContentNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: ContentNode[];
  /** Text nodes carry their content here; element nodes leave it unset. */
  value?: string;
}

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"];

/** Permalink appended to every heading, styled by `.heading-permalink` in `globals.css`. */
const HEADING_PERMALINK = {
  behavior: "append" as const,
  properties: { className: ["heading-permalink"], ariaLabel: "Permalink to this section" },
  content: { type: "text" as const, value: "#" },
};

/** Apply `visit` to `node` and every descendant, depth-first in document order. */
function walkContentTree(node: ContentNode, visit: (node: ContentNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walkContentTree(child, visit);
}

/** Concatenated text of `node` and its descendants, flattening any inline markup. */
function contentText(node: ContentNode): string {
  let text = "";
  walkContentTree(node, (child) => {
    if (child.type === "text" && typeof child.value === "string") text += child.value;
  });
  return text;
}

/**
 * Rehype plugin collecting every heading into `into`, in document order.
 *
 * Pipeline position is load-bearing: after `rehype-slug`, so ids match the HTML; before
 * `rehype-autolink-headings`, whose appended permalink would otherwise land in the text.
 *
 * `into` is an out-parameter because a unified transformer has no return channel to its caller.
 */
function rehypeCollectHeadings(into: MarkdownHeading[]) {
  return (tree: ContentNode) => {
    walkContentTree(tree, (node) => {
      const level = HEADING_TAGS.indexOf(node.tagName ?? "") + 1;
      const id = node.properties?.id;
      if (level > 0 && typeof id === "string") {
        into.push({ id, text: contentText(node), level });
      }
    });
  };
}

/** A placeholder in a page's prose, `{{name}}`, which {@link remarkPlaceholders} fills in. */
const PLACEHOLDER = /\{\{(\w+)\}\}/g;

/**
 * Remark plugin filling each `{{name}}` in the prose with `values[name]`. A name it lacks is an
 * error, never text left on the page. Code keeps its placeholders, as a code node is not text.
 */
function remarkPlaceholders(values: Record<string, string>) {
  return (tree: ContentNode) => {
    walkContentTree(tree, (node) => {
      if (node.type !== "text" || node.value === undefined) return;
      node.value = node.value.replace(PLACEHOLDER, (_, name: string) => {
        const value = values[name];
        verifyDefined(
          value,
          `Unknown placeholder {{${name}}}, not one of: ${Object.keys(values).join(",")}`,
        );
        return value;
      });
    });
  };
}

/**
 * The values a docs page can name as `{{name}}`: counts of the crate's embedded data, so its prose
 * keeps up as entries are added. Blog posts take none, as each records what was true when written.
 */
function docsPlaceholders(): Record<string, string> {
  const { recipeCount, ingredientCount, nonAliasIngredientCount } = getEmbeddedDataSummary();
  const count = (n: number) => n.toLocaleString("en");
  return {
    recipeCount: count(recipeCount),
    ingredientCount: count(ingredientCount),
    nonAliasIngredientCount: count(nonAliasIngredientCount),
  };
}

/** Attribute a tag opts in with; `<img data-inline …>` is the whole of the marker. */
const INLINE_MARKER = "dataInline";

/** An `src` this plugin can inline: root-relative, and naming an `.svg`. */
const LOCAL_SVG = /^\/(?!\/).*\.svg$/;

/** Drop the file's own comments: they document the carrier, and the page has no use for them. */
function stripComments(node: ContentNode): void {
  if (!node.children) return;
  node.children = node.children.filter((child) => child.type !== "comment");
  node.children.forEach(stripComments);
}

/**
 * The `<svg>` an image node inlines to, or `undefined` where the tag did not ask to be inlined.
 *
 * Opting in is explicit rather than inferred from the `src`, which would sweep up every image that
 * merely looks local; a marked tag naming something unreadable throws rather than passing through.
 * Remaining attributes ride onto the `<svg>` root, and `alt` keeps its HTML meaning.
 */
function inlineSvg(node: ContentNode): ContentNode | undefined {
  if (node.tagName !== "img") return undefined;
  const { src, alt, [INLINE_MARKER]: marker, ...rest } = node.properties ?? {};
  if (marker === undefined) return undefined;
  if (typeof src !== "string" || !LOCAL_SVG.test(src)) {
    throw new Error(`data-inline wants a root-relative .svg src, got: ${String(src)}`);
  }

  const parsed = fromHtml(readSvgFromPublicRoot(src), { fragment: true, space: "svg" });
  const svg = (parsed.children as ContentNode[]).find((child) => child.tagName === "svg");
  if (!svg) throw new Error(`Inlined file has no <svg> root: ${src}`);

  stripComments(svg);
  const label = typeof alt === "string" ? alt : "";
  svg.properties = {
    ...svg.properties,
    ...rest,
    ...(label ? { role: "img", ariaLabel: label } : { ariaHidden: "true" }),
  };
  return svg;
}

/**
 * Rehype plugin splicing the `.svg` an `<img data-inline>` names into the page in place of the tag.
 *
 * An `<img>` renders its source in a separate document, out of reach of `.dark` and the theme
 * tokens; inlined, the mark is ordinary page DOM, so both resolve against the page. Position is
 * load-bearing: before `rehype-raw` a hand-written tag is still one opaque string.
 */
function rehypeInlineSvg() {
  return (tree: ContentNode) => {
    walkContentTree(tree, (node) => {
      if (!node.children) return;
      node.children = node.children.map((child) => inlineSvg(child) ?? child);
    });
  };
}

/**
 * Set to `1` by `pnpm build:guide`, so a build can show guide shots not yet captured, each at
 * {@link UNCAPTURED_SHOT_SIZE}. The `guide` project captures a shot against a build, which can't
 * otherwise show a page that names it, so `pnpm test:guide:new` builds with it, captures, and
 * builds again without it. Every other build refuses an uncaptured shot.
 */
export const ALLOW_UNCAPTURED_SHOTS_ENV = "GUIDE_ALLOW_UNCAPTURED";

/** The size, in device pixels, an uncaptured shot holds its place at under that variable. */
export const UNCAPTURED_SHOT_SIZE: ImageSize = { width: 1280, height: 720 };

/** Whether a missing capture can stand at {@link UNCAPTURED_SHOT_SIZE}, as in `build:guide`. */
const uncapturedShotsAllowed = () => process.env[ALLOW_UNCAPTURED_SHOTS_ENV] === "1";

/** A guide shot capture's size; a missing capture throws, rather than render a broken image. */
function guideScreenshotSize(src: string): ImageSize {
  const filePath = resolvePublicPath(src);
  verify(
    fs.existsSync(filePath),
    `Guide screenshot not captured: ${src}; run \`pnpm test:guide:new\` to capture it`,
  );
  return pngSize(fs.readFileSync(filePath), src);
}

/**
 * The captures of a guide shot that don't exist yet, which only a build allowing them can show:
 * see {@link ALLOW_UNCAPTURED_SHOTS_ENV}. They are named in the build's output.
 */
function allowedUncaptured(captures: string[]): string[] {
  if (!uncapturedShotsAllowed()) return [];
  const missing = captures.filter((capture) => !fs.existsSync(resolvePublicPath(capture)));
  if (missing.length) console.warn(`Guide screenshot not captured yet: ${missing.join(", ")}`);
  return missing;
}

/** Classes showing a capture only under its own theme, which the root's `.dark` class selects. */
const GUIDE_THEME_CLASSES: Record<GuideTheme, string[]> = {
  light: ["dark:hidden"],
  dark: ["hidden", "dark:block"],
};

/**
 * The `<img>` pair a guide shot renders as, a capture per theme; `undefined` for other nodes.
 *
 * Each shows only under its theme, by the `.dark` class rather than `prefers-color-scheme`, which
 * follows the OS where the reader may have picked another theme. Lazy loading keeps the hidden one
 * from downloading. Both are sized in CSS pixels from the files, so the page holds their place.
 */
function guideScreenshotPair(node: ContentNode): ContentNode[] | undefined {
  if (node.tagName !== "img") return undefined;
  const { src, ...rest } = node.properties ?? {};
  if (typeof src !== "string" || !isGuideScreenshotSrc(src)) return undefined;
  verify(
    guideScreenshotTheme(src) === undefined,
    `Name the guide shot without its theme, which the page picks: ${src}`,
  );

  const captures = GUIDE_THEMES.map((theme) => guideScreenshotVariant(src, theme));
  const [size, ...others] = allowedUncaptured(captures).length
    ? [UNCAPTURED_SHOT_SIZE]
    : captures.map(guideScreenshotSize);
  verify(
    others.every((other) => other.width === size.width && other.height === size.height),
    `Guide screenshot's captures differ in size: ${src}`,
  );
  verify(
    size.width % GUIDE_SCREENSHOT_SCALE === 0 && size.height % GUIDE_SCREENSHOT_SCALE === 0,
    `Guide screenshot isn't whole CSS pixels at its capture scale: ${src}`,
  );

  return GUIDE_THEMES.map((theme) => ({
    type: "element",
    tagName: "img",
    properties: {
      src: guideScreenshotVariant(src, theme),
      ...rest,
      width: size.width / GUIDE_SCREENSHOT_SCALE,
      height: size.height / GUIDE_SCREENSHOT_SCALE,
      loading: "lazy",
      decoding: "async",
      className: ["guide-shot", ...GUIDE_THEME_CLASSES[theme]],
    },
    children: [],
  }));
}

/** A tag's `width` or `height`, which must be whole pixels if given. */
function givenPixels(value: unknown, name: string, src: string): number | undefined {
  if (value === undefined) return undefined;
  const pixels = Number(value);
  verify(Number.isInteger(pixels) && pixels > 0, `Give ${src}'s ${name} in whole pixels`);
  return pixels;
}

/**
 * Size an image `next/image` serves (`isOptimizedImageSrc`) as its tag does, else as its file is:
 * the side the tag leaves out keeps the file's aspect ratio. `next/image` needs both sides to hold
 * the image's place, and a missing file throws, rather than render a broken image.
 */
function sizeImage(node: ContentNode): void {
  const { src, width, height } = node.properties ?? {};
  if (node.tagName !== "img" || typeof src !== "string" || !isOptimizedImageSrc(src)) return;

  const filePath = resolvePublicPath(src);
  verify(fs.existsSync(filePath), `Image not found in public/: ${src}`);
  const file = rasterSize(fs.readFileSync(filePath), src);
  const given = {
    width: givenPixels(width, "width", src),
    height: givenPixels(height, "height", src),
  };
  node.properties = {
    ...node.properties,
    width: given.width ?? Math.round(((given.height ?? file.height) * file.width) / file.height),
    height: given.height ?? Math.round(((given.width ?? file.width) * file.height) / file.width),
  };
}

/** Rehype plugin giving each image `next/image` serves its width and height ({@link sizeImage}). */
function rehypeImageSizes() {
  return (tree: ContentNode) => walkContentTree(tree, sizeImage);
}

/** Class of the `<div>` wrapping a guide shot and its legend, to set the two side by side. */
const GUIDE_FIGURE_CLASS = "guide-figure";

/** `nodes` less whitespace-only text, such as the line breaks between block elements. */
const nonBlank = (nodes: ContentNode[] = []) =>
  nodes.filter((node) => node.type !== "text" || node.value?.trim());

/**
 * The `<figure>` a `<div class="guide-figure">` renders as, its legend list the caption;
 * `undefined` for other nodes.
 *
 * The div holds the shot's paragraph, then the list, and anything else throws: a stray block would
 * take a place in the layout, and a wrapper without its blank lines leaves its markdown unparsed.
 */
function guideFigure(node: ContentNode): ContentNode | undefined {
  if (node.tagName !== "div") return undefined;
  const className = node.properties?.className;
  if (!Array.isArray(className) || !className.includes(GUIDE_FIGURE_CLASS)) return undefined;

  const blocks = nonBlank(node.children);
  const [paragraph, legend] = blocks;
  verify(
    blocks.length === 2 && paragraph.tagName === "p" && ["ul", "ol"].includes(legend.tagName ?? ""),
    "A guide figure holds its shot's paragraph, then its legend list, each set off by blank " +
      `lines; found ${blocks.map((block) => block.tagName ?? block.type).join(", ") || "nothing"}`,
  );
  const [image, ...rest] = nonBlank(paragraph.children);
  const src = image?.properties?.src;
  const isShot = image?.tagName === "img" && typeof src === "string" && isGuideScreenshotSrc(src);
  verify(isShot && !rest.length, "A guide figure's paragraph holds only its guide shot");

  const caption = { type: "element", tagName: "figcaption", properties: {}, children: [legend] };
  return { ...node, tagName: "figure", children: [image, caption] };
}

/**
 * Rehype plugin rendering each guide shot an image names as its pair of theme captures, and each
 * guide figure as a `<figure>`.
 */
function rehypeGuideScreenshots() {
  return (tree: ContentNode) => {
    walkContentTree(tree, (node) => {
      if (!node.children) return;
      node.children = node.children.flatMap(
        (child) => guideScreenshotPair(child) ?? [guideFigure(child) ?? child],
      );
    });
  };
}

/**
 * Read a file from the content directory as UTF-8 text.
 *
 * Slugs reach this from the URL, so a path escaping the content root is rejected, not read.
 */
function readFileFromContentRoot(...segments: string[]): string {
  const filePath = path.resolve(CONTENT_ROOT, ...segments);
  if (!filePath.startsWith(CONTENT_ROOT + path.sep)) {
    throw new Error(`Content path escapes the content root: ${segments.join("/")}`);
  }
  return fs.readFileSync(filePath, "utf8");
}

/**
 * The file a root-relative `src` names under `public/`.
 *
 * Authored input, so a path escaping the root is rejected, as in {@link readFileFromContentRoot}.
 */
function resolvePublicPath(src: string): string {
  const filePath = path.resolve(PUBLIC_ROOT, `.${src}`);
  if (!filePath.startsWith(PUBLIC_ROOT + path.sep)) {
    throw new Error(`Image path escapes the public root: ${src}`);
  }
  return filePath;
}

/** Read an SVG named by a root-relative `src`. */
function readSvgFromPublicRoot(src: string): string {
  return fs.readFileSync(resolvePublicPath(src), "utf8");
}

/**
 * Return the slugs of all `.md` files in a content subdirectory, nested ones included.
 *
 * A file in a subdirectory keeps it as a slug segment: `docs/other-resources/science.md` is
 * `other-resources/science`, served at `/docs/other-resources/science`.
 */
export function getMarkdownSlugs(section: string): string[] {
  const dir = path.join(CONTENT_ROOT, section);
  if (!fs.existsSync(dir)) {
    throw new Error(`Content section not found: "${section}" (looked in ${dir})`);
  }
  return fs
    .readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, "").replaceAll(path.sep, "/"));
}

/**
 * Sort an array of MarkdownPage objects by frontmatter `date`, newest first.
 *
 * Pages without a `date` sort after dated ones, stably among themselves.
 */
export function sortMarkdownPages(pages: MarkdownPage[]): MarkdownPage[] {
  return pages.sort((a, b) => (b.frontmatter.date ?? "").localeCompare(a.frontmatter.date ?? ""));
}

/** Filter out pages with `draft: true` in their frontmatter. */
export function filterOutDrafts(pages: MarkdownPage[]): MarkdownPage[] {
  return pages.filter((p) => !p.frontmatter.draft);
}

/** Return page summaries for all pages in `section`, sorted by {@link sortMarkdownPages}. */
export function getMarkdownSummaries(section: string): MarkdownPage[] {
  const summaries = getMarkdownSlugs(section).map((slug) => {
    const { data } = matter(readFileFromContentRoot(section, `${slug}.md`));
    return { slug, frontmatter: data as Frontmatter };
  });

  return sortMarkdownPages(filterOutDrafts(summaries));
}

/** The rehype stage of every page, markdown or HTML, with `headings` collecting its headings. */
function rehypePagePlugins(headings: MarkdownHeading[]): PluggableList {
  return [
    rehypeInlineSvg,
    rehypeGuideScreenshots,
    rehypeImageSizes,
    rehypeCitations,
    rehypeSlug,
    [rehypeCollectHeadings, headings],
    [rehypeAutolinkHeadings, HEADING_PERMALINK],
    [rehypeStringify, { allowDangerousHtml: true }],
  ];
}

/** Render a markdown body to HTML, filling in `placeholders` where given. */
export async function renderMarkdown(
  markdown: string,
  placeholders?: Record<string, string>,
): Promise<RenderedContent> {
  const headings: MarkdownHeading[] = [];
  const processed = await remark()
    .use(remarkGfm)
    .use(remarkAlert)
    .use(placeholders ? [[remarkPlaceholders, placeholders]] : [])
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypePagePlugins(headings))
    .process(markdown);

  return { contentHtml: processed.toString(), headings };
}

/**
 * Render an HTML fragment as a page, through the rehype stage a markdown page runs once it is HTML.
 *
 * `rehype-slug` keeps the ids headings already carry, so links to them still land.
 */
export async function renderHtml(html: string): Promise<RenderedContent> {
  const headings: MarkdownHeading[] = [];
  const processor = unified().use(rehypePagePlugins(headings));
  const tree = await processor.run(fromHtml(html, { fragment: true }));

  return { contentHtml: String(processor.stringify(tree)), headings };
}

/**
 * Read a single markdown file, convert to HTML, and return the result.
 *
 * A page can cite the crate's bibliography by number: `[^34]` renders as a footnote holding entry
 * 34 of `docs/references/`, without the page defining it. A named footnote, such as `[^my-note]`,
 * is ordinary markdown the page defines itself (see `citeBibliography`). A docs page's `{{name}}`
 * placeholders are filled in; see {@link docsPlaceholders}.
 */
export async function getMarkdownPage(section: string, slug: string): Promise<MarkdownPage> {
  const { data, content } = matter(readFileFromContentRoot(section, `${slug}.md`));
  const placeholders = section === DOCS_SECTION ? docsPlaceholders() : undefined;
  const cited = citeBibliography(`${section}/${slug}`, content, bibliography);
  const rendered = await renderMarkdown(cited, placeholders);
  return { slug, frontmatter: data as Frontmatter, ...rendered };
}
