import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";

import { builtInAuthorAt, builtInAuthorMetadata, builtInAuthorParams } from "@/lib/entry-pages";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const page = await import("./page");
const { default: BuiltInAuthorPage, generateStaticParams, generateMetadata } = page;

const PARAMS = { author: "underbelly" };

afterEach(() => cleanup());

describe("generateStaticParams", () => {
  it("prerenders every built-in recipe author's page, and no other path", () => {
    expect(generateStaticParams()).toEqual(builtInAuthorParams());
    expect(page.dynamicParams).toBe(false);
  });
});

describe("generateMetadata", () => {
  it("describes the author the params name", async () => {
    expect(await generateMetadata({ params: Promise.resolve(PARAMS) })).toEqual(
      builtInAuthorMetadata(builtInAuthorAt(PARAMS)),
    );
  });
});

describe("BuiltInAuthorPage", () => {
  it("is titled by the author", async () => {
    render(await BuiltInAuthorPage({ params: Promise.resolve(PARAMS) }));

    // Anchored at the start only: the title's permalink adds to its name
    expect(
      screen.getByRole("heading", { level: 1, name: /^Recipes by Underbelly/ }),
    ).toBeInTheDocument();
  });

  it("lists the author's recipes in its rail, each linking to its page", async () => {
    render(await BuiltInAuthorPage({ params: Promise.resolve(PARAMS) }));

    const rail = screen.getByRole("navigation", { name: "Recipes" });
    const links = within(rail).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(
      builtInAuthorAt(PARAMS).recipes.map(({ name }) => name),
    );
    expect(screen.getByRole("link", { name: "Standard Base" })).toHaveAttribute(
      "href",
      "/recipes/underbelly/standard-base",
    );
  });

  it("shows the author's data file intro in full, as its body", async () => {
    render(await BuiltInAuthorPage({ params: Promise.resolve(PARAMS) }));

    const intro = screen.getByRole("article");
    expect(within(intro).getByText(/These are recipes from Underbelly's/)).toBeVisible();
    expect(within(intro).getByRole("link", { name: "ice cream blog" })).toBeVisible();
  });

  it("shows the intro's app-only images where they stand, as below the title", async () => {
    render(await BuiltInAuthorPage({ params: Promise.resolve(PARAMS) }));

    const image = screen.getByRole("img", { name: "Underbelly Logo" });
    const title = screen.getByRole("heading", { level: 1 });
    const intro = screen.getByText(/These are recipes from Underbelly's/);
    expect(title.compareDocumentPosition(image)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(image.compareDocumentPosition(intro)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("leads back to the search", async () => {
    render(await BuiltInAuthorPage({ params: Promise.resolve(PARAMS) }));

    expect(screen.getByRole("link", { name: "All recipes" })).toHaveAttribute("href", "/recipes");
  });

  it("gives the 404 for params naming no built-in recipe author", async () => {
    const params = Promise.resolve({ author: "nobody" });
    await expect(BuiltInAuthorPage({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
