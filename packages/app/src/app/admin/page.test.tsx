import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { AdminTotalsJson } from "@/lib/data/admin";
import type { UserSelect } from "@/lib/database/schema";
import { DataError, ok } from "@/lib/result";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/lib/data/support/session", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/data/admin", () => ({ fetchAdminTotals: vi.fn() }));

// The overview is covered by its own test
vi.mock("@/app/_components/admin-overview", () => ({
  AdminOverview: () => <div data-testid="admin-overview" />,
}));

const { default: AdminPage, metadata } = await import("./page");
const { requireAdmin } = await import("@/lib/data/support/session");
const { fetchAdminTotals } = await import("@/lib/data/admin");

beforeEach(() => {
  vi.mocked(requireAdmin)
    .mockReset()
    .mockResolvedValue({ isAdmin: true } as UserSelect);
  vi.mocked(fetchAdminTotals)
    .mockReset()
    .mockResolvedValue(ok({} as AdminTotalsJson));
});

afterEach(() => cleanup());

describe("AdminPage", () => {
  it("is kept out of search indexes", () => {
    expect(metadata.robots).toEqual({ index: false });
  });

  it("shows an admin the overview", async () => {
    render(await AdminPage());

    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
    expect(screen.getByTestId("admin-overview")).toBeInTheDocument();
  });

  it("is not found for anyone else, and counts nothing", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined);

    await expect(AdminPage()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchAdminTotals).not.toHaveBeenCalled();
  });

  it("says so when the totals are refused", async () => {
    vi.mocked(fetchAdminTotals).mockResolvedValue({ ok: false, error: DataError.Forbidden });

    render(await AdminPage());

    expect(screen.getByText("Totals unavailable.")).toBeInTheDocument();
    expect(screen.queryByTestId("admin-overview")).toBeNull();
  });
});
