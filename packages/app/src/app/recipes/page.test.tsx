import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

// The view is covered by its own test
vi.mock("@/app/_components/recipes-view", () => ({
  RecipesView: () => <div data-testid="recipes-view" />,
}));

const { default: RecipesPage, metadata } = await import("./page");

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the recipes for search, credited to their route", () => {
    expect(metadata.title).toBe("Ice Cream Recipes");
    expect(metadata.alternates?.canonical).toBe("/recipes");
  });

  it("counts the built-in recipes and names their authors, within a search snippet", () => {
    const { recipeCount, recipeAuthors } = getEmbeddedDataSummary();
    expect(metadata.description).toContain(`${recipeCount} built-in ice cream recipes`);
    for (const author of recipeAuthors) expect(metadata.description).toContain(author);
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
  });
});

describe("RecipesPage", () => {
  it("renders the recipes browser", () => {
    render(<RecipesPage />);
    expect(screen.getByTestId("recipes-view")).toBeInTheDocument();
  });
});
