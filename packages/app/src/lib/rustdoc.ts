/**
 * The crate's API docs, as rustdoc renders them: files served from `/rustdoc-files/`, each shown in
 * the app's frame at the same path under `/rustdoc/`, the public URL.
 *
 * Free of `fs`, so client components can import it; reading the pages from disk, at build, lives
 * in `rustdoc-pages.ts`.
 */

/** Where the app shows a rustdoc page, in its frame. */
export const RUSTDOC_ROUTE = "/rustdoc/";

/** Where rustdoc's pages are served as files, for the frame, from `copy-rustdoc.sh`'s copy. */
export const RUSTDOC_FILES = "/rustdoc-files/";

/** The file the frame loads for the page at `path`, its segments under `/rustdoc/`. */
export function rustdocFileUrl(path: readonly string[]): string {
  return `${RUSTDOC_FILES}${path.map(encodeURIComponent).join("/")}`;
}

/** The route showing the file at `location`, hash and all, or `undefined` for any other URL. */
export function rustdocRouteOf({ pathname, hash }: { pathname: string; hash: string }) {
  if (!pathname.startsWith(RUSTDOC_FILES)) return undefined;
  return `${RUSTDOC_ROUTE}${pathname.slice(RUSTDOC_FILES.length)}${hash}`;
}
