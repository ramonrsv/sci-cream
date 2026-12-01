import fs from "fs";
import path from "path";

import { CONTENT_ROOT, type MarkdownPage } from "@/lib/markdown";
import { verifyDefined } from "@/lib/util";

/** The blog's authors, keyed as a post's frontmatter `author` names them. */
const AUTHORS_FILE = "_authors.json";

/** A person a post is credited to. */
export interface BlogAuthor {
  name: string;
  /** A page that identifies them, such as a profile, which their name links to. */
  url?: string;
}

/** Every author the authors file lists, by key. */
function readBlogAuthors(): Map<string, BlogAuthor> {
  const file = path.join(CONTENT_ROOT, "blog", AUTHORS_FILE);
  const authors = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, BlogAuthor>;
  return new Map(Object.entries(authors));
}

/** The author of `post`, whose frontmatter must name one that the authors file lists. */
export function getPostAuthor(post: MarkdownPage): BlogAuthor {
  const file = `content/blog/${post.slug}.md`;
  const { author } = post.frontmatter;
  verifyDefined(author, `${file} has no author`);
  const found = readBlogAuthors().get(author);
  verifyDefined(found, `content/blog/${AUTHORS_FILE} does not list "${author}", named by ${file}`);
  return found;
}
