import { getAuthor, type Author } from "@/lib/authors";
import type { MarkdownPage } from "@/lib/markdown";

/** The author of `post`, whose frontmatter must name one that the authors file lists. */
export function getPostAuthor(post: MarkdownPage): Author {
  return getAuthor(post.frontmatter.author, `content/blog/${post.slug}.md`);
}
