import { describe, it, expect } from "vitest";

import { builtInIngredientUrl, builtInRecipeEmbedUrl, builtInRecipeUrl } from "@/lib/built-in-link";

const ORIGIN = "https://x.test";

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
});

describe("ingredient links", () => {
  it("goes to the ingredient's page", () => {
    expect(builtInIngredientUrl("35% Cream", ORIGIN)).toBe("https://x.test/ingredients/35-cream");
  });
});
