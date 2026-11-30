import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

// The view is covered by its own test
vi.mock("@/app/_components/ingredients-view", () => ({
  IngredientsView: () => <div data-testid="ingredients-view" />,
}));

const { default: IngredientsPage, metadata } = await import("./page");

afterEach(() => cleanup());

describe("metadata", () => {
  it("titles the ingredients for search, credited to their route", () => {
    expect(metadata.title).toBe("Ice Cream Ingredients");
    expect(metadata.alternates?.canonical).toBe("/ingredients");
  });

  it("counts the built-in ingredients, within a search snippet", () => {
    const { nonAliasIngredientCount } = getEmbeddedDataSummary();
    expect(metadata.description).toContain(`${nonAliasIngredientCount} ice cream ingredients`);
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
  });
});

describe("IngredientsPage", () => {
  it("renders the ingredients browser", () => {
    render(<IngredientsPage />);
    expect(screen.getByTestId("ingredients-view")).toBeInTheDocument();
  });
});
