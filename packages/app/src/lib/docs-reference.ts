/**
 * The Reference: the crate's `sci_cream::docs`, cut into chapters by its `gen:reference`, served
 * under `/docs/reference` beside the markdown pages of `content/docs`.
 *
 * Server-only: `@workspace/sci-cream/reference` carries every chapter's HTML.
 */

import {
  referenceChapter,
  referenceChapters,
  type ReferenceChapter,
} from "@workspace/sci-cream/reference";

import { getAuthor, type Author } from "@/lib/authors";
import { renderHtml, type Frontmatter, type MarkdownPage } from "@/lib/markdown";

/** Docs slug of the Reference's index, which every chapter's docs slug nests under. */
export const REFERENCE_SLUG = "reference";

/** The index's title and blurb, in place of the frontmatter a markdown page carries. */
export const REFERENCE_FRONTMATTER = {
  title: "Science Reference",
  description:
    "An in-depth reference on ice cream science, citing the literature: sweeteners, dairy, " +
    "freezing point depression, stabilizers, emulsifiers, and cocoa.",
} satisfies Frontmatter;

/** What a chapter's frontmatter always gives, unlike a markdown file's. */
type ChapterFrontmatter = Frontmatter &
  Required<Pick<Frontmatter, "description" | "author" | "updated">>;

/** A chapter of the Reference as a docs page. */
export type ReferencePage = MarkdownPage & { frontmatter: ChapterFrontmatter };

/** A chapter's docs slug, from its slug within the Reference: `reference/sweeteners/sugars`. */
function docsSlug(slug: string): string {
  return `${REFERENCE_SLUG}/${slug}`;
}

/** A chapter as a docs page's summary, under its docs slug. */
function summarizeChapter(chapter: ReferenceChapter): ReferencePage {
  const { slug, title, description, author, updated } = chapter;
  return { slug: docsSlug(slug), frontmatter: { title, description, author, updated } };
}

/** A chapter rendered as a docs page. */
async function renderChapter(chapter: ReferenceChapter): Promise<ReferencePage> {
  return { ...summarizeChapter(chapter), ...(await renderHtml(chapter.html)) };
}

/** The author of `chapter`, whom the authors file must list. */
export function getChapterAuthor({ slug, frontmatter }: ReferencePage): Author {
  return getAuthor(frontmatter.author, `the crate's docs/_chapters.json for ${slug}`);
}

/** Each chapter's slug within the Reference, `sweeteners/sugars`, in table-of-contents order. */
export function getReferenceChapterSlugs(): string[] {
  return referenceChapters.map(({ slug }) => slug);
}

/** Each chapter's docs slug, which its comment thread is keyed on. */
export function getReferenceDocsSlugs(): string[] {
  return referenceChapters.map(({ slug }) => docsSlug(slug));
}

/** Each chapter as a page summary, as `getMarkdownSummaries` gives the markdown pages. */
export function getReferenceSummaries(): ReferencePage[] {
  return referenceChapters.map(summarizeChapter);
}

/** The chapter at `slug` within the Reference as a docs page, or `undefined` if there is none. */
export async function getReferencePage(slug: string): Promise<ReferencePage | undefined> {
  const chapter = referenceChapter(slug);
  return chapter && renderChapter(chapter);
}

/** The Reference's pages, its index and then every chapter, which nest under it by docs slug. */
export async function getReferencePages(): Promise<MarkdownPage[]> {
  const chapters = await Promise.all(referenceChapters.map(renderChapter));
  return [{ slug: REFERENCE_SLUG, frontmatter: REFERENCE_FRONTMATTER }, ...chapters];
}
