import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { CommentDeletion } from "@/lib/comments/comments";
import { CommentSubjectType } from "@/lib/comments/subject";
import type { ListedCommentJson } from "@/lib/data/comments";
import { ADMIN_COMMENTS_ROUTE } from "@/lib/nav";

import { AdminLatestComments } from "./admin-latest-comments";

const TITLES = {
  [CommentSubjectType.Blog]: {},
  [CommentSubjectType.Docs]: { "getting-started": "Getting Started" },
};

/** A root comment on a docs page, with the fields a test cares about overridden. */
function makeComment(id: number, overrides: Partial<ListedCommentJson> = {}): ListedCommentJson {
  return {
    id,
    parentId: null,
    authorId: 1,
    authorDisplayName: "Tester A",
    body: `Comment ${id}`,
    createdAt: "2026-07-05T11:00:00.000Z",
    subjectType: CommentSubjectType.Docs,
    subjectKey: "getting-started",
    reported: false,
    ...overrides,
  };
}

/** The ids of the comments shown, in order. */
function shownIds(): number[] {
  return screen
    .queryAllByTestId(/^comment-/)
    .map((card) => Number(card.dataset.testid!.slice("comment-".length)));
}

afterEach(() => cleanup());

describe("AdminLatestComments", () => {
  it("shows the newest three, each linked to where it is, and links the rest", () => {
    const comments = [9, 8, 7, 6].map((id) => makeComment(id));
    render(<AdminLatestComments comments={comments} subjectTitles={TITLES} />);

    expect(shownIds()).toEqual([9, 8, 7]);
    expect(screen.getByText("Comment 9")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Docs: Getting Started" })[0]).toHaveAttribute(
      "href",
      "/docs/getting-started#comment-9",
    );
    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      ADMIN_COMMENTS_ROUTE,
    );
  });

  it("leaves taking comments down to the full list", () => {
    render(<AdminLatestComments comments={[makeComment(9)]} subjectTitles={TITLES} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows an older comment in place of a deleted one", () => {
    const deleted = makeComment(8, { body: "", deletion: CommentDeletion.Moderator });
    const comments = [makeComment(9), deleted, makeComment(7), makeComment(6)];
    render(<AdminLatestComments comments={comments} subjectTitles={TITLES} />);

    expect(shownIds()).toEqual([9, 7, 6]);
  });

  it("says so when there are none", () => {
    render(<AdminLatestComments comments={[]} subjectTitles={TITLES} />);
    expect(screen.getByText("No comments yet.")).toBeInTheDocument();
  });
});
