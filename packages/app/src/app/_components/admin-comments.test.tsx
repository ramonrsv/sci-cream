import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, within } from "@testing-library/react";

import { AdminComments } from "@/app/_components/admin-comments";
import { CommentDeletion } from "@/lib/comments/comments";
import type { ListedCommentJson } from "@/lib/data/comments";
import { DataError, ok } from "@/lib/result";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

vi.mock("@/lib/data/comments", () => ({
  fetchAllComments: vi.fn(),
  deleteComment: vi.fn(),
  purgeComment: vi.fn(),
}));

const { fetchAllComments, deleteComment, purgeComment } = await import("@/lib/data/comments");

const TITLES = { blog: {}, docs: { "getting-started": "Getting Started" } };

/** A root comment on a docs page, with the fields a test cares about overridden. */
function makeComment(overrides: Partial<ListedCommentJson> = {}): ListedCommentJson {
  return {
    id: 42,
    parentId: null,
    authorId: 1,
    authorDisplayName: "Tester A",
    body: "Some words",
    createdAt: "2026-07-05T11:00:00.000Z",
    subjectType: "docs",
    subjectKey: "getting-started",
    reported: false,
    ...overrides,
  };
}

/** Serve `comments`, newest first, two to a page; as the server does, `before` is an id. */
function serve(comments: ListedCommentJson[]) {
  vi.mocked(fetchAllComments).mockImplementation((before = Infinity) => {
    const left = comments.filter(({ id }) => id < before);
    const page = left.slice(0, 2);
    const next = left.length > 2 && { next: page[1].id };
    return Promise.resolve(ok({ comments: page, ...next }));
  });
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

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(listedIds()).toEqual([5, 4, 3, 2]));

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(listedIds()).toEqual([5, 4, 3, 2, 1]));
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("keeps what it lists when the next page is refused", async () => {
    serve([3, 2, 1].map((id) => makeComment({ id })));
    await renderList();

    vi.mocked(fetchAllComments).mockResolvedValue({ ok: false, error: DataError.Forbidden });
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("You can't do that.");
    expect(listedIds()).toEqual([3, 2]);
  });

  it.each([
    ["Delete comment", deleteComment],
    ["Purge comment", purgeComment],
  ])("keeps the pages shown after %s, and has the rail's count refreshed", async (name, act) => {
    const comments = [6, 5, 4, 3, 2, 1].map((id) => makeComment({ id }));
    serve(comments);
    await renderList();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(listedIds()).toEqual([6, 5, 4, 3]));
    expect(mockRefresh).not.toHaveBeenCalled();

    serve(comments.filter(({ id }) => id !== 5));
    fireEvent.click(within(screen.getByTestId("comment-5")).getByRole("button", { name }));

    await waitFor(() => expect(listedIds()).toEqual([6, 4, 3, 2]));
    expect(act).toHaveBeenCalledExactlyOnceWith(5);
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
      return ok({ comments: [comments[2], comments[3]], next: 2 });
    });
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));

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
