import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { fromHtml } from "hast-util-from-html";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import Link from "next/link";

import { isAppRoute } from "@/lib/links";
import type { MarkdownPage } from "@/lib/markdown";

interface Props {
  /** Page to render, as returned by `getMarkdownPage` or `getReferencePage`. */
  page: MarkdownPage;
}

/** A link of the article, a Next `Link` where it leads to a route of the app. */
function ArticleLink({ href, ...attributes }: ComponentProps<"a">) {
  return href !== undefined && isAppRoute(href) ? (
    <Link {...attributes} href={href} />
  ) : (
    <a {...attributes} href={href} />
  );
}

/**
 * Renders one pre-rendered markdown page as a prose article. Its HTML becomes React elements, so a
 * link to a route of the app opens in place, as a Next `Link` (`lib/links.ts`).
 */
export function MarkdownArticle({ page }: Props) {
  const tree = fromHtml(page.contentHtml!, { fragment: true });
  return (
    <article className="prose dark:prose-invert max-w-5xl">
      {toJsxRuntime(tree, { Fragment, jsx, jsxs, components: { a: ArticleLink } })}
    </article>
  );
}
