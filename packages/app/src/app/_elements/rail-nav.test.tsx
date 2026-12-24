import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { RailNav } from "@/app/_elements/rail-nav";

afterEach(() => cleanup());

/** A rail of one link and one plain entry. */
function renderRail() {
  render(
    <RailNav label="Things" toggleLabel="Show things" className="md:w-60">
      <li>
        <a href="#one">One</a>
      </li>
      <li>Two</li>
    </RailNav>,
  );
  return screen.getByRole("button", { name: "Show things" });
}

describe("RailNav", () => {
  it("names its nav, and takes the box overrides given", () => {
    renderRail();

    const nav = screen.getByRole("navigation", { name: "Things" });
    expect(nav).toHaveClass("doc-toc", "md:w-60");
    expect(within(nav).getAllByRole("listitem")).toHaveLength(2);
  });

  it("opens the list on toggle, which controls it", async () => {
    const user = userEvent.setup();
    const toggle = renderRail();
    const list = screen.getByRole("list");

    expect(list.id).not.toBe("");
    expect(toggle).toHaveAttribute("aria-controls", list.id);
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("ends the toggle's row in what it is given", () => {
    render(
      <RailNav label="Things" toggleLabel="Show things" toggleEnd={<span>3</span>}>
        <li>One</li>
      </RailNav>,
    );
    expect(screen.getByRole("button", { name: /Show things/ })).toContainElement(
      screen.getByText("3"),
    );
  });

  it("closes once a link is followed, not on a click elsewhere in the list", async () => {
    const user = userEvent.setup();
    const toggle = renderRail();
    await user.click(toggle);

    await user.click(screen.getByText("Two"));
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("link", { name: "One" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
