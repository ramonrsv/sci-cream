import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import type { AdminTotalsJson } from "@/lib/data/admin";
import { MODERATION_ROUTE } from "@/lib/nav";

import { AdminOverview } from "./admin-overview";

const TOTALS: AdminTotalsJson = {
  users: { total: 148, recent: 12 },
  recipes: { total: 431, recent: 38 },
  versions: { total: 1206, recent: 97 },
  batches: { total: 164, recent: 0 },
  ingredients: { total: 289, users: 61 },
  comments: { total: 37, recent: 9 },
  openReports: { total: 2, oldestAt: "2026-12-22T09:00:00.000Z" },
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AdminOverview", () => {
  it("shows each total with what is new, or who saved it", () => {
    render(<AdminOverview totals={TOTALS} />);

    const tiles = screen.getAllByRole("term").map((term) => {
      const lines = Array.from(term.parentElement!.children);
      return lines.map((line) => line.textContent);
    });
    expect(tiles).toEqual([
      ["Users", "148", "+12 in 30 days"],
      ["Recipes", "431", "+38 in 30 days"],
      ["Versions", "1,206", "+97 in 30 days"],
      ["Batches", "164", "+0 in 30 days"],
      ["Saved ingredients", "289", "from 61 users"],
      ["Comments", "37", "+9 in 30 days"],
    ]);
  });

  it("counts the open reports, ages the oldest, and links the queue", () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T12:00:00.000Z") });
    render(<AdminOverview totals={TOTALS} />);

    const link = screen.getByRole("link", { name: "Review" });
    expect(link).toHaveAttribute("href", MODERATION_ROUTE);
    expect(link.parentElement).toHaveTextContent("2 open reports, oldest 2 days ago");
  });

  it("names one of a kind in the singular", () => {
    const openReports = { ...TOTALS.openReports, total: 1 };
    const ingredients = { total: 3, users: 1 };
    render(<AdminOverview totals={{ ...TOTALS, openReports, ingredients }} />);

    expect(screen.getByText("1 open report")).toBeInTheDocument();
    expect(screen.getByText("from 1 user")).toBeInTheDocument();
  });

  it("says so when no report is open, with nothing to review", () => {
    render(<AdminOverview totals={{ ...TOTALS, openReports: { total: 0 } }} />);

    expect(screen.getByText("No open reports")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
