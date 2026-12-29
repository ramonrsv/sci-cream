/**
 * The titles of the pages comments are left on, for lists that show comments outside their page.
 *
 * Server-only: it reads `content/`, and the Reference's chapters.
 */

import { getReferenceSummaries } from "@/lib/docs-reference";
import { CommentSubjectType, type CommentSubjectTitles } from "@/lib/comments/subject";
import { getMarkdownSummaries, type MarkdownPage } from "@/lib/markdown";

/** Titles of `pages` by slug, which is what a subject is keyed on. */
function titlesBySlug(pages: MarkdownPage[]): Record<string, string> {
  return Object.fromEntries(pages.map(({ slug, frontmatter }) => [slug, frontmatter.title]));
}

/** The title of every page with a comment thread. A draft is left out, so it shows as its key. */
export function getCommentSubjectTitles(): CommentSubjectTitles {
  return {
    [CommentSubjectType.Blog]: titlesBySlug(getMarkdownSummaries("blog")),
    [CommentSubjectType.Docs]: titlesBySlug([
      ...getMarkdownSummaries("docs"),
      ...getReferenceSummaries(),
    ]),
  };
}
