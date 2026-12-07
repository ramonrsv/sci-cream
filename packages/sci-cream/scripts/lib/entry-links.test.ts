import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

import { parseDataSource } from "./data-entries";
import { DATA_DIRS, DATA_PAGES, entryAppUrl, entryUrlsOf, readEntryUrls } from "./entry-links";
import { SITE_ROOT, brokenAnchors } from "./rustdoc-html";

const PKG_ROOT = path.resolve(import.meta.dirname, "../..");

/** A section of a rendered data page: an `h3` with `id`, titled `title`. */
const section = (id: string, title: string) => ({
  heading: { type: "element", tagName: "h3", properties: { id } },
  title,
});

describe("entryAppUrl", () => {
  test("goes to an ingredient's page, by its name's slug", () => {
    expect(entryAppUrl("ingredients", { name: "35% Cream" })).toBe("/ingredients/35-cream");
  });

  test("goes to an alias's page, by the name it goes by", () => {
    expect(entryAppUrl("ingredients", { alias: "Whole Milk" })).toBe("/ingredients/whole-milk");
  });

  test("gives a path any name can go in, by its slug", () => {
    expect(entryAppUrl("ingredients", { name: "Goff & Hartel (UK), 1/2 + 100° 'x'" })).toBe(
      "/ingredients/goff-hartel-uk-1-2-100-x",
    );
  });

  test("goes to a recipe's page, under its author's", () => {
    expect(entryAppUrl("recipes", { name: "Standard Base", author: "Underbelly" })).toBe(
      "/recipes/underbelly/standard-base",
    );
  });

  test("throws for a recipe without an author, as its page's path needs one", () => {
    expect(() => entryAppUrl("recipes", { name: "Standard Base" })).toThrow(
      /'Standard Base' has no author/,
    );
  });
});

describe("entryUrlsOf", () => {
  const page = DATA_PAGES.ingredients;

  test("maps each section's URL on the site to its entry's app page", () => {
    const urls = entryUrlsOf(
      "ingredients",
      page,
      [section("whole-milk", "Whole Milk"), section("35-cream", "35% Cream")],
      [{ alias: "Whole Milk" }, { name: "35% Cream" }],
    );
    expect([...urls]).toEqual([
      [`${SITE_ROOT}/${page}#whole-milk`, "/ingredients/whole-milk"],
      [`${SITE_ROOT}/${page}#35-cream`, "/ingredients/35-cream"],
    ]);
  });

  test("matches a title as rustdoc's smart punctuation renders it", () => {
    const urls = entryUrlsOf(
      "ingredients",
      page,
      [section("lindts", "Lindt’s Milk")],
      [{ name: "Lindt's Milk" }],
    );
    expect([...urls.values()]).toEqual(["/ingredients/lindts-milk"]);
  });

  test("throws for a section no entry names", () => {
    expect(() =>
      entryUrlsOf("ingredients", page, [section("gone", "Gone")], [{ name: "Whole Milk" }]),
    ).toThrow(/renders 'Gone', which no entry names/);
  });

  test("throws for two entries of one name", () => {
    expect(() =>
      entryUrlsOf("ingredients", page, [], [{ name: "Whole Milk" }, { alias: "Whole Milk" }]),
    ).toThrow(/two entries named 'Whole Milk'/);
  });

  test("throws for a heading with no id", () => {
    const heading = { type: "element", tagName: "h3" };
    expect(() =>
      entryUrlsOf(
        "ingredients",
        page,
        [{ heading, title: "Whole Milk" }],
        [{ name: "Whole Milk" }],
      ),
    ).toThrow(/'Whole Milk' on .* has no id/);
  });
});

describe("the rendered docs", () => {
  const urls = readEntryUrls();

  /** The number of entries the data sources define. */
  const entryCount = DATA_DIRS.flatMap((dir) => {
    const base = path.join(PKG_ROOT, "data", dir);
    return fs
      .readdirSync(base)
      .filter((file) => file.endsWith(".md"))
      .flatMap((file) => parseDataSource(fs.readFileSync(path.join(base, file), "utf8")).entries);
  }).length;

  test("have a section for every entry, each going to an app page of its own", () => {
    expect(entryCount).toBeGreaterThan(0);
    expect(urls.size).toBe(entryCount);
    expect(new Set(urls.values()).size).toBe(entryCount);
  });

  test("have every section's id on its page", () => {
    const sections = [...urls.keys()].map((url) => ({ text: "", url }));
    expect(brokenAnchors(sections)).toEqual([]);
  });

  test("send an alias's section, an ingredient's, and a recipe's to their app pages", () => {
    const ingredients = `${SITE_ROOT}/${DATA_PAGES.ingredients}`;
    const recipes = `${SITE_ROOT}/${DATA_PAGES.recipes}`;
    expect(urls.get(`${ingredients}#whole-milk`)).toBe("/ingredients/whole-milk");
    expect(urls.get(`${ingredients}#goff--hartel-unsalted-butter`)).toBe(
      "/ingredients/goff-hartel-unsalted-butter",
    );
    expect(urls.get(`${recipes}#standard-base`)).toBe("/recipes/underbelly/standard-base");
  });
});
