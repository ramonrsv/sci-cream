/**
 * The crate's API docs, as rustdoc renders them: files served from `/rustdoc-files/`, each shown in
 * the app's frame at the same path under `/rustdoc/`, the public URL.
 *
 * Free of `fs`, so client components can import it; reading the pages from disk, at build, lives
 * in `rustdoc-pages.ts`.
 */

import { referenceAnchorUrl } from "@workspace/sci-cream";

/** Where the app shows a rustdoc page, in its frame. */
export const RUSTDOC_ROUTE = "/rustdoc/";

/** Where rustdoc's pages are served as files, for the frame, from `copy-rustdoc.sh`'s copy. */
export const RUSTDOC_FILES = "/rustdoc-files/";

/** Rustdoc's page for the crate's `docs` module, which the Reference's chapters are cut from. */
export const RUSTDOC_DOCS_PAGE = `${RUSTDOC_FILES}sci_cream/docs/index.html`;

/** The file the frame shows for the route at `pathname`, under `/rustdoc/`. */
export function rustdocFileOf(pathname: string): string {
  if (!pathname.startsWith(RUSTDOC_ROUTE)) {
    throw new Error(`Not a route of the API docs: ${pathname}`);
  }
  return `${RUSTDOC_FILES}${pathname.slice(RUSTDOC_ROUTE.length)}`;
}

/** The route showing the file at `location`, hash and all, or `undefined` for any other URL. */
export function rustdocRouteOf({ pathname, hash }: { pathname: string; hash: string }) {
  if (!pathname.startsWith(RUSTDOC_FILES)) return undefined;
  return `${RUSTDOC_ROUTE}${pathname.slice(RUSTDOC_FILES.length)}${hash}`;
}

/**
 * The Reference's URL for a doc comment's link to a section of rustdoc's `docs` page, the chapter
 * owning its anchor, or `undefined` for any other link: the page itself is the `docs` module's,
 * which its own modules link up to. Throws for an anchor no chapter owns, which `gen:reference`
 * fails a build on; rustdoc's own anchors on the page, as `#modules`, are no doc comment's.
 */
export function referenceUrlOf({ pathname, hash }: { pathname: string; hash: string }) {
  if (pathname !== RUSTDOC_DOCS_PAGE || hash === "") return undefined;
  const id = hash.slice(1);
  const url = referenceAnchorUrl(id);
  if (url === undefined) throw new Error(`No chapter of the Reference owns the anchor #${id}`);
  return url;
}
