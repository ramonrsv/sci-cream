import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";

import { ADMIN_PAGES } from "@/lib/nav";

let mockPathname = "/admin/reports";

vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

const { AdminNav } = await import("./admin-nav");

afterEach(() => cleanup());

describe("AdminNav", () => {
  it("links every page of the console, in order", () => {
    render(<AdminNav />);

    const nav = screen.getByRole("navigation", { name: "Admin" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(
      ADMIN_PAGES.map(({ label, href }) => [label, href]),
    );
  });

  it("marks only the page being read", () => {
    mockPathname = "/admin/reports";
    const { rerender } = render(<AdminNav />);
    expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute("aria-current", "page");

    mockPathname = "/admin/elsewhere";
    rerender(<AdminNav />);
    expect(screen.getByRole("link", { name: "Reports" })).not.toHaveAttribute("aria-current");
  });
});
