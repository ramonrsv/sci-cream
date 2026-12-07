/**
 * Where the app opens each built-in entry, for a link to the entry's section on a data page.
 *
 * `src/docs.rs` renders the data files, `data/{ingredients,recipes}/*.md`, on the
 * `docs::ingredients` and `docs::recipes` pages, each entry an `h3` section with an id rustdoc
 * derives from its name. A note, or a chapter of the Reference, links to one as
 * `[Whole Milk](crate::docs::ingredients#whole-milk)`, which rustdoc resolves to that section. The
 * app has a page of its own for each entry, where its composition and share links are, and links
 * that name an entry go there instead: `/ingredients/<name>`, or `/recipes/<author>/<name>`, by the
 * {@link entrySlug} of each.
 *
 * Those are the paths of the app's pages, which its `lib/entry-pages.ts` serves, so the format is
 * shared with it: changing one breaks the other's links.
 */
import fs from "node:fs";
import path from "node:path";

import { entrySlug } from "../../src/ts/slug";
import { type Entry, entryLabel, parseDataSource } from "./data-entries";
import { type Section, SITE_ROOT, comparable, readDocblock, splitSections } from "./rustdoc-html";

const PKG_ROOT = path.resolve(import.meta.dirname, "../..");

/** The data directories, `data/<dir>`, each with a page of its own on the rendered docs. */
export const DATA_DIRS = ["ingredients", "recipes"] as const;

/** One of the {@link DATA_DIRS}. */
export type DataDir = (typeof DATA_DIRS)[number];

/** The page `src/docs.rs` renders each data directory's notes on. */
export const DATA_PAGES = {
  ingredients: "sci_cream/docs/ingredients/index.html",
  recipes: "sci_cream/docs/recipes/index.html",
} as const satisfies Record<DataDir, string>;

/** Where the app opens each built-in entry, by the site URL of the entry's section on its page. */
export type EntryUrls = ReadonlyMap<string, string>;

/**
 * The app's page for `entry` of `dir`: an ingredient's by its name, a recipe's by its author and
 * name, which every built-in recipe has, as `lib/entry-pages.ts` in the app serves them.
 */
export function entryAppUrl(dir: DataDir, entry: Entry): string {
  const name = entrySlug(entryLabel(entry));
  if (dir === "ingredients") return `/ingredients/${name}`;

  const { author } = entry;
  if (typeof author !== "string") {
    throw new Error(`The recipe '${entryLabel(entry)}' has no author`);
  }
  return `/recipes/${entrySlug(author)}/${name}`;
}

/**
 * Where the app opens each of `entries`, the ones of `dir`, by the site URL of its section on the
 * rendered `page`, whose entry headings `sections` lists, matched to entries by name. A heading no
 * entry names, or two entries of one name, is an error.
 */
export function entryUrlsOf(
  dir: DataDir,
  page: string,
  sections: Pick<Section, "heading" | "title">[],
  entries: Entry[],
): Map<string, string> {
  const byName = new Map<string, Entry>();
  for (const entry of entries) {
    const key = comparable(entryLabel(entry));
    if (byName.has(key)) throw new Error(`The ${dir} define two entries named '${key}'`);
    byName.set(key, entry);
  }

  const urls = new Map<string, string>();
  for (const { heading, title } of sections) {
    const id = heading.properties?.id;
    if (typeof id !== "string") throw new Error(`The heading '${title}' on ${page} has no id`);

    const entry = byName.get(comparable(title));
    if (entry === undefined) throw new Error(`${page} renders '${title}', which no entry names`);
    urls.set(`${SITE_ROOT}/${page}#${id}`, entryAppUrl(dir, entry));
  }
  return urls;
}

/** The entries `data/<dir>/*.md` define, as `gen-data.ts` reads them. */
function readEntries(dir: DataDir): Entry[] {
  const base = path.join(PKG_ROOT, "data", dir);
  return fs
    .readdirSync(base)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .flatMap((file) => parseDataSource(fs.readFileSync(path.join(base, file), "utf8")).entries);
}

/** {@link entryUrlsOf} every data entry, from the rendered data pages. */
export function readEntryUrls(): EntryUrls {
  const urls = new Map<string, string>();
  for (const dir of DATA_DIRS) {
    const page = DATA_PAGES[dir];
    const sections = splitSections(readDocblock(page), ({ tagName }) => tagName === "h3");
    for (const [url, appUrl] of entryUrlsOf(dir, page, sections, readEntries(dir))) {
      urls.set(url, appUrl);
    }
  }
  return urls;
}
