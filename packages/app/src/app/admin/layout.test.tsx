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

vi.mock("@/lib/data/admin", () => ({ fetchOpenReportCount: vi.fn() }));

vi.mock("@/app/_components/admin-nav", () => ({
  AdminNav: ({ openReports }: { openReports: number }) => (
    <div data-testid="admin-nav">{openReports}</div>
  ),
}));

const { default: AdminLayout } = await import("./layout");
const { fetchOpenReportCount } = await import("@/lib/data/admin");
const { requireAdmin } = await import("@/lib/data/support/session");
const { DataError } = await import("@/lib/result");

beforeEach(() => {
  vi.mocked(requireAdmin).mockReset();
  vi.mocked(fetchOpenReportCount).mockReset().mockResolvedValue({ ok: true, value: 2 });
});

afterEach(() => cleanup());

describe("AdminLayout", () => {
  it("renders the page beside the console's rail for an admin", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({ isAdmin: true } as UserSelect);

    render(await AdminLayout({ children: <p>page body</p> }));

    expect(screen.getByTestId("admin-nav")).toHaveTextContent("2");
    expect(screen.getByText("page body")).toBeInTheDocument();
  });

  it("still renders the rail when the count is refused", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({ isAdmin: true } as UserSelect);
    vi.mocked(fetchOpenReportCount).mockResolvedValue({ ok: false, error: DataError.Forbidden });

    render(await AdminLayout({ children: <p>page body</p> }));

    expect(screen.getByTestId("admin-nav")).toHaveTextContent("0");
  });

  it("is not found for anyone else, so neither rail nor page renders", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined);

    await expect(AdminLayout({ children: <p>page body</p> })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchOpenReportCount).not.toHaveBeenCalled();
  });
});
