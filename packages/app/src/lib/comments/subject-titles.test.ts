import { describe, it, expect } from "vitest";

import { CommentSubjectType } from "@/lib/comments/subject";
import { getCommentSubjectTitles } from "@/lib/comments/subject-titles";
import { getReferenceDocsSlugs } from "@/lib/docs-reference";
import { getMarkdownSlugs } from "@/lib/markdown";

describe("getCommentSubjectTitles", () => {
  it("titles posts, docs pages, and the Reference's chapters by the key of their thread", () => {
    const titles = getCommentSubjectTitles();

    expect(titles[CommentSubjectType.Blog]["2026-04-27-welcome"]).toBe("Welcome to Sci-Cream");
    expect(titles[CommentSubjectType.Docs]["getting-started"]).toBe("Getting Started");
    expect(titles[CommentSubjectType.Docs]["reference/sweeteners/sugars"]).toBe("Sugars");
  });

  it("titles every docs page with a thread", () => {
    const titles = getCommentSubjectTitles();

    for (const key of [...getMarkdownSlugs("docs"), ...getReferenceDocsSlugs()]) {
      expect(titles[CommentSubjectType.Docs][key], key).toBeTruthy();
    }
  });
});
