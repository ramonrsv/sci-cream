import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { fromHtml } from "hast-util-from-html";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import Link from "next/link";

import { isAppRoute, opensInNewTab } from "@/lib/links";

interface Props {
  /** The article's HTML, as `renderMarkdown`, `getMarkdownPage`, or `getReferencePage` gives it. */
  html: string;
}

/** A link of the article: a Next `Link` to a route of the app, a new tab to another site. */
function ArticleLink({ href, ...attributes }: ComponentProps<"a">) {
  if (href !== undefined && isAppRoute(href)) return <Link {...attributes} href={href} />;
  const newTab = href !== undefined && opensInNewTab(href);
  return (
    <a
      {...attributes}
      href={href}
      {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    />
  );
}

/**
 * Renders a page's pre-rendered HTML as a prose article. Its HTML becomes React elements, so a
 * link to a route of the app opens in place, as a Next `Link`, and one to another site in a new tab
 * (`lib/links.ts`).
 */
export function MarkdownArticle({ html }: Props) {
  const tree = fromHtml(html, { fragment: true });
  return (
    <article className="prose dark:prose-invert max-w-5xl">
      {toJsxRuntime(tree, { Fragment, jsx, jsxs, components: { a: ArticleLink } })}
    </article>
  );
}
