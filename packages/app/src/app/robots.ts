import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/**
 * Crawlers may fetch every page but the API's, so they read each `noindex`: a disallowed page's
 * is never seen, and its URL can still be indexed from links to it.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/api/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
