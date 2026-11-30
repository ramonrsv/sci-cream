import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

import RecipesLayout, { metadata } from "./layout";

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

describe("RecipesLayout", () => {
  it("renders the page as is", () => {
    render(
      <RecipesLayout>
        <p>page</p>
      </RecipesLayout>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});
