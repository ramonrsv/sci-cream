import { describe, it, expect } from "vitest";

import { getCommentSubjectTitles } from "@/lib/comments/subject-titles";
import { getReferenceDocsSlugs } from "@/lib/docs-reference";
import { getMarkdownSlugs } from "@/lib/markdown";

describe("getCommentSubjectTitles", () => {
  it("titles posts, docs pages, and the Reference's chapters by the key of their thread", () => {
    const { blog, docs } = getCommentSubjectTitles();

    expect(blog["2026-04-27-welcome"]).toBe("Welcome to Sci-Cream");
    expect(docs["getting-started"]).toBe("Getting Started");
    expect(docs["reference/sweeteners/sugars"]).toBe("Sugars");
  });

  it("titles every docs page with a thread", () => {
    const { docs } = getCommentSubjectTitles();

    for (const key of [...getMarkdownSlugs("docs"), ...getReferenceDocsSlugs()]) {
      expect(docs[key], key).toBeTruthy();
    }
  });
});
