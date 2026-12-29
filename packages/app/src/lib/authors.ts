import fs from "fs";
import path from "path";

import { CONTENT_ROOT } from "@/lib/markdown";
import { verifyDefined } from "@/lib/util";

/** The authors of the blog's posts and the Reference's chapters, by the keys those name. */
const AUTHORS_FILE = "_authors.json";

/** A person an article is credited to. */
export interface Author {
  name: string;
  /** A page that identifies them, such as a profile, which their name links to. */
  url?: string;
}

/** Who an article is credited to, and when it was written. */
export interface ArticleCredit {
  author: Author;
  /** Publication date, `YYYY-MM-DD`. */
  date?: string;
  /** Last substantive revision, `YYYY-MM-DD`, if any. */
  updated?: string;
}

/** Every author the authors file lists, by key. */
function readAuthors(): Map<string, Author> {
  const file = path.join(CONTENT_ROOT, AUTHORS_FILE);
  const authors = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Author>;
  return new Map(Object.entries(authors));
}

/** The author `key` names, which `source`, what gives it, must give and the authors file list. */
export function getAuthor(key: string | undefined, source: string): Author {
  verifyDefined(key, `${source} has no author`);
  const author = readAuthors().get(key);
  verifyDefined(author, `content/${AUTHORS_FILE} does not list "${key}", named by ${source}`);
  return author;
}
