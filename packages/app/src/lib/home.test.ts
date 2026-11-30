import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

import { allRecipeEntries, allSpecEntries, isSpecEntryAlias } from "@workspace/sci-cream";

import { CRATES_IO_URL, REPO_URL, getEmbeddedDataSummary, getLatestReleases } from "./home";

/** A package's version, as its own `package.json` records it. */
function packageVersion(pkg: string): string {
  const file = path.join(process.cwd(), "..", pkg, "package.json");
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { version: string }).version;
}

describe("getEmbeddedDataSummary", () => {
  it("counts the recipes and ingredients that the Recipes and Ingredients pages list", () => {
    const summary = getEmbeddedDataSummary();
    expect(summary.recipeCount).toBe(allRecipeEntries.length);
    expect(summary.ingredientCount).toBe(allSpecEntries.length);
  });

  it("counts the ingredients with a definition of their own apart, leaving out the aliases", () => {
    const summary = getEmbeddedDataSummary();
    const aliases = allSpecEntries.filter(isSpecEntryAlias).length;
    expect(aliases).toBeGreaterThan(0);
    expect(summary.nonAliasIngredientCount).toBe(summary.ingredientCount - aliases);
  });

  it("names every recipe author once, alphabetically", () => {
    const { recipeAuthors } = getEmbeddedDataSummary();
    const authors = new Set(allRecipeEntries.map(({ author }) => author).filter(Boolean));
    expect(recipeAuthors).toEqual([...authors].sort((a, b) => a!.localeCompare(b!)));
  });
});

describe("getLatestReleases", () => {
  // `cargo release` bumps a package's version and its changelog in the same commit
  it("reads each package's own changelog", () => {
    const { app, crate } = getLatestReleases();
    expect(app.version).toBe(packageVersion("app"));
    expect(crate.version).toBe(packageVersion("sci-cream"));
  });

  it("links the app's release to its notes on GitHub, the crate's to its crates.io version", () => {
    const { app, crate } = getLatestReleases();
    expect(app.url).toBe(`${REPO_URL}/releases/tag/app-v${app.version}`);
    expect(crate.url).toBe(`https://crates.io/crates/sci-cream/${crate.version}`);
    expect(CRATES_IO_URL).toBe("https://crates.io/crates/sci-cream");
  });
});
