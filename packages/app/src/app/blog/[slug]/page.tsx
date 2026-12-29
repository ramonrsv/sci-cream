import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { getPostAuthor } from "@/lib/blog";
import { CommentSubjectType } from "@/lib/comments/subject";
import { getMarkdownPage, getMarkdownSlugs } from "@/lib/markdown";
import { blogPostMetadata } from "@/lib/metadata";
import { blogPostingJsonLd } from "@/lib/structured-data";
import { Byline } from "@/app/_elements/byline";
import { JsonLd } from "@/app/_elements/json-ld";
import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { CommentThread } from "@/app/_components/comment-thread";

interface Props {
  params: Promise<{ slug: string }>;
}

/** Returns all valid slugs for static generation. */
export function generateStaticParams() {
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
  return blogPostMetadata(page, getPostAuthor(page), `/blog/${slug}`);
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
  const { title, description, date, updated } = page.frontmatter;
  const author = getPostAuthor(page);
  const path = `/blog/${slug}`;
  return (
    <div className="blog-post">
      <JsonLd data={blogPostingJsonLd({ title, description, date, updated, author, path })} />
      <Byline author={author} date={date} updated={updated} />
      <MarkdownArticle html={page.contentHtml!} />
      <CommentThread subject={{ type: CommentSubjectType.Blog, key: slug }} />
    </div>
  );
}
