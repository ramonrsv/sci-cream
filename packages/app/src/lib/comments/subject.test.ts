import { describe, it, expect } from "vitest";

import {
  COMMENT_SUBJECT_TYPES,
  CommentSubjectType,
  commentPath,
  commentSubjectLabel,
  commentSubjectPath,
  isCommentSubject,
  isCommentSubjectType,
} from "@/lib/comments/subject";

describe("COMMENT_SUBJECT_TYPES", () => {
  it("holds the sections that have comment threads today", () => {
    expect(COMMENT_SUBJECT_TYPES).toEqual(["blog", "docs"]);
  });
});

describe("isCommentSubjectType", () => {
  it.each(COMMENT_SUBJECT_TYPES)("accepts %s", (type) => {
    expect(isCommentSubjectType(type)).toBe(true);
  });

  it.each([["recipe"], ["ingredient"], [""], ["BLOG"]])("rejects %j", (value) => {
    expect(isCommentSubjectType(value)).toBe(false);
  });

  it.each([
    [undefined],
    [null],
    [42],
    [{ type: CommentSubjectType.Blog }],
    [[CommentSubjectType.Blog]],
  ])("rejects the non-string %j", (value) => {
    expect(isCommentSubjectType(value)).toBe(false);
  });
});

describe("isCommentSubject", () => {
  it("accepts a well-formed subject", () => {
    expect(isCommentSubject({ type: CommentSubjectType.Blog, key: "2026-04-27-welcome" })).toBe(
      true,
    );
  });

  it("accepts a nested docs key", () => {
    expect(
      isCommentSubject({ type: CommentSubjectType.Docs, key: "other-resources/science" }),
    ).toBe(true);
  });

  it("rejects an unknown type", () => {
    expect(isCommentSubject({ type: "recipe", key: "Anyone: Anything" })).toBe(false);
  });

  it("rejects an empty key", () => {
    expect(isCommentSubject({ type: CommentSubjectType.Blog, key: "" })).toBe(false);
  });

  it("rejects a non-string key", () => {
    expect(isCommentSubject({ type: CommentSubjectType.Blog, key: 7 })).toBe(false);
  });

  it("rejects a missing key", () => {
    expect(isCommentSubject({ type: CommentSubjectType.Blog })).toBe(false);
  });

  it.each([[null], [undefined], [CommentSubjectType.Blog], [42], [[]]])(
    "rejects the non-object %j",
    (value) => {
      expect(isCommentSubject(value)).toBe(false);
    },
  );
});

describe("commentSubjectPath", () => {
  it("builds the blog post's path", () => {
    expect(commentSubjectPath({ type: CommentSubjectType.Blog, key: "2026-04-27-welcome" })).toBe(
      "/blog/2026-04-27-welcome",
    );
  });

  it("keeps a nested docs key's slashes", () => {
    expect(
      commentSubjectPath({ type: CommentSubjectType.Docs, key: "other-resources/science" }),
    ).toBe("/docs/other-resources/science");
  });
});

describe("commentSubjectLabel", () => {
  const titles = {
    [CommentSubjectType.Blog]: {},
    [CommentSubjectType.Docs]: { "getting-started": "Getting Started" },
  };

  it("names a page by its type and title, or by its key once it is gone", () => {
    expect(
      commentSubjectLabel({ type: CommentSubjectType.Docs, key: "getting-started" }, titles),
    ).toBe("Docs: Getting Started");
    expect(commentSubjectLabel({ type: CommentSubjectType.Blog, key: "gone" }, titles)).toBe(
      "Blog: gone",
    );
  });
});

describe("commentPath", () => {
  it("ends the page's path in the comment's anchor", () => {
    expect(commentPath({ type: CommentSubjectType.Docs, key: "other-resources/science" }, 42)).toBe(
      "/docs/other-resources/science#comment-42",
    );
  });
});
