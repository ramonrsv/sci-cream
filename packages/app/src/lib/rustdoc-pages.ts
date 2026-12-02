import fs from "fs";
import path from "path";

import { verifyDefined } from "@/lib/util";

/** The rustdoc files `copy-rustdoc.sh` copies in at build, served at `/rustdoc-files/`. */
const FILES_DIR = path.join(process.cwd(), "public", "rustdoc-files");

/** The entities rustdoc escapes text with, and the characters they stand for. */
const RUSTDOC_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/** `text` as rustdoc escaped it, unescaped. */
function unescapeRustdoc(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => RUSTDOC_ENTITIES[entity]);
}

/** Every page rustdoc wrote, as its path's segments under `/rustdoc-files/`. */
export function listRustdocPages(): string[][] {
  return fs
    .readdirSync(FILES_DIR, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.split(path.sep));
}

/** The title and description rustdoc gave the page at `segments`, from its `<head>`. */
export function readRustdocHead(segments: readonly string[]) {
  const html = fs.readFileSync(path.join(FILES_DIR, ...segments), "utf8");
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  verifyDefined(title, () => `No <title> in rustdoc page ${segments.join("/")}`);
  const description = html.match(/<meta name="description" content="([^"]*)">/)?.[1];
  return {
    title: unescapeRustdoc(title),
    description: description === undefined ? undefined : unescapeRustdoc(description),
  };
}
