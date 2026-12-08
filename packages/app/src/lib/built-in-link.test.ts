import { describe, it, expect } from "vitest";

import {
  builtInIngredientHref,
  builtInIngredientUrl,
  builtInRecipeEmbedUrl,
  builtInRecipeUrl,
} from "@/lib/built-in-link";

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

describe("the link to an ingredient from within the app", () => {
  const NONE = new Set<string>();

  it("opens a built-in ingredient's page, relative to the app", () => {
    expect(builtInIngredientHref("35% Cream", NONE)).toBe("/ingredients/35-cream");
  });

  it("opens an alias's page, as it is an entry of its own", () => {
    expect(builtInIngredientHref("Whole Milk", NONE)).toBe("/ingredients/whole-milk");
  });

  it.each(["", "My Own Ingredient", "35% cream"])(
    "gives none for %j, no built-in's name",
    (name) => {
      expect(builtInIngredientHref(name, NONE)).toBeUndefined();
    },
  );

  it("gives none for a built-in's name that the recipe's own specs define", () => {
    const own = new Set(["35% Cream"]);
    expect(builtInIngredientHref("35% Cream", own)).toBeUndefined();
    expect(builtInIngredientHref("Whole Milk", own)).toBe("/ingredients/whole-milk");
  });
});
