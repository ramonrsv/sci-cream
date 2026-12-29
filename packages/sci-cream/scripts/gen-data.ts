/**
 * Codegen: markdown data sources -> JSON consumed by the crate and the app.
 *
 * Source of truth is `data/{ingredients,recipes}/<name>.md`: a title, an optional intro, then the
 * entries, each a level-2 section:
 *
 *   # <title>
 *
 *   <intro: markdown notes on every entry below>
 *
 *   ## <name>
 *
 *   ```json
 *   { "category": "...", "<Spec>": { ... } }   // a `for` key instead marks an alias
 *   ```
 *
 *   <markdown comment body, may cite shared references via `[^N]` footnotes>
 *
 * For each category this emits, into a sibling `generated/` dir:
 *   - `generated/full/<name>.json` full entries WITH `comments` (footnotes resolved inline) — app
 *   - `generated/min/<name>.json`  the same entries WITHOUT `comments` — embedded into WASM binary
 *
 * and once per directory `generated/full/intros.json`, each file's title and resolved intro, by
 * file name, for the files with one — app.
 *
 * Footnote definitions are pulled from the bibliography, `docs/references/*.md`, under the rules of
 * `citeBibliography`; a citation with no matching definition is a hard error. The full pass also
 * writes the bibliography to `docs/generated/bibliography.json`, which the package's
 * `./bibliography` entry serves for the app's own pages to cite.
 *
 * Comments and intros also cite crate items the way rustdoc resolves them, e.g.
 * `[POD](crate::docs#pod)`. The app renders them outside rustdoc, where those are dead links, so
 * each is rewritten to the link rustdoc rendered for it on the data's `docs` page: into the app's
 * hosted copy at `/rustdoc/` (`lib/doc-links.ts`), into its Reference for an anchor on the crate's
 * own `docs` page (`lib/reference.ts`), or to its page for a built-in entry that a note names, as
 * in `[Whole Milk](crate::docs::ingredients#whole-milk)` (`lib/entry-links.ts`). A citation
 * rendered differently is a hard error.
 *
 * An intro can show images in the app that rustdoc and GitHub don't: `<!-- app-only: <img …> -->`
 * becomes the `<img>` it holds, whose root-relative `src` must name a file in the app's `public/`.
 *
 * The app's renderer prints other raw HTML as text, so comments and intros leave out HTML comments,
 * and each `<code>` group, an expression with links, becomes joined code spans
 * (`lib/raw-html.ts`). Any more raw HTML is a hard error.
 *
 * Those pages come from `pnpm doc:site`, and the crate only compiles once `generated/min/` holds a
 * file for every source `src/data/` embeds. `--min` writes that copy alone, reading no rendered
 * page, so `pnpm gen:data` can seed the crate, build the docs, then pair the links against them.
 *
 * Run `pnpm gen:data`, which builds the docs first, or this script directly after `pnpm doc:site`:
 * `node --import tsx scripts/gen-data.ts [--check | --min]`. With no flag it writes both variants;
 * `--min` writes only `generated/min/`; `--check` regenerates both (validating parsing, links, and
 * footnotes) without writing, and verifies the tracked `min/` files are up to date.
 */
import fs from "node:fs";
import path from "node:path";

import { type Bibliography, citeBibliography } from "../src/ts/citations";
import { readBibliography } from "./lib/bibliography";
import { entryLabel, parseDataSource } from "./lib/data-entries";
import { pairDocLinks, readDataPageLinks } from "./lib/doc-links";
import {
  DATA_DIRS,
  DATA_PAGES,
  type DataDir,
  type EntryUrls,
  readEntryUrls,
} from "./lib/entry-links";
import { findRawHtml, joinCodeGroups, replaceAppOnly } from "./lib/raw-html";
import { inAppPublic, readReference, type Reference } from "./lib/reference";
import { type RenderedLink, comparable } from "./lib/rustdoc-html";

const PKG_ROOT = path.resolve(import.meta.dirname, "..");
const BIBLIOGRAPHY_JSON = path.join(PKG_ROOT, "docs", "generated", "bibliography.json");

/** Which variants to emit: `full` (with comments) for the app, `min` (comment-free) for binary. */
type Kind = "full" | "min";

/** Markdown of `dir` as `full` stores it: links paired, `<code>` groups joined, footnotes added. */
interface NotesResolver {
  /** An entry's comments, by the entry's label. */
  entry: (label: string, comments: string) => string;
  /** A file's intro, by the file's title. */
  intro: (title: string, intro: string) => string;
}

/** The {@link NotesResolver} of `dir`, pairing links against the page it renders on. */
function makeNotesResolver(
  dir: DataDir,
  bibliography: Bibliography,
  reference: Reference,
  entries: EntryUrls,
) {
  const page = DATA_PAGES[dir];
  const rendered = readDataPageLinks(page, reference, entries);

  /** `markdown`, named `label` in errors, given `links`, the ones rustdoc rendered for it. */
  const resolve = (label: string, markdown: string, links: RenderedLink[] | undefined): string => {
    if (links === undefined) throw new Error(`'${label}' is not on ${page}; run \`pnpm doc:site\``);
    /** Links first, so the pairing sees prose and never the appended bibliography. */
    const paired = pairDocLinks(label, markdown, links);
    /** Then the `<code>` groups, which join around the URLs the pairing wrote. */
    return citeBibliography(label, joinCodeGroups(label, paired), bibliography);
  };

  /** `markdown`, named `label` in errors, which must hold no raw HTML. */
  const withoutHtml = (label: string, markdown: string): string => {
    const html = findRawHtml(markdown);
    if (html.length > 0) {
      const found = html.join(", ");
      throw new Error(`'${label}' holds raw HTML, which the app prints as text: ${found}`);
    }
    return markdown;
  };

  return {
    entry: (label, comments) =>
      withoutHtml(label, resolve(label, comments, rendered.entries.get(comparable(label)))),
    intro: (title, intro) => {
      const label = `${title} (intro)`;
      const resolved = resolve(label, intro, rendered.intros.get(comparable(title)));
      const text = replaceAppOnly(resolved, () => "");
      withoutHtml(label, text);
      return replaceAppOnly(resolved, (html) => appImage(label, html));
    },
  } satisfies NotesResolver;
}

/** The image `html`, from an app-only comment in `label`, which the app must serve, on one line. */
function appImage(label: string, html: string): string {
  const src = /^<img\s(?:[^>]*\s)?src="(\/[^"]*)"[^>]*>$/.exec(html)?.[1];
  if (src === undefined) {
    throw new Error(`'${label}' has an app-only comment that isn't one <img> with a "/…" src`);
  }
  if (!inAppPublic(src)) {
    throw new Error(`'${label}' shows ${src}, which isn't in the app's public/`);
  }
  // A tag that spans lines would start a paragraph rather than a block of its own
  return html.replace(/\s+/g, " ");
}

/** Compute the requested generated files' paths and content without touching disk. */
function generate(kinds: ReadonlySet<Kind>): Map<string, string> {
  /** The `full` inputs, loaded once — and only for `full`, since `min` precedes the docs build. */
  const bibliography = kinds.has("full") ? readBibliography() : undefined;
  const reference = kinds.has("full") ? readReference() : undefined;
  const entries = kinds.has("full") ? readEntryUrls() : undefined;
  const outputs = new Map<string, string>();

  if (bibliography !== undefined) {
    const json = JSON.stringify(Object.fromEntries(bibliography), null, 2);
    outputs.set(BIBLIOGRAPHY_JSON, `${json}\n`);
  }
  for (const dir of DATA_DIRS) {
    const resolver =
      bibliography && reference && entries
        ? makeNotesResolver(dir, bibliography, reference, entries)
        : undefined;
    const base = path.join(PKG_ROOT, "data", dir);
    const sources = fs
      .readdirSync(base)
      .filter((f) => f.endsWith(".md"))
      .sort();
    /** Each file's title and resolved intro, by file name, for the files with one. */
    const intros: Record<string, { title: string; text: string }> = {};

    for (const file of sources) {
      const source = parseDataSource(fs.readFileSync(path.join(base, file), "utf8"));
      const raw = source.entries;
      const stem = file.replace(/\.md$/, "");

      if (resolver !== undefined) {
        const full = raw.map((e) =>
          e.comments === undefined
            ? e
            : { ...e, comments: resolver.entry(entryLabel(e), e.comments) },
        );
        outputs.set(
          path.join(base, "generated", "full", `${stem}.json`),
          `${JSON.stringify(full, null, 2)}\n`,
        );
        if (source.intro !== undefined) {
          intros[stem] = { title: source.title, text: resolver.intro(source.title, source.intro) };
        }
      }
      if (kinds.has("min")) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const min = raw.map(({ comments: _comments, ...rest }) => rest);
        // One entry per line, so a diff shows which entries changed.
        outputs.set(
          path.join(base, "generated", "min", `${stem}.json`),
          `[\n${min.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`,
        );
      }
    }
    if (resolver !== undefined) {
      outputs.set(
        path.join(base, "generated", "full", "intros.json"),
        `${JSON.stringify(intros, null, 2)}\n`,
      );
    }
  }
  return outputs;
}

const args = process.argv.slice(2);
const minOnly = args.includes("--min");

if (minOnly && args.includes("--check")) {
  console.error("`--min` and `--check` are exclusive; `--check` validates both variants.");
  process.exit(1);
}

if (args.includes("--check")) {
  // Generate both variants so parsing and footnote resolution are fully validated (footnotes are
  // only resolved on the `full` path). Nothing is written; only `generated/min/` is tracked in git
  // (`full/` is gitignored, rebuilt by the build), so drift-check just the tracked `min/` files.
  const minDir = path.join("generated", "min") + path.sep;
  const tracked = [...generate(new Set(["full", "min"]))].filter(([file]) => file.includes(minDir));
  const stale = tracked.filter(
    ([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content,
  );
  if (stale.length > 0) {
    console.error("Tracked generated data is stale. Run `pnpm gen:data`. Affected:");
    for (const [file] of stale) console.error(`  ${path.relative(PKG_ROOT, file)}`);
    process.exit(1);
  }
  console.log(`gen-data --check: sources valid; ${tracked.length} tracked min/ files up to date.`);
} else {
  const outputs = generate(new Set(minOnly ? ["min"] : ["full", "min"]));
  for (const [file, content] of outputs) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  console.log(`gen-data${minOnly ? " --min" : ""}: wrote ${outputs.size} files.`);
}
