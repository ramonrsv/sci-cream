import { describe, it, expect } from "vitest";

import {
  builtInIngredientUrl,
  parseBuiltInIngredientLink,
  parseBuiltInRecipeLink,
  builtInRecipeEmbedUrl,
  builtInRecipeUrl,
} from "@/lib/built-in-link";

const ORIGIN = "https://x.test";

/** The params of a link by name to `path`, naming `params`, as the page it opens reads them. */
function paramsOf(path: string, params: Record<string, string>): URLSearchParams {
  return new URL(`${ORIGIN}${path}?${new URLSearchParams(params).toString()}`).searchParams;
}

/** Names with every character built-in names use that a URL gives a meaning of its own. */
const AWKWARD_NAMES = [
  "35% Cream",
  "White Cream, -11°C",
  "Cocoa Powder, 22/24% Fat",
  "Fish & Chips' (Mix) + Salt.",
];

describe("recipe links", () => {
  it("goes to the recipe's page", () => {
    expect(builtInRecipeUrl({ name: "Vanilla Ice Cream", author: "Dana Cree" }, ORIGIN)).toBe(
      "https://x.test/recipes/dana-cree/vanilla-ice-cream",
    );
  });

  it("refuses a recipe without an author, as its page's path needs one", () => {
    expect(() => builtInRecipeUrl({ name: "My Base" }, ORIGIN)).toThrow(/has no author/);
  });

  it("embeds the recipe's page's embed", () => {
    expect(builtInRecipeEmbedUrl({ name: "Vanilla Ice Cream", author: "Dana Cree" }, ORIGIN)).toBe(
      "https://x.test/share/embed/recipes/dana-cree/vanilla-ice-cream",
    );
  });

  it.each(AWKWARD_NAMES)("parses %j back to the recipe's entry id", (name) => {
    const link = parseBuiltInRecipeLink(paramsOf("/recipes", { name, author: "A & B" }));
    expect(link?.id).toBe(`A & B: ${name}`);
  });

  it("parses a recipe without an author to its name", () => {
    expect(parseBuiltInRecipeLink(paramsOf("/recipes", { name: "My Base" }))?.id).toBe("My Base");
  });

  it("names the recipe and its author in its notice for no such recipe", () => {
    const params = new URLSearchParams({ name: "Vanilla", author: "Dana Cree" });
    expect(parseBuiltInRecipeLink(params)?.notFoundText).toBe(
      'No built-in recipe named "Vanilla" by Dana Cree.',
    );
  });

  it("names no author in its notice for a recipe without one", () => {
    const params = new URLSearchParams({ name: "Vanilla" });
    expect(parseBuiltInRecipeLink(params)?.notFoundText).toBe(
      'No built-in recipe named "Vanilla".',
    );
  });

  it("reads no link from params without a name", () => {
    expect(parseBuiltInRecipeLink(new URLSearchParams({ author: "Dana Cree" }))).toBeUndefined();
  });
});

describe("ingredient links", () => {
  it("goes to the ingredient's page", () => {
    expect(builtInIngredientUrl("35% Cream", ORIGIN)).toBe("https://x.test/ingredients/35-cream");
  });

  it.each(AWKWARD_NAMES)("parses %j back to the ingredient's name", (name) => {
    expect(parseBuiltInIngredientLink(paramsOf("/ingredients", { name }))?.id).toBe(name);
  });

  it("names the ingredient in its notice for no such ingredient", () => {
    expect(parseBuiltInIngredientLink(new URLSearchParams({ name: "Saffron" }))?.notFoundText).toBe(
      'No built-in ingredient named "Saffron".',
    );
  });

  it("reads no link from params without a name", () => {
    expect(parseBuiltInIngredientLink(new URLSearchParams())).toBeUndefined();
  });
});
