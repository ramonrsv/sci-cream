import "@testing-library/jest-dom/vitest";

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { getEmbeddedDataSummary } from "@/lib/sci-cream/embedded-data";

import IngredientsLayout, { metadata } from "./layout";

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

describe("IngredientsLayout", () => {
  it("renders the page as is", () => {
    render(
      <IngredientsLayout>
        <p>page</p>
      </IngredientsLayout>,
    );
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});
