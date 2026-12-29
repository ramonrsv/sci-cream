import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { AdminTotalsJson } from "@/lib/data/admin";
import type { CommentListJson } from "@/lib/data/comments";
import type { UserSelect } from "@/lib/database/schema";
import { DataError, ok } from "@/lib/result";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/lib/data/support/session", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/data/admin", () => ({
  fetchAdminTotals: vi.fn(),
  fetchNewPerWeek: vi.fn(),
  fetchRecentSignUps: vi.fn(),
}));
vi.mock("@/lib/data/comments", () => ({ fetchAllComments: vi.fn() }));

// Each part of the page is covered by its own tests
vi.mock("@/app/_components/admin-overview", () => ({
  AdminOverview: () => <div data-testid="admin-overview" />,
}));
vi.mock("@/app/_components/admin-new-per-week", () => ({
  AdminNewPerWeek: () => <div data-testid="admin-new-per-week" />,
}));
vi.mock("@/app/_components/admin-recent-sign-ups", () => ({
  AdminRecentSignUps: () => <div data-testid="admin-recent-sign-ups" />,
}));
vi.mock("@/app/_components/admin-latest-comments", () => ({
  AdminLatestComments: () => <div data-testid="admin-latest-comments" />,
}));

const { default: AdminPage, metadata } = await import("./page");
const { requireAdmin } = await import("@/lib/data/support/session");
const { fetchAdminTotals, fetchNewPerWeek, fetchRecentSignUps } = await import("@/lib/data/admin");
const { fetchAllComments } = await import("@/lib/data/comments");

/** The parts of the page shown, in order. */
function shownParts() {
  return screen.getAllByTestId(/^admin-/).map((part) => part.dataset.testid);
}

beforeEach(() => {
  vi.mocked(requireAdmin)
    .mockReset()
    .mockResolvedValue({ isAdmin: true } as UserSelect);
  vi.mocked(fetchAdminTotals)
    .mockReset()
    .mockResolvedValue(ok({} as AdminTotalsJson));
  vi.mocked(fetchNewPerWeek).mockReset().mockResolvedValue(ok([]));
  vi.mocked(fetchRecentSignUps).mockReset().mockResolvedValue(ok([]));
  vi.mocked(fetchAllComments)
    .mockReset()
    .mockResolvedValue(ok({ comments: [] } as unknown as CommentListJson));
});

afterEach(() => cleanup());

describe("AdminPage", () => {
  it("is kept out of search indexes", () => {
    expect(metadata.robots).toEqual({ index: false });
  });

  it("shows an admin every part, in order", async () => {
    render(await AdminPage());

    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    expect(shownParts()).toEqual([
      "admin-overview",
      "admin-new-per-week",
      "admin-recent-sign-ups",
      "admin-latest-comments",
    ]);
  });

  it("is not found for anyone else, and reads nothing", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined);

    await expect(AdminPage()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchAdminTotals).not.toHaveBeenCalled();
    expect(fetchNewPerWeek).not.toHaveBeenCalled();
    expect(fetchRecentSignUps).not.toHaveBeenCalled();
    expect(fetchAllComments).not.toHaveBeenCalled();
  });

  it("says so when the totals are refused", async () => {
    vi.mocked(fetchAdminTotals).mockResolvedValue({ ok: false, error: DataError.Forbidden });

    render(await AdminPage());

    expect(screen.getByText("Totals unavailable.")).toBeInTheDocument();
    expect(screen.queryByTestId("admin-overview")).toBeNull();
  });

  it("leaves out any other part that is refused", async () => {
    const refused = { ok: false, error: DataError.Forbidden } as const;
    vi.mocked(fetchNewPerWeek).mockResolvedValue(refused);
    vi.mocked(fetchRecentSignUps).mockResolvedValue(refused);
    vi.mocked(fetchAllComments).mockResolvedValue(refused);

    render(await AdminPage());

    expect(shownParts()).toEqual(["admin-overview"]);
  });
});
