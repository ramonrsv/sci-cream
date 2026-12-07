import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { specEntryName, type SpecEntryJson } from "@workspace/sci-cream";

import {
  builtInIngredientAt,
  builtInIngredientMetadata,
  builtInIngredientParams,
} from "@/lib/entry-pages";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

// The viewer is covered by its own test; this stub shows what it was given
vi.mock("@/app/_components/ingredient-share-viewer", () => ({
  IngredientShareViewer: ({ builtIn }: { builtIn: SpecEntryJson }) => (
    <div data-testid="ingredient-share-viewer" data-ingredient={specEntryName(builtIn)} />
  ),
}));

const page = await import("./page");
const { default: BuiltInIngredientPage, generateStaticParams, generateMetadata } = page;

const PARAMS = { slug: "cocoa-powder-10-12-fat" };

afterEach(() => cleanup());

describe("generateStaticParams", () => {
  it("prerenders every built-in ingredient's page, and no other path", async () => {
    expect(await generateStaticParams()).toEqual(builtInIngredientParams());
    expect(page.dynamicParams).toBe(false);
  });
});

describe("generateMetadata", () => {
  it("describes the ingredient the params name", async () => {
    expect(await generateMetadata({ params: Promise.resolve(PARAMS) })).toEqual(
      builtInIngredientMetadata(builtInIngredientAt(PARAMS)),
    );
  });
});

describe("BuiltInIngredientPage", () => {
  it("gives the ingredient share viewer the ingredient the params name", async () => {
    render(await BuiltInIngredientPage({ params: Promise.resolve(PARAMS) }));

    expect(screen.getByTestId("ingredient-share-viewer")).toHaveAttribute(
      "data-ingredient",
      "Cocoa Powder, 10/12% Fat",
    );
  });

  it("gives the 404 for params naming no built-in ingredient", async () => {
    const params = Promise.resolve({ slug: "no-such-ingredient" });
    await expect(BuiltInIngredientPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
