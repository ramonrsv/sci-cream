import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { CommentSubjectType } from "@/lib/comments/subject";
import { docsHref } from "@/lib/docs";
import { getDocsNav } from "@/lib/docs-nav";
import { getChapterAuthor, getReferenceChapterSlugs, getReferencePage } from "@/lib/docs-reference";
import { articleMetadata, pageMetadata } from "@/lib/metadata";
import { articleJsonLd, docsBreadcrumbJsonLd } from "@/lib/structured-data";
import { Byline } from "@/app/_elements/byline";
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

/** Generates page metadata from what the chapter says about itself, as an article's. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getReferencePage(slug.join("/"));
  if (!page) return {};
  const { title, description, updated } = page.frontmatter;
  const metadata = pageMetadata({ title, description, path: docsHref(page.slug) });
  return articleMetadata(metadata, { author: getChapterAuthor(page), updated });
}

/** Renders the Reference's chapter at `slug`. */
export default async function ReferenceChapterPage({ params }: Props) {
  const { slug } = await params;
  const page = await getReferencePage(slug.join("/"));
  if (page === undefined) notFound();

  const { title, description, updated } = page.frontmatter;
  const author = getChapterAuthor(page);
  const path = docsHref(page.slug);
  return (
    <>
      <JsonLd data={docsBreadcrumbJsonLd(await getDocsNav(), page.slug)} />
      <JsonLd data={articleJsonLd({ title, description, updated, author, path })} />
      <Byline author={author} updated={updated} />
      <MarkdownArticle html={page.contentHtml!} />
      <CommentThread subject={{ type: CommentSubjectType.Docs, key: page.slug }} />
    </>
  );
}
