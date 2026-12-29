import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { CommentSubjectType } from "@/lib/comments/subject";
import { docsHref } from "@/lib/docs";
import { getDocsNav } from "@/lib/docs-nav";
import { getMarkdownPage, getMarkdownSlugs } from "@/lib/markdown";
import { markdownPageMetadata } from "@/lib/metadata";
import { docsBreadcrumbJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/app/_elements/json-ld";
import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { CommentThread } from "@/app/_components/comment-thread";

interface Props {
  params: Promise<{ slug: string[] }>;
}

/** Every docs route is prerendered from a file, so an unlisted slug is a 404, not a render. */
export const dynamicParams = false;

/** Returns all valid slugs for static generation, one path segment per array entry. */
export function generateStaticParams() {
  return getMarkdownSlugs("docs").map((slug) => ({ slug: slug.split("/") }));
}

/** Generates page metadata from the markdown frontmatter; a missing page has `{}`. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const key = slug.join("/");
  let page;
  try {
    page = await getMarkdownPage("docs", key);
  } catch {
    return {};
  }
  return markdownPageMetadata("docs", page, docsHref(key));
}

/** Renders `content/docs/{slug}.md`. */
export default async function DocsSlugPage({ params }: Props) {
  const { slug } = await params;
  const key = slug.join("/");
  let page;
  try {
    page = await getMarkdownPage("docs", key);
  } catch {
    notFound();
  }
  return (
    <>
      <JsonLd data={docsBreadcrumbJsonLd(await getDocsNav(), key)} />
      <MarkdownArticle html={page.contentHtml!} />
      <CommentThread subject={{ type: CommentSubjectType.Docs, key }} />
    </>
  );
}
