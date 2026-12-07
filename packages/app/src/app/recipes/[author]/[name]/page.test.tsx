import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { recipeEntryId, type RecipeEntryJson } from "@workspace/sci-cream";

import { builtInRecipeMetadata, builtInRecipeParams } from "@/lib/entry-pages";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

// The viewer is covered by its own test; this stub shows what it was given
vi.mock("@/app/_components/recipe-share-viewer", () => ({
  ShareViewer: ({ embed = false, builtIn }: { embed?: boolean; builtIn?: RecipeEntryJson }) => (
    <div
      data-testid="share-viewer"
      data-embed={String(embed)}
      data-recipe={builtIn && recipeEntryId(builtIn)}
    />
  ),
}));

const page = await import("./page");
const { default: BuiltInRecipePage, generateStaticParams, generateMetadata } = page;

const PARAMS = { author: "underbelly", name: "standard-base" };

afterEach(() => cleanup());

describe("generateStaticParams", () => {
  it("prerenders every built-in recipe's page, and no other path", async () => {
    expect(await generateStaticParams()).toEqual(builtInRecipeParams());
    expect(page.dynamicParams).toBe(false);
  });
});

describe("generateMetadata", () => {
  it("describes the recipe the params name", async () => {
    expect(await generateMetadata({ params: Promise.resolve(PARAMS) })).toEqual(
      builtInRecipeMetadata({ name: "Standard Base", author: "Underbelly" }),
    );
  });
});

describe("BuiltInRecipePage", () => {
  it("gives the share viewer the recipe the params name", async () => {
    render(await BuiltInRecipePage({ params: Promise.resolve(PARAMS) }));

    const viewer = screen.getByTestId("share-viewer");
    expect(viewer).toHaveAttribute("data-recipe", "Underbelly: Standard Base");
    expect(viewer).toHaveAttribute("data-embed", "false");
  });

  it("gives the 404 for params naming no built-in recipe", async () => {
    const params = Promise.resolve({ author: "underbelly", name: "no-such-recipe" });
    await expect(BuiltInRecipePage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
