import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { AdminWeekJson } from "@/lib/data/admin";

import { AdminNewPerWeek } from "./admin-new-per-week";

const WEEKS: AdminWeekJson[] = [
  { start: "2026-12-21", users: 1, recipes: 2, versions: 3, comments: 4 },
  { start: "2026-12-28", users: 5, recipes: 6, versions: 7, comments: 8 },
];

afterEach(() => cleanup());

describe("AdminNewPerWeek", () => {
  it("charts recipes at first, each week named by its Monday", () => {
    render(<AdminNewPerWeek weeks={WEEKS} />);

    expect(screen.getByRole("region", { name: "New per week" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Recipes" })).toBeChecked();
    expect(screen.getByRole("img")).toHaveAccessibleName("Recipes per week: Dec 21 2, Dec 28 6");
  });

  it.each([
    ["Users", "Users per week: Dec 21 1, Dec 28 5"],
    ["Versions", "Versions per week: Dec 21 3, Dec 28 7"],
    ["Comments", "Comments per week: Dec 21 4, Dec 28 8"],
  ])("charts %s once picked", async (option, name) => {
    render(<AdminNewPerWeek weeks={WEEKS} />);
    await userEvent.click(screen.getByRole("radio", { name: option }));
    expect(screen.getByRole("img")).toHaveAccessibleName(name);
  });
});
