/** The site as a whole: where it is served from, and how it names and describes itself. */

/** The production origin, which canonical and Open Graph URLs resolve against. */
export const SITE_URL = "https://www.sci-cream.ca";

/** An absolute URL on the site, where a relative one won't do: sitemaps and structured data. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path}`;
}

/** The site's name, which every other page's title ends with. */
export const SITE_NAME = "Sci-Cream";

/** The home page's title, and the fallback for any page without one of its own. */
export const SITE_TITLE = `${SITE_NAME} | Ice Cream Calculator & Science`;

/** The home page's description, and the fallback for any page without one of its own. */
export const SITE_DESCRIPTION =
  "Ice cream recipe software: auto-balance mixes, predict sweetness and texture, compare and " +
  "share recipes, plus science docs and an open-source library.";

/**
 * The link-preview image every page shares, drawn by `app/opengraph-image.tsx` at its route.
 * Bump `v` whenever the image changes, logo and font included, so preview caches fetch it anew.
 */
export const OG_IMAGE = {
  url: "/opengraph-image?v=1",
  width: 1200,
  height: 630,
  alt: 'The Sci-Cream logo over the headline "The ice cream calculator that shows you the science"',
};
