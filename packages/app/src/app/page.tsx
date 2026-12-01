import type { Metadata } from "next";

import { HomeBlog } from "@/app/_components/home-blog";
import { HomeDirectory } from "@/app/_components/home-directory";
import { HomeFooter } from "@/app/_components/home-footer";
import { HomeHero } from "@/app/_components/home-hero";
import { JsonLd } from "@/app/_elements/json-ld";
import { getDocsNav } from "@/lib/docs-nav";
import { getLatestReleases } from "@/lib/home";
import { getMarkdownSummaries } from "@/lib/markdown";
import { pageMetadata } from "@/lib/metadata";
import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { websiteJsonLd } from "@/lib/structured-data";

/** How many of the newest blog posts the home page lists. */
const LATEST_POST_COUNT = 3;

/**
 * The site's title and description, which describe the site as a whole. The root layout's title
 * template doesn't apply to a page in its own segment, so the title stands as is.
 */
export const metadata: Metadata = pageMetadata({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
});

/**
 * Home page: what Sci-Cream is, the way into each part of the site, what's new on the blog, and
 * a footer on the project behind it. The blog section is left out while there are no posts.
 *
 * Static, so its counts and releases are read once, at build time.
 */
export default async function HomePage() {
  const docsNav = await getDocsNav();
  const posts = getMarkdownSummaries("blog").slice(0, LATEST_POST_COUNT);
  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <div className="page-gutters mx-auto flex max-w-6xl flex-col gap-16 py-8 sm:py-14">
        <HomeHero />
        <HomeDirectory data={getEmbeddedDataSummary()} docsNav={docsNav} />
        {posts.length > 0 && <HomeBlog posts={posts} />}
      </div>
      <HomeFooter releases={getLatestReleases()} />
    </>
  );
}
