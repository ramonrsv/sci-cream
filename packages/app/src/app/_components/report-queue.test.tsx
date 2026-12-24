import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { ReportQueue } from "@/app/_components/report-queue";
import type { OpenReportJson } from "@/lib/data/comments";

vi.mock("@/lib/data/comments", () => ({
  fetchOpenReports: vi.fn(),
  resolveReport: vi.fn(),
  deleteComment: vi.fn(),
  purgeComment: vi.fn(),
}));

const { fetchOpenReports } = await import("@/lib/data/comments");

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
    subjectType: "docs",
    subjectKey: "getting-started",
  },
};

afterEach(() => cleanup());

describe("ReportQueue", () => {
  it("links a report to the comment itself, not only to its page", async () => {
    vi.mocked(fetchOpenReports).mockResolvedValue({ ok: true, value: [REPORT] });
    render(<ReportQueue />);

    expect(await screen.findByRole("link", { name: "docs/getting-started" })).toHaveAttribute(
      "href",
      "/docs/getting-started#comment-42",
    );
  });
});
