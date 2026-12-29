import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

import { ReportQueue } from "@/app/_components/report-queue";
import { CommentSubjectType } from "@/lib/comments/subject";
import type { OpenReportJson } from "@/lib/data/comments";

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

vi.mock("@/lib/data/comments", () => ({
  fetchOpenReports: vi.fn(),
  resolveReport: vi.fn(),
  deleteComment: vi.fn(),
  purgeComment: vi.fn(),
}));

const { fetchOpenReports, resolveReport, deleteComment, purgeComment } =
  await import("@/lib/data/comments");

/** An open report on a docs comment. */
const REPORT: OpenReportJson = {
  commentId: 42,
  reporterId: 2,
  reporterDisplayName: "Tester B",
  createdAt: "2026-07-05T12:00:00.000Z",
  comment: {
    id: 42,
    parentId: null,
    authorId: 1,
    authorDisplayName: "Tester A",
    body: "Reported words",
    createdAt: "2026-07-05T11:00:00.000Z",
    subjectType: CommentSubjectType.Docs,
    subjectKey: "getting-started",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.mocked(fetchOpenReports).mockResolvedValue({ ok: true, value: [REPORT] });
});

afterEach(() => cleanup());

describe("ReportQueue", () => {
  it("links a report to the comment itself, not only to its page", async () => {
    render(<ReportQueue />);

    expect(await screen.findByRole("link", { name: "docs/getting-started" })).toHaveAttribute(
      "href",
      "/docs/getting-started#comment-42",
    );
  });

  it.each([
    ["Resolve", resolveReport],
    ["Delete comment", deleteComment],
    ["Purge comment", purgeComment],
  ])("re-fetches the queue after %s, then has the rail's count refreshed", async (name, act) => {
    render(<ReportQueue />);
    const button = await screen.findByRole("button", { name });
    expect(mockRefresh).not.toHaveBeenCalled();

    vi.mocked(fetchOpenReports).mockResolvedValue({ ok: true, value: [] });
    fireEvent.click(button);

    expect(await screen.findByText("No open reports.")).toBeInTheDocument();
    expect(act).toHaveBeenCalledOnce();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledOnce());
  });
});
