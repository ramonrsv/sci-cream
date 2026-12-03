import { describe, it, expect } from "vitest";

import {
  builtInIngredientUrl,
  parseBuiltInIngredientLink,
  parseBuiltInRecipeLink,
  builtInRecipeEmbedUrl,
  builtInRecipeUrl,
} from "@/lib/built-in-link";

const ORIGIN = "https://x.test";

/** A link's params, as the page it opens reads them. */
function paramsOf(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

/** Names with every character built-in names use that a URL gives a meaning of its own. */
const AWKWARD_NAMES = [
  "35% Cream",
  "White Cream, -11°C",
  "Cocoa Powder, 22/24% Fat",
  "Fish & Chips' (Mix) + Salt.",
];

describe("recipe links", () => {
  it("opens /recipes, naming the recipe and its author", () => {
    expect(builtInRecipeUrl({ name: "Vanilla Ice Cream", author: "Dana Cree" }, ORIGIN)).toBe(
      "https://x.test/recipes?name=Vanilla+Ice+Cream&author=Dana+Cree",
    );
  });

  it("names no author for a recipe without one", () => {
    expect(builtInRecipeUrl({ name: "My Base" }, ORIGIN)).toBe(
      "https://x.test/recipes?name=My+Base",
    );
  });

  it("embeds through the share viewer's embed, by the same params", () => {
    expect(builtInRecipeEmbedUrl({ name: "Vanilla Ice Cream", author: "Dana Cree" }, ORIGIN)).toBe(
      "https://x.test/share/embed?name=Vanilla+Ice+Cream&author=Dana+Cree",
    );
  });

  it.each(AWKWARD_NAMES)("parses %j back to the recipe's entry id", (name) => {
    const link = parseBuiltInRecipeLink(
      paramsOf(builtInRecipeUrl({ name, author: "A & B" }, ORIGIN)),
    );
    expect(link?.id).toBe(`A & B: ${name}`);
  });

  it("parses a recipe without an author to its name", () => {
    expect(
      parseBuiltInRecipeLink(paramsOf(builtInRecipeUrl({ name: "My Base" }, ORIGIN)))?.id,
    ).toBe("My Base");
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
  it("opens /ingredients, naming the ingredient", () => {
    expect(builtInIngredientUrl("35% Cream", ORIGIN)).toBe(
      "https://x.test/ingredients?name=35%25+Cream",
    );
  });

  it.each(AWKWARD_NAMES)("parses %j back to the ingredient's name", (name) => {
    expect(parseBuiltInIngredientLink(paramsOf(builtInIngredientUrl(name, ORIGIN)))?.id).toBe(name);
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
