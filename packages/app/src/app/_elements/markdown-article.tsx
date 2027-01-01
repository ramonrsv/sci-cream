import type { ComponentProps } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { fromHtml } from "hast-util-from-html";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import Image from "next/image";
import Link from "next/link";

import { isOptimizedImageSrc } from "@/lib/article-images";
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
 * An image of the article: a Next `Image` for one the build sized (`isOptimizedImageSrc`), so each
 * screen gets a copy resized and re-encoded for it, lazily. It shows at the narrowest of its width,
 * the article's `max-w-5xl`, 64rem, and the screen's, which `sizes` tells the browser before
 * layout. Any other, such as an SVG, a GIF, or a guide shot, stays a plain `<img>`.
 */
function ArticleImage({ src, alt = "", width, height, ...attributes }: ComponentProps<"img">) {
  if (typeof src === "string" && isOptimizedImageSrc(src) && width && height) {
    return (
      <Image
        sizes={`min(${width}px, 64rem, 100vw)`}
        {...attributes}
        src={src}
        alt={alt}
        width={Number(width)}
        height={Number(height)}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- as authored, `next/image` doesn't apply
  return <img {...attributes} src={src} alt={alt} width={width} height={height} />;
}

/**
 * Renders a page's pre-rendered HTML as a prose article. Its HTML becomes React elements, so a
 * link to a route of the app opens in place, as a Next `Link`, and one to another site in a new tab
 * (`lib/links.ts`), and an image the app serves is a Next `Image` ({@link ArticleImage}).
 */
export function MarkdownArticle({ html }: Props) {
  const tree = fromHtml(html, { fragment: true });
  return (
    <article className="prose dark:prose-invert max-w-5xl">
      {toJsxRuntime(tree, {
        Fragment,
        jsx,
        jsxs,
        components: { a: ArticleLink, img: ArticleImage },
      })}
    </article>
  );
}
