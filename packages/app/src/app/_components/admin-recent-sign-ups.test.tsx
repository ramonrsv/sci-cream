import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { AdminRecentSignUps } from "./admin-recent-sign-ups";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AdminRecentSignUps", () => {
  it("lists each user with their recipes and when they joined", () => {
    vi.useFakeTimers({ now: new Date("2026-12-24T12:00:00.000Z") });
    render(
      <AdminRecentSignUps
        signUps={[
          { id: 9, name: "Vanilla Tester", recipes: 2, createdAt: "2026-12-23T09:00:00.000Z" },
          { id: 8, name: "Sorbet Sample", recipes: 1, createdAt: "2026-12-21T09:00:00.000Z" },
          { id: 7, name: "Demo Gelato", recipes: 0, createdAt: "2026-12-20T09:00:00.000Z" },
        ]}
      />,
    );

    expect(screen.getByRole("list", { name: "Recent sign-ups" })).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem").map((row) => {
      return Array.from(row.children).map((cell) => cell.textContent);
    });
    expect(rows).toEqual([
      ["Vanilla Tester", "2 recipes", "yesterday"],
      ["Sorbet Sample", "1 recipe", "3 days ago"],
      ["Demo Gelato", "No recipes yet", "4 days ago"],
    ]);
  });
});
