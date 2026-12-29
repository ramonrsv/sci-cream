import { describe, expect, it } from "vitest";

import {
  COMMENT_FLAGS,
  CommentFlag,
  isCommentFilter,
  NO_COMMENT_FILTER,
} from "@/lib/comments/filter";
import { CommentSubjectType } from "@/lib/comments/subject";

describe("isCommentFilter", () => {
  it("accepts an empty filter, and one with every part set", () => {
    expect(isCommentFilter(NO_COMMENT_FILTER)).toBe(true);
    expect(
      isCommentFilter({
        search: "a",
        subjectType: CommentSubjectType.Blog,
        flags: [...COMMENT_FLAGS],
      }),
    ).toBe(true);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a bare string", CommentFlag.Edited],
    ["no search", { flags: [] }],
    ["a search that is not text", { search: 1, flags: [] }],
    ["an unknown section", { search: "", subjectType: "recipes", flags: [] }],
    ["no flags", { search: "" }],
    ["an unknown flag", { search: "", flags: [CommentFlag.Edited, "pinned"] }],
  ])("rejects %s", (_, value) => {
    expect(isCommentFilter(value)).toBe(false);
  });
});
