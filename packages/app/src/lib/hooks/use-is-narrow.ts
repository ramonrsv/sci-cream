"use client";

import { MD_MEDIA_QUERY } from "@/lib/styles/sizes";
import { useMediaQuery } from "./use-media-query";

/**
 * Whether the viewport is narrower than Tailwind's `md` breakpoint.
 *
 * Complement of the `md:` query; drives width-sensitive layout choices (drawer overlay, compact
 * header margin); peek interaction keys on `useCanHover`. SSR/test-safe: `true` (mobile-first).
 */
export function useIsNarrow(): boolean {
  return !useMediaQuery(MD_MEDIA_QUERY);
}
