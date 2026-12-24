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

vi.mock("@/app/_components/admin-nav", () => ({ AdminNav: () => <div data-testid="admin-nav" /> }));

const { default: AdminLayout } = await import("./layout");
const { requireAdmin } = await import("@/lib/data/support/session");

beforeEach(() => vi.mocked(requireAdmin).mockReset());

afterEach(() => cleanup());

describe("AdminLayout", () => {
  it("renders the page beside the console's rail for an admin", async () => {
    vi.mocked(requireAdmin).mockResolvedValue({ isAdmin: true } as UserSelect);

    render(await AdminLayout({ children: <p>page body</p> }));

    expect(screen.getByTestId("admin-nav")).toBeInTheDocument();
    expect(screen.getByText("page body")).toBeInTheDocument();
  });

  it("is not found for anyone else, so neither rail nor page renders", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(undefined);

    await expect(AdminLayout({ children: <p>page body</p> })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
