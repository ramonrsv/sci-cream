import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, cleanup, waitFor, within } from "@testing-library/react";

import { AdminComments } from "@/app/_components/admin-comments";
import { CommentDeletion } from "@/lib/comments/comments";
import { CommentFlag, NO_COMMENT_FILTER, type CommentFilter } from "@/lib/comments/filter";
import { CommentSubjectType } from "@/lib/comments/subject";
import type { CommentCountsJson, ListedCommentJson } from "@/lib/data/comments";
import { DataError, ok } from "@/lib/result";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

vi.mock("@/lib/data/comments", () => ({
  fetchAllComments: vi.fn(),
  deleteComment: vi.fn(),
  purgeComment: vi.fn(),
}));

const { fetchAllComments, deleteComment, purgeComment } = await import("@/lib/data/comments");

const TITLES = {
  [CommentSubjectType.Blog]: {},
  [CommentSubjectType.Docs]: { "getting-started": "Getting Started" },
};

/** A root comment on a docs page, with the fields a test cares about overridden. */
function makeComment(overrides: Partial<ListedCommentJson> = {}): ListedCommentJson {
  return {
    id: 42,
    parentId: null,
    authorId: 1,
    authorDisplayName: "Tester A",
    body: "Some words",
    createdAt: "2026-07-05T11:00:00.000Z",
    subjectType: CommentSubjectType.Docs,
    subjectKey: "getting-started",
    reported: false,
    ...overrides,
  };
}

/** Counts of a list with nothing marked in it, with the ones a test cares about overridden. */
function makeCounts(overrides: Partial<CommentCountsJson> = {}): CommentCountsJson {
  return {
    total: 0,
    matching: 0,
    subjects: { [CommentSubjectType.Blog]: 0, [CommentSubjectType.Docs]: 0 },
    flags: {
      [CommentFlag.Reported]: 0,
      [CommentFlag.Edited]: 0,
      [CommentFlag.Reply]: 0,
      [CommentFlag.Deleted]: 0,
    },
    ...overrides,
  };
}

/**
 * Serve `comments`, newest first, two to a page; as the server does, `before` is an id. Of the
 * filter only the section is applied, which is enough to tell one filter's list from another's.
 */
function serve(comments: ListedCommentJson[], counts: Partial<CommentCountsJson> = {}) {
  vi.mocked(fetchAllComments).mockImplementation((filter, before = Infinity) => {
    const matching = comments.filter(
      (c) => filter?.subjectType === undefined || c.subjectType === filter.subjectType,
    );
    const rest = matching.filter(({ id }) => id < before);
    const page = rest.slice(0, 2);
    const left = rest.length - page.length;
    return Promise.resolve(
      ok({
        comments: page,
        counts: makeCounts({ total: comments.length, matching: matching.length, ...counts }),
        left,
        ...(left > 0 && { next: page[1].id }),
      }),
    );
  });
}

/** The filter of the last request, whether for the first page or for more. */
function lastFilter(): CommentFilter | undefined {
  return vi.mocked(fetchAllComments).mock.lastCall?.[0];
}

/** The button that adds a page, whatever its count. */
function showMoreButton() {
  return screen.getByRole("button", { name: /^Show \d+ more$/ });
}

/** Render the list and wait for its first page. */
async function renderList() {
  render(<AdminComments subjectTitles={TITLES} />);
  await waitFor(() => expect(screen.queryByText("Loading comments…")).not.toBeInTheDocument());
}

/** The ids of the comments listed, in order. */
function listedIds(): number[] {
  return screen
    .queryAllByTestId(/^comment-/)
    .map((card) => Number(card.dataset.testid!.slice("comment-".length)));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

afterEach(() => cleanup());

describe("AdminComments", () => {
  it("names the page a comment is on, and links to the comment itself", async () => {
    serve([makeComment(), makeComment({ id: 41, subjectKey: "gone" })]);
    await renderList();

    expect(screen.getByRole("link", { name: "Docs: Getting Started" })).toHaveAttribute(
      "href",
      "/docs/getting-started#comment-42",
    );
    expect(screen.getByRole("link", { name: "Docs: gone" })).toBeInTheDocument();
  });

  it("marks what is edited, a reply, or reported, and nothing else", async () => {
    serve([
      makeComment({ updatedAt: "2026-07-05T11:05:00.000Z", replyTo: "Tester B", reported: true }),
      makeComment({ id: 41 }),
    ]);
    await renderList();

    const marks = ["(edited)", "in reply to Tester B", "Reported"];
    for (const mark of marks) {
      expect(within(screen.getByTestId("comment-42")).getByText(mark)).toBeInTheDocument();
      expect(within(screen.getByTestId("comment-41")).queryByText(mark)).not.toBeInTheDocument();
    }
  });

  it("offers a tombstone only to purge, under the label its thread shows", async () => {
    serve([makeComment({ body: "", deletion: CommentDeletion.Moderator })]);
    await renderList();

    expect(screen.getByText("[removed]")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete comment" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Purge comment" })).toBeInTheDocument();
  });

  it("adds a page at a time, until there are no more", async () => {
    serve([5, 4, 3, 2, 1].map((id) => makeComment({ id })));
    await renderList();
    expect(listedIds()).toEqual([5, 4]);
    expect(showMoreButton()).toHaveTextContent("Show 3 more");

    fireEvent.click(showMoreButton());
    await waitFor(() => expect(listedIds()).toEqual([5, 4, 3, 2]));
    expect(showMoreButton()).toHaveTextContent("Show 1 more");

    fireEvent.click(showMoreButton());
    await waitFor(() => expect(listedIds()).toEqual([5, 4, 3, 2, 1]));
    expect(screen.queryByRole("button", { name: /^Show/ })).not.toBeInTheDocument();
  });

  it("keeps what it lists when the next page is refused", async () => {
    serve([3, 2, 1].map((id) => makeComment({ id })));
    await renderList();

    vi.mocked(fetchAllComments).mockResolvedValue({ ok: false, error: DataError.Forbidden });
    fireEvent.click(showMoreButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("You can't do that.");
    expect(listedIds()).toEqual([3, 2]);
  });

  it.each([
    ["Delete comment", deleteComment],
    ["Purge comment", purgeComment],
  ])("keeps the pages shown after %s, and has the rail's count refreshed", async (name, run) => {
    const comments = [6, 5, 4, 3, 2, 1].map((id) => makeComment({ id }));
    serve(comments);
    await renderList();
    fireEvent.click(showMoreButton());
    await waitFor(() => expect(listedIds()).toEqual([6, 5, 4, 3]));
    expect(mockRefresh).not.toHaveBeenCalled();

    serve(comments.filter(({ id }) => id !== 5));
    fireEvent.click(within(screen.getByTestId("comment-5")).getByRole("button", { name }));

    await waitFor(() => expect(listedIds()).toEqual([6, 4, 3, 2]));
    expect(run).toHaveBeenCalledExactlyOnceWith(5);
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledOnce());
  });

  it("lists a comment once when a purge overlaps a request for more", async () => {
    const comments = [5, 4, 3, 2, 1].map((id) => makeComment({ id }));
    serve(comments);
    await renderList();

    // The next page, asked for before the purge and answered after the list is back
    let answer = () => {};
    vi.mocked(fetchAllComments).mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (answer = resolve));
      return ok({
        comments: [comments[2], comments[3]],
        counts: makeCounts({ total: 5, matching: 5 }),
        left: 1,
        next: 2,
      });
    });
    fireEvent.click(showMoreButton());

    serve(comments.filter(({ id }) => id !== 5));
    const purged = within(screen.getByTestId("comment-5"));
    fireEvent.click(purged.getByRole("button", { name: "Purge comment" }));
    await waitFor(() => expect(listedIds()).toEqual([4, 3]));

    answer();
    await waitFor(() => expect(listedIds()).toEqual([4, 3, 2]));
  });

  it.each(["Delete comment", "Purge comment"])(
    "does nothing when %s is cancelled",
    async (name) => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      serve([makeComment()]);
      await renderList();

      fireEvent.click(screen.getByRole("button", { name }));

      expect(confirm).toHaveBeenCalledOnce();
      expect(deleteComment).not.toHaveBeenCalled();
      expect(purgeComment).not.toHaveBeenCalled();
    },
  );

  it("counts every comment, by section and by mark", async () => {
    serve([makeComment()], {
      total: 5,
      matching: 5,
      subjects: { [CommentSubjectType.Blog]: 4, [CommentSubjectType.Docs]: 1 },
      flags: {
        [CommentFlag.Reported]: 1,
        [CommentFlag.Edited]: 3,
        [CommentFlag.Reply]: 2,
        [CommentFlag.Deleted]: 0,
      },
    });
    await renderList();

    expect(screen.getByTestId("list-count")).toHaveTextContent(
      "5 total · 4 on the blog, 1 in the docs",
    );
    for (const name of ["Reported (1)", "Edited (3)", "Replies (2)", "Deleted (0)"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("asks for a search once it is typed, without the spaces around it", async () => {
    serve([makeComment()]);
    await renderList();

    const box = screen.getByPlaceholderText("Search text or author");
    for (const value of [" van", " vanilla "]) fireEvent.change(box, { target: { value } });

    await waitFor(() => expect(lastFilter()).toEqual({ ...NO_COMMENT_FILTER, search: "vanilla" }));
    expect(fetchAllComments).toHaveBeenCalledTimes(2);
  });

  it("asks for a section and marks together, and counts what is left of the total", async () => {
    const flags = {
      [CommentFlag.Reported]: 1,
      [CommentFlag.Edited]: 1,
      [CommentFlag.Reply]: 1,
      [CommentFlag.Deleted]: 1,
    };
    serve([makeComment({ id: 2 }), makeComment({ id: 1, subjectType: CommentSubjectType.Blog })], {
      flags,
    });
    await renderList();

    fireEvent.click(screen.getByRole("radio", { name: "Blog" }));
    fireEvent.click(screen.getByRole("button", { name: "Edited (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Reported (1)" }));

    await waitFor(() => expect(listedIds()).toEqual([1]));
    expect(lastFilter()).toEqual({
      search: "",
      subjectType: CommentSubjectType.Blog,
      flags: [CommentFlag.Reported, CommentFlag.Edited],
    });
    expect(screen.getByTestId("list-count")).toHaveTextContent(/^1 of 2$/);
  });

  it("keeps the filter for more pages and after a purge", async () => {
    const blog = [5, 4, 3, 2].map((id) =>
      makeComment({ id, subjectType: CommentSubjectType.Blog }),
    );
    serve([makeComment({ id: 6 }), ...blog]);
    await renderList();
    fireEvent.click(screen.getByRole("radio", { name: "Blog" }));
    await waitFor(() => expect(listedIds()).toEqual([5, 4]));

    fireEvent.click(showMoreButton());
    await waitFor(() => expect(listedIds()).toEqual([5, 4, 3, 2]));

    serve([makeComment({ id: 6 }), ...blog.slice(1)]);
    const purged = within(screen.getByTestId("comment-5"));
    fireEvent.click(purged.getByRole("button", { name: "Purge comment" }));
    await waitFor(() => expect(listedIds()).toEqual([4, 3, 2]));
  });

  it.each([
    ["a list", () => fireEvent.click(screen.getByRole("radio", { name: "Docs" }))],
    ["a next page", () => fireEvent.click(showMoreButton())],
  ])("drops %s that arrives after the filter has changed", async (_, ask) => {
    serve(
      [4, 3, 2]
        .map((id) => makeComment({ id }))
        .concat(makeComment({ subjectType: CommentSubjectType.Blog })),
    );
    await renderList();

    let answer = () => {};
    vi.mocked(fetchAllComments).mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => (answer = resolve));
      return ok({ comments: [makeComment({ id: 1 })], counts: makeCounts(), left: 0 });
    });
    ask();
    fireEvent.click(screen.getByRole("radio", { name: "Blog" }));
    await waitFor(() => expect(listedIds()).toEqual([42]));

    await act(async () => {
      answer();
      await Promise.resolve();
    });
    expect(listedIds()).toEqual([42]);
  });

  it("says so when no comment matches, and keeps the filter in reach", async () => {
    serve([makeComment()]);
    await renderList();
    fireEvent.click(screen.getByRole("radio", { name: "Blog" }));

    expect(await screen.findByText("No comments match.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    await waitFor(() => expect(listedIds()).toEqual([42]));
  });

  it("says so when there is nothing to list, or the list is refused", async () => {
    serve([]);
    await renderList();
    expect(screen.getByText("No comments yet.")).toBeInTheDocument();
    cleanup();

    vi.mocked(fetchAllComments).mockResolvedValue({ ok: false, error: DataError.Forbidden });
    await renderList();
    expect(screen.getByText("Comments unavailable.")).toBeInTheDocument();
  });
});
