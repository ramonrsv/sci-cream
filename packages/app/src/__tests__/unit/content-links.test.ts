import fs from "fs";
import path from "path";

import { describe, it, expect } from "vitest";

import { isReferenceLink, resolveReferenceLink } from "@/__tests__/unit/reference";
import { resolveRustdocLink } from "@/__tests__/unit/rustdoc";
import {
  GUIDE_SCREENSHOTS_SRC,
  GUIDE_THEMES,
  guideScreenshotTheme,
  guideScreenshotVariant,
  isGuideScreenshotSrc,
} from "@/lib/guide-screenshots";
import { getMarkdownPage, getMarkdownSlugs } from "@/lib/markdown";

// ---------------------------------------------------------------------------
// Internal content links
//
// Reads the real `content/docs` and `content/blog` files and resolves every link they author
// against what the app actually serves: a markdown slug, a public asset, a route directory, a page
// of the hosted rustdoc, or one of the Reference's. Fragments resolve against the ids the target
// renders, so a section rename breaks the links pointing at it. External `http(s)` links are out
// of scope — checking them needs network.
// ---------------------------------------------------------------------------

const CONTENT_ROOT = path.join(process.cwd(), "content");
const PUBLIC_ROOT = path.join(process.cwd(), "public");
const APP_ROOT = path.join(process.cwd(), "src", "app");

/**
 * Root-relative targets a file links to, from markdown `](/…)` and `[label]: /…` definitions, and
 * from raw HTML attributes.
 */
function internalLinks(section: string, slug: string): string[] {
  const source = fs.readFileSync(path.join(CONTENT_ROOT, section, `${slug}.md`), "utf8");
  return [
    ...[...source.matchAll(/\]\((\/[^)\s]*)\)/g)].map((match) => match[1]),
    ...[...source.matchAll(/^ {0,3}\[[^\]]+\]:\s*(\/\S*)/gm)].map((match) => match[1]),
    ...[...source.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((match) => match[1]),
  ];
}

/** Ids a route renders; each page is served alone, so its headings are the only tagged elements. */
async function routeIds(section: string, slug: string): Promise<Set<string>> {
  const { contentHtml } = await getMarkdownPage(section, slug);
  const ids = new Set<string>();
  for (const match of (contentHtml ?? "").matchAll(/id="([^"]+)"/g)) ids.add(match[1]);
  return ids;
}

/** Top-level route segments the app serves; `_`-prefixed directories are not routes. */
function appRoutes(): Set<string> {
  const entries = fs.readdirSync(APP_ROOT, { withFileTypes: true });
  return new Set(
    entries.filter((e) => e.isDirectory() && !e.name.startsWith("_")).map((e) => e.name),
  );
}

interface Content {
  docsIds: Map<string, Set<string>>;
  blogIds: Map<string, Set<string>>;
  routes: Set<string>;
}

/** Render every route once, so each link resolves against a prepared id set. */
async function readContent(): Promise<Content> {
  const docsIds = new Map<string, Set<string>>();
  for (const slug of getMarkdownSlugs("docs")) docsIds.set(slug, await routeIds("docs", slug));

  const blogIds = new Map<string, Set<string>>();
  for (const slug of getMarkdownSlugs("blog")) blogIds.set(slug, await routeIds("blog", slug));

  return { docsIds, blogIds, routes: appRoutes() };
}

/**
 * Why `link` does not resolve, or `undefined` when it does.
 *
 * A link to a route whose ids this test cannot know — anything outside `docs`, `blog`, and
 * `rustdoc` — is checked as far as its top-level segment, and its fragment is left alone.
 */
function resolveLink(link: string, content: Content): string | undefined {
  const [pathname, fragment] = link.split("#");
  const [, segment, ...rest] = pathname.split("/");
  const slug = rest.join("/");

  if (segment === "rustdoc") return resolveRustdocLink(link);
  // Served from the crate's chapters rather than `content/docs`
  if (isReferenceLink(link)) return resolveReferenceLink(link);

  // A guide shot is named without its theme, and served as its capture in the reader's theme
  if (isGuideScreenshotSrc(pathname)) return resolveGuideScreenshot(pathname);

  // Any link naming a real file under `public/` is an asset, wherever in that tree it sits —
  // `/images/…` and `/icons/…`, but also the marks served from the root, such as `/logo.svg`.
  if (fs.existsSync(path.join(PUBLIC_ROOT, pathname))) return undefined;
  if (segment === "images" || segment === "icons") return "no such file under public/";

  // `/docs` and `/blog` are generated index routes, checked as routes rather than as pages
  let ids: Set<string> | undefined;
  if (segment === "docs" && slug !== "") {
    ids = content.docsIds.get(slug);
    if (ids === undefined) return "no such page in content/docs";
  } else if (segment === "blog" && slug !== "") {
    ids = content.blogIds.get(slug);
    if (ids === undefined) return "no such post in content/blog";
  } else if (!content.routes.has(segment)) {
    return "no such route in src/app";
  }

  if (fragment === undefined || ids === undefined) return undefined;
  return ids.has(fragment) ? undefined : "no element with that id on the target route";
}

/**
 * Why a link to a guide shot is broken, or `undefined` when it isn't.
 *
 * A page names a shot as `x.png`, a file that never exists: it is served as `x.light.png` or
 * `x.dark.png`, so both must. A link to one of those directly is broken, as the page picks it.
 */
function resolveGuideScreenshot(src: string): string | undefined {
  if (guideScreenshotTheme(src) !== undefined) return "names a capture, not the shot";
  const missing = GUIDE_THEMES.filter(
    (theme) => !fs.existsSync(path.join(PUBLIC_ROOT, guideScreenshotVariant(src, theme))),
  );
  return missing.length === 0 ? undefined : `no ${missing.join(" or ")} capture`;
}

/** Every link the content authors, in `docs` and `blog` alike, as `[section, slug, link]`. */
function allInternalLinks(): [string, string, string][] {
  return (["docs", "blog"] as const).flatMap((section) =>
    getMarkdownSlugs(section).flatMap((slug) =>
      internalLinks(section, slug).map((link): [string, string, string] => [section, slug, link]),
    ),
  );
}

/** Every file under the guide's screenshots, as the root-relative `src` it is served at. */
function guideScreenshotFiles(): string[] {
  return fs
    .readdirSync(path.join(PUBLIC_ROOT, GUIDE_SCREENSHOTS_SRC), {
      recursive: true,
      encoding: "utf8",
    })
    .filter((file) => fs.statSync(path.join(PUBLIC_ROOT, GUIDE_SCREENSHOTS_SRC, file)).isFile())
    .map((file) => `${GUIDE_SCREENSHOTS_SRC}${file.replaceAll(path.sep, "/")}`);
}

describe("internal content links", () => {
  it("resolve to a page, asset, or route the app serves", async () => {
    const content = await readContent();

    const broken = allInternalLinks().flatMap(([section, slug, link]) => {
      const problem = resolveLink(link, content);
      return problem === undefined ? [] : [`content/${section}/${slug}.md -> ${link}: ${problem}`];
    });

    expect(broken).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Guide screenshots
//
// `test:guide:update` writes a capture per theme for each shot, but never deletes one whose shot
// is gone. Every file there must be a capture of a shot some page shows, or it is dead weight in
// Git LFS.
// ---------------------------------------------------------------------------

describe("guide screenshots", () => {
  it("are each a theme's capture of a shot some page shows", () => {
    const shown = new Set(allInternalLinks().map(([, , link]) => link));

    const unused = guideScreenshotFiles().filter((file) => {
      const theme = guideScreenshotTheme(file);
      return theme === undefined || !shown.has(`${file.slice(0, -`.${theme}.png`.length)}.png`);
    });

    expect(unused).toEqual([]);
  });
});
