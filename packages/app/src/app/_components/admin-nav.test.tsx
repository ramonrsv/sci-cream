import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";

import { ADMIN_PAGES, MODERATION_ROUTE } from "@/lib/nav";

let mockPathname = "/admin/reports";

/** One object throughout, as Next's own is, so that it does not itself re-run effects. */
const mockRouter = { refresh: vi.fn() };

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => mockRouter,
}));

const { AdminNav } = await import("./admin-nav");

afterEach(() => {
  cleanup();
  mockRouter.refresh.mockClear();
});

describe("AdminNav", () => {
  it("links every page of the console, in order", () => {
    render(<AdminNav openReports={0} />);

    const nav = screen.getByRole("navigation", { name: "Admin" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(
      ADMIN_PAGES.map(({ label, href }) => [label, href]),
    );
  });

  it("marks only the page being read, so not Overview on the pages under its path", () => {
    const { rerender } = render(<AdminNav openReports={0} />);

    for (const { href, label } of ADMIN_PAGES) {
      mockPathname = href;
      rerender(<AdminNav openReports={0} />);
      const current = screen
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current"));
      expect(current.map((link) => link.textContent)).toEqual([label]);
    }

    mockPathname = "/admin/elsewhere";
    rerender(<AdminNav openReports={0} />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current");
    }
  });

  it("counts the open reports beside Reports, and on the bar that hides it", () => {
    render(<AdminNav openReports={2} />);

    const counted = screen.getAllByText("2").map((count) => count.closest("a, button"));
    expect(counted).toHaveLength(2);
    expect(counted[0]).toBe(screen.getByRole("button", { name: /Admin sections/ }));
    expect(counted[1]).toHaveAttribute("href", MODERATION_ROUTE);
    expect(counted[1]).toHaveTextContent("2 unresolved");
  });

  it("shows no count when no report is open", () => {
    render(<AdminNav openReports={0} />);
    expect(screen.queryByText(/unresolved/)).not.toBeInTheDocument();
  });

  it("has the server count again on each page, not on each render", () => {
    mockPathname = "/admin";
    const { rerender } = render(<AdminNav openReports={1} />);
    rerender(<AdminNav openReports={2} />);
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1);

    mockPathname = "/admin/reports";
    rerender(<AdminNav openReports={2} />);
    expect(mockRouter.refresh).toHaveBeenCalledTimes(2);
  });
});
