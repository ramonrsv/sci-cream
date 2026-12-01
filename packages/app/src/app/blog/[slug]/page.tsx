import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { getMarkdownPage, getMarkdownSlugs } from "@/lib/markdown";
import { markdownPageMetadata } from "@/lib/metadata";
import { blogPostingJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/app/_elements/json-ld";
import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { CommentThread } from "@/app/_components/comment-thread";

interface Props {
  params: Promise<{ slug: string }>;
}

/** Returns all valid slugs for static generation. */
export async function generateStaticParams() {
  return getMarkdownSlugs("blog").map((slug) => ({ slug }));
}

/** Generates page metadata from the markdown frontmatter; a missing post has `{}`. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  let page;
  try {
    page = await getMarkdownPage("blog", slug);
  } catch {
    return {};
  }
  return markdownPageMetadata("blog", page, `/blog/${slug}`);
}

/** Renders a single blog post from `content/blog/{slug}.md`. */
export default async function BlogSlugPage({ params }: Props) {
  const { slug } = await params;
  let page;
  try {
    page = await getMarkdownPage("blog", slug);
  } catch {
    notFound();
  }
  const { title, description, date } = page.frontmatter;
  return (
    <div className="blog-post">
      <JsonLd data={blogPostingJsonLd({ title, description, date, path: `/blog/${slug}` })} />
      {date && <time className="text-txt-sec mb-2 block text-sm">{date}</time>}
      <MarkdownArticle page={page} />
      <CommentThread subject={{ type: "blog", key: slug }} />
    </div>
  );
}
