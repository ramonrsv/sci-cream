import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import NotFound, { metadata } from "./not-found";

afterEach(() => cleanup());

describe("NotFound", () => {
  it("says the page wasn't found", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(metadata.title).toBe("Page Not Found");
  });

  it("links to the recipe and ingredient searches, and the home page", () => {
    render(<NotFound />);
    expect(screen.getByRole("link", { name: "recipes" })).toHaveAttribute("href", "/recipes");
    expect(screen.getByRole("link", { name: "ingredients" })).toHaveAttribute(
      "href",
      "/ingredients",
    );
    expect(screen.getByRole("link", { name: "home page" })).toHaveAttribute("href", "/");
  });
});
