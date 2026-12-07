import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

import { recipeEntryId, type RecipeEntryJson } from "@workspace/sci-cream";

import { builtInRecipeEmbedMetadata, builtInRecipeParams } from "@/lib/entry-pages";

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
const { default: BuiltInRecipeEmbedPage, generateStaticParams, generateMetadata } = page;

const PARAMS = { author: "underbelly", name: "standard-base" };

afterEach(() => cleanup());

describe("generateStaticParams", () => {
  it("prerenders every built-in recipe's embed, and no other path", async () => {
    expect(await generateStaticParams()).toEqual(builtInRecipeParams());
    expect(page.dynamicParams).toBe(false);
  });
});

describe("generateMetadata", () => {
  it("titles the embed by the recipe the params name, out of search indexes", async () => {
    expect(await generateMetadata({ params: Promise.resolve(PARAMS) })).toEqual(
      builtInRecipeEmbedMetadata({ name: "Standard Base", author: "Underbelly" }),
    );
  });
});

describe("BuiltInRecipeEmbedPage", () => {
  it("gives the share viewer's embed the recipe the params name", async () => {
    render(await BuiltInRecipeEmbedPage({ params: Promise.resolve(PARAMS) }));

    const viewer = screen.getByTestId("share-viewer");
    expect(viewer).toHaveAttribute("data-recipe", "Underbelly: Standard Base");
    expect(viewer).toHaveAttribute("data-embed", "true");
  });

  it("gives the 404 for params naming no built-in recipe", async () => {
    const params = Promise.resolve({ author: "nobody", name: "standard-base" });
    await expect(BuiltInRecipeEmbedPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
