/**
 * Reads the constants in the crate's `src/constants/`, and writes them as TypeScript.
 *
 * It reads the Rust source as text, so a constant has to be a literal, or a product, range, or
 * array of them. A number or product is copied as written, as `36.740_405` and `200.0 * 100.0` mean
 * the same in TypeScript; only a tuple, `(0, 0.18)`, and a range, `70.0..80.0`, are converted.
 * Anything else is a hard error, as is a `pub const` whose declaration it can't read, or an item
 * without documentation.
 *
 * It relies on rustfmt's layout: a declaration starts its line, and an inline module's closing
 * brace is alone on its own, at the indentation of its opening line.
 */
import fs from "node:fs";
import path from "node:path";

/** A `pub const`, its type and value as written, without the value's comments. */
export interface RustConstant {
  name: string;
  type: string;
  value: string;
  /** The first paragraph of its documentation, as plain text. */
  summary: string;
  /** The module that declares it, as a path from `constants`, such as `["density", "sugars"]`. */
  declaredIn: string[];
}

/** A module: its constants and submodules, by name. */
export interface RustModule {
  /** The first paragraph of its documentation, as plain text. */
  summary: string;
  /** Its path from `constants`. */
  path: string[];
  constants: Map<string, RustConstant>;
  modules: Map<string, RustModule>;
}

/** The comment and attribute lines right above an item. */
const ABOVE = String.raw`((?:^ *(?://|#\[).*\n)*)`;

/** A constant: the lines above it, its name, its type, and its value. */
const CONSTANT = new RegExp(String.raw`${ABOVE}^ *pub const (\w+): ([^=]+?) =\s*([^;]+);`, "gm");

/** Every `pub const` but the functions, however it's laid out. */
const ANY_CONSTANT = /^ *pub const (?!fn )\w+/gm;

/** An inline module: the lines above it, its name, and its body. */
const INLINE_MODULE = new RegExp(String.raw`${ABOVE}^pub mod (\w+) \{\n([\s\S]*?)^\}\n`, "gm");

/** A numeric literal, which TypeScript reads as Rust does. */
const NUMBER = String.raw`-?\d[\d_]*(?:\.\d[\d_]*)?(?:e-?\d+)?`;

/** An item's path in Rust, for error messages. */
function rustName(...itemPath: string[]): string {
  return ["constants", ...itemPath].join("::");
}

/**
 * The first paragraph of the doc comment in `lines`, whose lines open with `marker`, as plain text:
 * links as their text, and without footnote references. Throws if the item at `itemPath` has none.
 */
function summaryOf(lines: string, marker: "///" | "//!", itemPath: string[]): string {
  const docs = lines
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith(marker))
    .map((line) => line.slice(marker.length).trim());
  const summary = docs
    .join("\n")
    .split("\n\n")[0]
    .replace(/\[\^[\w-]+\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[(`[^`]+`)\]/g, "$1");
  if (summary === "") throw new Error(`${rustName(...itemPath)} has no documentation`);
  return summary;
}

/** The module at `modulePath` that `source` holds, with its inline modules. */
export function parseModule(source: string, modulePath: string[], summary?: string): RustModule {
  const modules = new Map<string, RustModule>();
  const own = source.replace(INLINE_MODULE, (_, above: string, name: string, body: string) => {
    const [inner, innerPath] = [body.replace(/^ {4}/gm, ""), [...modulePath, name]];
    modules.set(name, parseModule(inner, innerPath, summaryOf(above, "///", innerPath)));
    return "";
  });

  const constants = new Map<string, RustConstant>();
  for (const [, above, name, type, value] of own.matchAll(CONSTANT))
    constants.set(name, {
      name,
      type,
      value: value.replace(/\/\/.*$/gm, "").trim(),
      summary: summaryOf(above, "///", [...modulePath, name]),
      declaredIn: modulePath,
    });

  const declared = own.match(ANY_CONSTANT) ?? [];
  if (declared.length !== constants.size) {
    const unread = declared.map((text) => text.trim().replace("pub const ", ""));
    const names = unread.filter((name) => !constants.has(name)).join(", ");
    throw new Error(`Can't read these constants of ${rustName(...modulePath)}: ${names}`);
  }
  return {
    summary: summary ?? summaryOf(own, "//!", modulePath),
    path: modulePath,
    constants,
    modules,
  };
}

/**
 * The module whose `mod.rs` is in `dir`, with its submodules. One it re-exports whole, as
 * `pub use dairy::*`, is merged into it, rather than listed under both.
 */
export function readModuleDir(dir: string, modulePath: string[] = []): RustModule {
  const source = fs.readFileSync(path.join(dir, "mod.rs"), "utf8");
  const parsed = parseModule(source, modulePath);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = path.basename(entry.name, ".rs");
    if (name === "mod") continue;
    const [file, childPath] = [path.join(dir, entry.name), [...modulePath, name]];
    const child = entry.isDirectory()
      ? readModuleDir(file, childPath)
      : parseModule(fs.readFileSync(file, "utf8"), childPath);
    if (new RegExp(`^pub use ${name}::\\*;$`, "m").test(source))
      for (const constant of child.constants.values())
        parsed.constants.set(constant.name, constant);
    else parsed.modules.set(name, child);
  }
  return parsed;
}

/** `constant`'s value as a TypeScript expression, typed `number` rather than as its literal. */
export function valueToTs({ name, type, value, declaredIn }: RustConstant): string {
  if (new RegExp(`^${NUMBER}$`).test(value)) return `${value} as number`;
  // TypeScript already types a product as `number`
  if (new RegExp(String.raw`^${NUMBER}(?: \* ${NUMBER})+$`).test(value)) return value;

  const range = new RegExp(String.raw`^(${NUMBER})\.\.(${NUMBER})$`).exec(value);
  if (range) return `{ start: ${range[1]} as number, end: ${range[2]} as number }`;

  const elementType = /^\[(.+); \d+\]$/.exec(type)?.[1];
  const isNumbers = value.replace(new RegExp(NUMBER, "g"), "").replace(/[[\](),\s]/g, "") === "";
  if (elementType !== undefined && isNumbers) {
    const width = elementType.split(",").length;
    const tuple = `readonly [${Array.from({ length: width }, () => "number").join(", ")}]`;
    const elements = value.replaceAll("(", "[").replaceAll(")", "]");
    return `${elements} as readonly ${width === 1 ? "number" : `(${tuple})`}[]`;
  }
  const constant = rustName(...declaredIn, name);
  throw new Error(`Can't write ${constant} in TypeScript: \`${type} = ${value}\``);
}

/** A JSDoc comment of `summary`, linking to the item's page in the crate's docs at `url`. */
function jsdoc(summary: string, url: string): string {
  const lines = [...summary.split("\n"), "", `@see ${url}`];
  return `/**\n${lines.map((line) => ` * ${line}`.trimEnd()).join("\n")}\n */`;
}

/** The object literal of `module`'s constants and submodules, each documented. */
function objectOf(module: RustModule, docsUrl: string): string {
  const constants = [...module.constants.values()].map((constant) => {
    const url = [docsUrl, ...constant.declaredIn, `constant.${constant.name}.html`].join("/");
    return `${jsdoc(constant.summary, url)}\n${constant.name}: ${valueToTs(constant)},`;
  });
  const modules = [...module.modules].map(
    ([name, child]) => `${commentOf(child, docsUrl)}\n${name}: ${objectOf(child, docsUrl)},`,
  );
  return `{\n${[...constants, ...modules].join("\n")}\n}`;
}

/** The JSDoc comment of `module`. */
function commentOf(module: RustModule, docsUrl: string): string {
  return jsdoc(module.summary, [docsUrl, ...module.path, "index.html"].join("/"));
}

/**
 * TypeScript exporting an object for each submodule of `root`, the crate's `constants`, whose pages
 * in the crate's docs are under `docsUrl`.
 */
export function constantsToTs(root: RustModule, docsUrl: string): string {
  return [...root.modules]
    .map(
      ([name, module]) =>
        `${commentOf(module, docsUrl)}\nexport const ${name} = ${objectOf(module, docsUrl)} as const;\n`,
    )
    .join("\n");
}
