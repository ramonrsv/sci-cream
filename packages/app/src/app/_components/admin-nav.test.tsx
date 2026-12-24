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

  it("marks only the page being read, so not Overview on the pages under its path", () => {
    const { rerender } = render(<AdminNav />);

    for (const { href, label } of ADMIN_PAGES) {
      mockPathname = href;
      rerender(<AdminNav />);
      const current = screen
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current"));
      expect(current.map((link) => link.textContent)).toEqual([label]);
    }

    mockPathname = "/admin/elsewhere";
    rerender(<AdminNav />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current");
    }
  });
});
