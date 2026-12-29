import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { Byline } from "./byline";

const JANE = { name: "Jane Doe", url: "https://example.com/jane" };

afterEach(() => cleanup());

describe("Byline", () => {
  it("credits the author, linked to their page", () => {
    render(<Byline author={JANE} />);
    const link = screen.getByRole("link", { name: "Jane Doe" });
    expect(link).toHaveAttribute("href", JANE.url);
    expect(link).toHaveAttribute("rel", "author");
  });

  it("names an author without a page, unlinked", () => {
    const { container } = render(<Byline author={{ name: "Anonymous" }} />);
    expect(container).toHaveTextContent("By Anonymous");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows when the post was published and last revised, each machine-readable", () => {
    const { container } = render(<Byline author={JANE} date="2026-05-01" updated="2026-06-15" />);
    expect(container).toHaveTextContent("By Jane Doe · 2026-05-01 · Updated 2026-06-15");
    expect(screen.getByText("2026-05-01")).toHaveAttribute("datetime", "2026-05-01");
    expect(screen.getByText("2026-06-15")).toHaveAttribute("datetime", "2026-06-15");
  });

  it("leaves out the dates a post doesn't have", () => {
    const { container } = render(<Byline author={JANE} date="2026-05-01" />);
    expect(container).toHaveTextContent(/^By Jane Doe · 2026-05-01$/);
  });

  it("shows only the last revision for an article without a publication date", () => {
    const { container } = render(<Byline author={JANE} updated="2026-06-15" />);
    expect(container).toHaveTextContent(/^By Jane Doe · Updated 2026-06-15$/);
  });

  it("shows no date for a post that has none", () => {
    const { container } = render(<Byline author={JANE} />);
    expect(container).toHaveTextContent(/^By Jane Doe$/);
  });
});
