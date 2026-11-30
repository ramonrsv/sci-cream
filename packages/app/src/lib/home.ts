/**
 * What the home page shows from the crate and the repo, gathered on the server: the embedded
 * data's counts and the latest releases.
 *
 * Server-only: it reads both changelogs from disk. The page is static, so this runs once, at build
 * time.
 */

import path from "path";

import { allRecipeEntries, allSpecEntries, getNonAliasIngredientSpecs } from "@workspace/sci-cream";

import { readLatestRelease, type Release } from "@/lib/changelog";

/** The repository on GitHub, where the release notes live. */
export const REPO_URL = "https://github.com/ramonrsv/sci-cream";

/** The crate's page on crates.io, where it is published. */
export const CRATES_IO_URL = "https://crates.io/crates/sci-cream";

/** What the built-in data holds, as the Recipes and Ingredients pages list it. */
export interface EmbeddedDataSummary {
  recipeCount: number;
  /** Authors of the built-in recipes, in alphabetical order. */
  recipeAuthors: string[];
  /** Every ingredient entry, aliases included, as the Ingredients page lists them. */
  ingredientCount: number;
  /** The ingredients with a definition of their own: every entry but the aliases. */
  nonAliasIngredientCount: number;
}

/** Count the embedded recipes and ingredients, and name the recipes' authors. */
export function getEmbeddedDataSummary(): EmbeddedDataSummary {
  const authors = new Set(allRecipeEntries.flatMap(({ author }) => (author ? [author] : [])));
  return {
    recipeCount: allRecipeEntries.length,
    recipeAuthors: [...authors].sort((a, b) => a.localeCompare(b)),
    ingredientCount: allSpecEntries.length,
    nonAliasIngredientCount: getNonAliasIngredientSpecs().length,
  };
}

/** A package's latest release, and where it is published. */
export interface PackageRelease extends Release {
  /** The package's name, as the page shows it. */
  name: string;
  /** The release's page: the app's notes on GitHub, or the crate's version on crates.io. */
  url: string;
}

/** The app's and the crate's latest releases, from the changelog each package keeps. */
export function getLatestReleases(): { app: PackageRelease; crate: PackageRelease } {
  // `cwd` is the app's package root, beside the crate's, as for `content/` and `public/`.
  const latest = (pkg: string) =>
    readLatestRelease(path.join(process.cwd(), "..", pkg, "CHANGELOG.md"));
  const app = latest("app");
  const crate = latest("sci-cream");

  return {
    app: { ...app, name: "Sci-Cream app", url: `${REPO_URL}/releases/tag/app-v${app.version}` },
    crate: { ...crate, name: "crates.io", url: `${CRATES_IO_URL}/${crate.version}` },
  };
}
