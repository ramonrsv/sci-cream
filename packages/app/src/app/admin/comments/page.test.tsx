import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { UserSelect } from "@/lib/database/schema";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/lib/data/support/session", () => ({ requireAdmin: vi.fn() }));

// The list is covered by its own test
vi.mock("@/app/_components/admin-comments", () => ({
  AdminComments: () => <div data-testid="admin-comments" />,
}));

const { default: AdminCommentsPage, metadata } = await import("./page");
const { requireAdmin } = await import("@/lib/data/support/session");

beforeEach(() => {
  vi.mocked(requireAdmin)
    .mockReset()
    .mockResolvedValue({ isAdmin: true } as UserSelect);
});

afterEach(() => cleanup());

describe("AdminCommentsPage", () => {
  it("is kept out of search indexes", () => {
    expect(metadata.robots).toEqual({ index: false });
  });

  it("shows an admin the list", async () => {
    render(await AdminCommentsPage());

    expect(screen.getByRole("heading", { level: 1, name: "Comments" })).toBeInTheDocument();
    expect(screen.getByTestId("admin-comments")).toBeInTheDocument();
  });

  it("is not found for anyone else", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined);
    await expect(AdminCommentsPage()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
