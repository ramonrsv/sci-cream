/**
 * Which of an article's images `next/image` serves, shared between the build, which sizes them
 * (`rehypeImageSizes` in `lib/markdown.ts`), and the article, which renders them
 * (`MarkdownArticle`).
 */

import { isGuideScreenshotSrc } from "@/lib/guide-screenshots";

/** A root-relative PNG, JPEG or WebP, with no query or fragment, which `next/image` refuses. */
const RASTER_SRC = /^\/(?!\/)[^?#]+\.(?:png|jpe?g|webp)$/i;

/**
 * Whether `src` names an image `next/image` resizes and re-encodes: a PNG, JPEG, or WebP the app
 * serves. An SVG or GIF it would serve as is, another site's needs its host allowed, and a guide
 * shot keeps its captured pixels, so its interface text stays sharp.
 */
export function isOptimizedImageSrc(src: string): boolean {
  return RASTER_SRC.test(src) && !isGuideScreenshotSrc(src);
}
