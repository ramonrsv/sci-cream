import { describe, it, expect, vi } from "vitest";

import {
  allRecipeEntries,
  allSpecEntries,
  entrySlug,
  recipeEntryId,
  recipeEntryIntro,
  specEntryIntro,
  specEntryName,
} from "@workspace/sci-cream";

import {
  builtInAuthorAt,
  builtInAuthorMetadata,
  builtInAuthorParams,
  builtInAuthorPath,
  builtInAuthors,
  builtInIngredientAt,
  builtInIngredientMetadata,
  builtInIngredientParams,
  builtInIngredientPath,
  builtInRecipeAt,
  builtInRecipeEmbedMetadata,
  builtInRecipeEmbedPath,
  builtInRecipeMetadata,
  builtInRecipeParams,
  builtInRecipePath,
} from "@/lib/entry-pages";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const STANDARD_BASE = { name: "Standard Base", author: "Underbelly" };

describe("builtInRecipePath", () => {
  it("is the recipe's author slug, then its name slug, under /recipes", () => {
    expect(builtInRecipePath(STANDARD_BASE)).toBe("/recipes/underbelly/standard-base");
    expect(builtInRecipePath({ name: "White Cream, -11°C", author: "Corvitto" })).toBe(
      "/recipes/corvitto/white-cream-11-c",
    );
  });

  it("throws for a recipe with no author, as no built-in lacks one", () => {
    expect(() => builtInRecipePath({ name: "My Base" })).toThrow(
      'Built-in recipe "My Base" has no author',
    );
  });
});

describe("builtInRecipeEmbedPath", () => {
  it("is the page's path under /share/embed", () => {
    expect(builtInRecipeEmbedPath(STANDARD_BASE)).toBe(
      "/share/embed/recipes/underbelly/standard-base",
    );
  });
});

describe("builtInRecipeParams", () => {
  it("gives every built-in recipe's page, each finding its recipe", () => {
    const params = builtInRecipeParams();
    expect(params.map((p) => recipeEntryId(builtInRecipeAt(p)))).toEqual(
      allRecipeEntries.map(recipeEntryId),
    );
  });
});

describe("builtInRecipeAt", () => {
  it("finds the recipe whose page has the params", () => {
    const recipe = builtInRecipeAt({ author: "underbelly", name: "standard-base" });
    expect(recipeEntryId(recipe)).toBe("Underbelly: Standard Base");
  });

  it("gives the 404 for params no built-in recipe's page has", () => {
    expect(() => builtInRecipeAt({ author: "underbelly", name: "no-such-recipe" })).toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(() => builtInRecipeAt({ author: "nobody", name: "standard-base" })).toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});

describe("builtInRecipeMetadata", () => {
  it("titles the page by the recipe and its author, credited to its path", () => {
    const metadata = builtInRecipeMetadata(STANDARD_BASE);
    expect(metadata.title).toBe("Standard Base by Underbelly");
    expect(metadata.alternates?.canonical).toBe("/recipes/underbelly/standard-base");
    expect(metadata.description).toContain("Standard Base, a recipe by Underbelly");
  });

  it("describes every built-in recipe within a search snippet", () => {
    for (const recipe of allRecipeEntries) {
      expect(builtInRecipeMetadata(recipe).description?.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("builtInRecipeEmbedMetadata", () => {
  it("titles the embed as its page, and keeps it out of search indexes", () => {
    expect(builtInRecipeEmbedMetadata(STANDARD_BASE)).toEqual({
      title: "Standard Base by Underbelly",
      robots: { index: false },
    });
  });
});

describe("builtInAuthorPath", () => {
  it("is the recipe's author slug under /recipes", () => {
    expect(builtInAuthorPath(STANDARD_BASE)).toBe("/recipes/underbelly");
    expect(builtInAuthorPath({ name: "Vanilla Ice Cream", author: "Dana Cree" })).toBe(
      "/recipes/dana-cree",
    );
  });

  it("throws for a recipe with no author, as no built-in lacks one", () => {
    expect(() => builtInAuthorPath({ name: "My Base" })).toThrow(
      'Built-in recipe "My Base" has no author',
    );
  });
});

describe("builtInAuthors", () => {
  it("gives each author once, with all their recipes, in data file order", () => {
    const authors = builtInAuthors();
    expect(authors.map(({ name }) => name)).toEqual([
      ...new Set(allRecipeEntries.map(({ author }) => author)),
    ]);
    expect(authors.flatMap(({ recipes }) => recipes.map(recipeEntryId))).toEqual(
      allRecipeEntries.map(recipeEntryId),
    );
    for (const { name, path, recipes } of authors) {
      expect(path).toBe(`/recipes/${entrySlug(name)}`);
      for (const recipe of recipes) expect(recipe.author).toBe(name);
    }
  });

  it("gives each author their data file's intro", () => {
    for (const { name, intro } of builtInAuthors()) expect(intro.title).toBe(`${name} Recipes`);
  });

  it("refuses an author whose data file has no intro", async () => {
    vi.resetModules();
    vi.doMock("@workspace/sci-cream", async (importOriginal) => ({
      ...(await importOriginal<typeof import("@workspace/sci-cream")>()),
      recipeEntryIntro: () => undefined,
    }));

    const { builtInAuthors: authorsOfMock } = await import("@/lib/entry-pages");
    expect(() => authorsOfMock()).toThrow(
      `Built-in recipe author "${allRecipeEntries[0].author}" has no data file intro`,
    );

    vi.doUnmock("@workspace/sci-cream");
    vi.resetModules();
  });
});

describe("builtInAuthorParams", () => {
  it("gives every built-in recipe author's page, each finding its author", () => {
    const params = builtInAuthorParams();
    expect(params.map((p) => builtInAuthorAt(p).name)).toEqual(
      builtInAuthors().map(({ name }) => name),
    );
  });
});

describe("builtInAuthorAt", () => {
  it("finds the author whose page has the params", () => {
    const author = builtInAuthorAt({ author: "dana-cree" });
    expect(author.name).toBe("Dana Cree");
    expect(author.path).toBe("/recipes/dana-cree");
    expect(author.recipes.map(({ name }) => name)).toEqual([
      "Blank Slate Custard Ice Cream",
      "Vanilla Ice Cream",
    ]);
  });

  it("gives the 404 for params no built-in recipe author's page has", () => {
    expect(() => builtInAuthorAt({ author: "nobody" })).toThrow("NEXT_NOT_FOUND");
    expect(() => builtInAuthorAt({ author: "Dana Cree" })).toThrow("NEXT_NOT_FOUND");
  });
});

describe("builtInAuthorMetadata", () => {
  it("titles the page by the author, counting their recipes, credited to its path", () => {
    const metadata = builtInAuthorMetadata(builtInAuthorAt({ author: "underbelly" }));
    expect(metadata.title).toBe("Recipes by Underbelly");
    expect(metadata.alternates?.canonical).toBe("/recipes/underbelly");
    expect(metadata.description).toContain("The 8 recipes by Underbelly");
  });

  it("describes every built-in recipe author within a search snippet", () => {
    for (const author of builtInAuthors()) {
      expect(builtInAuthorMetadata(author).description?.length).toBeLessThanOrEqual(160);
    }
  });
});

const COCOA_POWDER = "Cocoa Powder, 10/12% Fat";

describe("builtInIngredientPath", () => {
  it("is the ingredient's name slug under /ingredients", () => {
    expect(builtInIngredientPath(COCOA_POWDER)).toBe("/ingredients/cocoa-powder-10-12-fat");
    expect(builtInIngredientPath("Whole Milk")).toBe("/ingredients/whole-milk");
  });
});

describe("builtInIngredientParams", () => {
  it("gives every built-in ingredient's page, aliases included, each finding its ingredient", () => {
    const params = builtInIngredientParams();
    expect(params.map((p) => specEntryName(builtInIngredientAt(p)))).toEqual(
      allSpecEntries.map(specEntryName),
    );
  });
});

describe("builtInIngredientAt", () => {
  it("finds the ingredient whose page has the params", () => {
    expect(specEntryName(builtInIngredientAt({ slug: "cocoa-powder-10-12-fat" }))).toBe(
      COCOA_POWDER,
    );
  });

  it("finds an alias by its own name", () => {
    expect(specEntryName(builtInIngredientAt({ slug: "whole-milk" }))).toBe("Whole Milk");
  });

  it("gives the 404 for params no built-in ingredient's page has", () => {
    expect(() => builtInIngredientAt({ slug: "no-such-ingredient" })).toThrow("NEXT_NOT_FOUND");
  });
});

describe("builtInIngredientMetadata", () => {
  it("titles the page by the ingredient, credited to its path", () => {
    const metadata = builtInIngredientMetadata(
      builtInIngredientAt({ slug: "cocoa-powder-10-12-fat" }),
    );
    expect(metadata.title).toBe(COCOA_POWDER);
    expect(metadata.alternates?.canonical).toBe("/ingredients/cocoa-powder-10-12-fat");
    expect(metadata.description).toContain(`${COCOA_POWDER}, a built-in ingredient`);
  });

  it("describes every built-in ingredient within a search snippet", () => {
    for (const entry of allSpecEntries) {
      expect(builtInIngredientMetadata(entry).description?.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("the links in the built-in entries' notes", () => {
  /** An entry's comments, if it has any; an alias's type doesn't say it can. */
  const commentsOf = (entry: object) => (entry as { comments?: unknown }).comments;

  /** The notes: each entry's comments and its file's intro, as the app shows them. */
  const notes = [
    ...allSpecEntries.flatMap((entry) => [commentsOf(entry), specEntryIntro(entry)?.text]),
    ...allRecipeEntries.flatMap((entry) => [commentsOf(entry), recipeEntryIntro(entry)?.text]),
  ].filter((text): text is string => typeof text === "string");

  /** Every link in the notes to an entry's page in the app, which the crate writes. */
  const entryLinks = new Set(
    notes.flatMap((text) =>
      [...text.matchAll(/\]\((\/(?:ingredients|recipes)\/[^)\s]*)\)/g)].map(([, href]) => href),
    ),
  );

  it("link ingredients and recipes", () => {
    const hrefs = [...entryLinks];
    expect(hrefs.some((href) => href.startsWith("/ingredients/"))).toBe(true);
    expect(hrefs.some((href) => href.startsWith("/recipes/"))).toBe(true);
  });

  it("go to a built-in entry's page", () => {
    const pages = new Set([
      ...allSpecEntries.map((entry) => builtInIngredientPath(specEntryName(entry))),
      ...allRecipeEntries.map((entry) => builtInRecipePath(entry)),
    ]);
    expect([...entryLinks].filter((href) => !pages.has(href))).toEqual([]);
  });
});
