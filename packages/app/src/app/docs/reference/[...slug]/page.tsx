import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { CommentSubjectType } from "@/lib/comments/subject";
import { docsHref } from "@/lib/docs";
import { getDocsNav } from "@/lib/docs-nav";
import { getReferenceChapterSlugs, getReferencePage } from "@/lib/docs-reference";
import { pageMetadata } from "@/lib/metadata";
import { docsBreadcrumbJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/app/_elements/json-ld";
import { MarkdownArticle } from "@/app/_elements/markdown-article";
import { CommentThread } from "@/app/_components/comment-thread";

interface Props {
  params: Promise<{ slug: string[] }>;
}

/** Every chapter is prerendered from the crate's Reference, so an unlisted slug is a 404. */
export const dynamicParams = false;

/** Returns every chapter's slug for static generation, one path segment per array entry. */
export function generateStaticParams() {
  return getReferenceChapterSlugs().map((slug) => ({ slug: slug.split("/") }));
}

/** Generates page metadata from the chapter's title and description. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getReferencePage(slug.join("/"));
  if (!page) return {};
  const { title, description } = page.frontmatter;
  return pageMetadata({ title, description, path: docsHref(page.slug) });
}

/** Renders the Reference's chapter at `slug`. */
export default async function ReferenceChapterPage({ params }: Props) {
  const { slug } = await params;
  const page = await getReferencePage(slug.join("/"));
  if (page === undefined) notFound();

  return (
    <>
      <JsonLd data={docsBreadcrumbJsonLd(await getDocsNav(), page.slug)} />
      <MarkdownArticle html={page.contentHtml!} />
      <CommentThread subject={{ type: CommentSubjectType.Docs, key: page.slug }} />
    </>
  );
}
