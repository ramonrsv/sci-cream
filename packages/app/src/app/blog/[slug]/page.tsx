import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { getMarkdownPage, getMarkdownSlugs } from "@/lib/markdown";
import { pageMetadata } from "@/lib/metadata";
import { verifyDefined } from "@/lib/util";
import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { CommentThread } from "@/app/_components/comment-thread";

interface Props {
  params: Promise<{ slug: string }>;
}

/** Returns all valid slugs for static generation. */
export async function generateStaticParams() {
  return getMarkdownSlugs("blog").map((slug) => ({ slug }));
}

/** Generates page metadata from the markdown frontmatter, which must give a description. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  let page;
  try {
    page = await getMarkdownPage("blog", slug);
  } catch {
    return {};
  }
  const { title, description } = page.frontmatter;
  verifyDefined(description, `content/blog/${slug}.md has no description`);
  return pageMetadata({ title, description, path: `/blog/${slug}` });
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
  return (
    <div className="blog-post">
      {page.frontmatter.date && (
        <time className="text-txt-sec mb-2 block text-sm">{page.frontmatter.date}</time>
      )}
      <MarkdownArticle page={page} />
      <CommentThread subject={{ type: "blog", key: slug }} />
    </div>
  );
}
