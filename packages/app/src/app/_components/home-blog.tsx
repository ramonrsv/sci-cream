import Link from "next/link";

import type { MarkdownPage } from "@/lib/markdown";
import { NAV_ITEMS } from "@/lib/nav";

/** One post: a block link lit on hover, as a directory entry is, its title first. */
function PostEntry({ post: { slug, frontmatter } }: { post: MarkdownPage }) {
  return (
    <li>
      <Link href={`/blog/${slug}`} className="home-entry flex h-full flex-col gap-1 px-3 py-2.5">
        <span className="text-lg font-semibold tracking-tight">{frontmatter.title}</span>
        {frontmatter.date && (
          <time dateTime={frontmatter.date} className="text-txt-sec text-sm">
            {frontmatter.date}
          </time>
        )}
        {frontmatter.description && <span className="text-txt-sec">{frontmatter.description}</span>}
      </Link>
    </li>
  );
}

/** The newest blog posts, side by side. */
export function HomeBlog({ posts }: { posts: MarkdownPage[] }) {
  return (
    <section aria-labelledby="home-blog" className="-mx-3 flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4 px-3">
        <h2 id="home-blog" className="text-xl font-semibold tracking-tight">
          From the blog
        </h2>
        <Link href={NAV_ITEMS.blog.href} className="home-inline-link text-sm">
          All posts
        </Link>
      </div>
      <ul className="grid gap-2 md:grid-cols-3">
        {posts.map((post) => (
          <PostEntry key={post.slug} post={post} />
        ))}
      </ul>
    </section>
  );
}
